"""Gemini: decide relevance and write OUR title + summary (structured JSON output)."""
import json
import os
import time

import requests

from config import ARGOLIDA_WIDE, CATEGORIES, LOCALITIES, MUNICIPALITIES

# Flash-Lite: the free tier allows far more requests per day than Flash.
# Override without a code change: GitHub repo -> Settings -> Variables -> GEMINI_MODEL
MODEL = os.environ.get("GEMINI_MODEL") or "gemini-3.5-flash-lite"
# Pause between requests. The free tier allows only a few requests per minute; with billing
# enabled you can lower it (GitHub variable GEMINI_DELAY_SECONDS, e.g. 2).
DELAY_SECONDS = float(os.environ.get("GEMINI_DELAY_SECONDS") or 13)
MAX_RETRY_WAIT = 60
OVERLOAD_WAIT = 8
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"


class RateLimited(Exception):
    """Gemini quota hit; stop this run and continue next time. daily=True: per-day quota used up."""

    def __init__(self, reason: str, daily: bool = False):
        super().__init__(reason)
        self.daily = daily


def quota_ids(r: requests.Response) -> list[str]:
    """quotaId values from Gemini's QuotaFailure (e.g. 'GenerateRequestsPerDayPerProjectPerModel-FreeTier')."""
    try:
        return [v.get("quotaId", "") for d in r.json()["error"]["details"]
                if d.get("@type", "").endswith("QuotaFailure") for v in d.get("violations", [])]
    except (ValueError, KeyError, TypeError, AttributeError):
        return []


def _rate_limited(r: requests.Response) -> RateLimited:
    ids = quota_ids(r)
    return RateLimited(f"{MODEL}: " + (", ".join(ids) or r.text[:200]), daily=any("PerDay" in i for i in ids))


SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "is_argolida": {"type": "BOOLEAN"},
        "kind": {"type": "STRING", "enum": ["news", "event", "opinion", "obituary", "advertisement", "other"]},
        "title": {"type": "STRING"},
        "summary": {"type": "STRING"},
        "category": {"type": "STRING", "enum": CATEGORIES},
        "municipality": {"type": "STRING", "enum": list(MUNICIPALITIES) + [ARGOLIDA_WIDE]},
        "place": {"type": "STRING"},
        "event_date": {"type": "STRING"},
        "deadline": {"type": "STRING"},
        "pay_date": {"type": "STRING"},
        "calendar_date": {"type": "STRING"},
        "calendar_title": {"type": "STRING"},
        "duplicate_of": {"type": "INTEGER"},
    },
    "required": ["is_argolida", "kind", "title", "summary", "category", "municipality", "place", "event_date",
                 "deadline", "pay_date", "calendar_date", "calendar_title", "duplicate_of"],
}

_localities = "; ".join(f"{slug}: {', '.join(names)}" for slug, names in LOCALITIES.items())

INSTRUCTIONS = f"""You write for a local Greek news site about the regional unit of Argolida (Αργολίδα).
You receive one article from another news site. Return JSON only.

1. is_argolida: true only if the article is mainly about Argolida (its towns, villages, people, institutions).
   Also true for a απαγορευτικό απόπλου (sailing ban) that stops ships at the ports of Argolida (Ναύπλιο,
   Ερμιόνη, Πόρτο Χέλι, Κοιλάδα) or the Argosaronic ferries to Ermionida, and for closures, works or traffic
   arrangements on roads leading into Argolida (Κορίνθου – Άργους, Άργους – Τριπόλεως, the Moreas motorway
   between Κόρινθος and Τρίπολη at Νεμέα, Αρτεμίσιο, Στέρνα). Other parts of the Peloponnese: false.
2. kind: news | event (an upcoming event, festival, performance, meeting open to the public) |
   opinion (ONLY: a signed opinion piece or column, "άρθρο του ...", an editorial, a political party or
   politician's statement, criticism or attack, a wishes/greetings message, the text of a speech) |
   obituary (death notice, funeral, condolences) | advertisement (paid, promotional, job ad) | other.
   Local public life that happened is news, not opinion: appointments and resignations (δημοτικός
   σύμβουλος, αντιπεριφερειάρχης), council and regional decisions, ceremonies held by a municipality, the
   region, schools or the church (κοπή πίτας, δοξολογία), donations, an association's results for the year
   (αιμοδότες, σύλλογοι), awards to students, incidents, works, services, closures, registrations, hiring.
   Use opinion only when the article is mainly someone's view; if it reports something that happened in
   Argolida, it is news even when it quotes people.
3. title: a NEW Greek headline, max 12 words, factual, no clickbait, no exclamation marks.
   It must not repeat the original headline.
4. summary: a SHORT abstract, 1 or 2 sentences in Greek, max 35 words, COMPLETELY IN YOUR OWN WORDS.
   It tells the reader what happened and why it matters; the details stay in the original article.
   - Never copy any sequence of 5 or more words from the article. No quotations.
   - Only facts stated in the article. No opinions, guesses or added background.
   - If you only received a headline and a short snippet, write 1 to 2 sentences using only those facts.
   - Do NOT name private individuals involved in crimes, accidents, arrests or illnesses;
     describe them by age, role or place (e.g. "ένας 45χρονος από το Άργος").
     Public officials, organisations and businesses may be named.
5. category: one of the allowed values.
   - "Έκτακτο" ONLY for an immediate danger or disruption to people in or near Argolida:
     earthquake, wildfire, flood, severe weather warning, 112 message, evacuation, closed road,
     schools closed or opening late in Argolida (snow, storm, heat, damage) — name which schools/areas and when.
     Also for such events outside Argolida (e.g. a strong earthquake near Athens) if the article
     says they were felt in or affect Argolida.
   - Also "Έκτακτο": a sailing ban (απαγορευτικό απόπλου) for ships from Argolida (name the ports), and a road
     into Argolida closed now. Planned roadworks or traffic arrangements on those roads: "Κοινωνία", with the
     dates, hours and the detour.
   - Also "Έκτακτο": a 112 message sent for an area of Argolida, and a fire-risk forecast that puts
     Argolida in category 4 (πολύ υψηλός κίνδυνος) or 5 (κατάσταση συναγερμού). Lower fire-risk
     categories, or forecasts that do not name Argolida, are kind=other.
   - "Εγγραφές & Voucher" (not jobs) for registrations, applications and vouchers people can act on: school,
     kindergarten and βρεφονηπιακοί σταθμοί registrations, ΕΕΤΑΑ/voucher programmes, KAPI, summer camps,
     municipal programmes, subsidies and benefits with a deadline. Name the deadline and where to apply.
   - "Διακοπές" for any water or electricity interruption (scheduled or due to damage), low water
     pressure, or water declared unfit to drink. Name the affected areas and times in the summary.
   - "Αστυνομικά & Ατυχήματα" for arrests, robberies, thefts, police operations, road crashes, work
     accidents, fires in homes and similar incidents. Write it neutral and formal, like a police press
     release: what happened, where, when, what the police did. No names, ages or photos of victims, no
     graphic details, no speculation, no dramatic words. A story whose subject is only that someone died or
     was found dead (natural death, suicide, found dead at home) is kind=obituary and is not published;
     a road crash is still a crash story, without naming the victims.
   - "Επιδόματα & Προθεσμίες" for NATIONWIDE benefits and obligations of ordinary people, announced by
     ΑΑΔΕ, ΟΠΕΚΑ, e-ΕΦΚΑ, ΔΥΠΑ or gov.gr: a platform that opens for applications (e.g. επίδομα θέρμανσης, myΘέρμανση),
     a benefit or pension payment date (επίδομα παιδιού Α21, στέγασης, συντάξεις, δώρο Χριστουγέννων ανέργων), a deadline for citizens (tax return,
     ΕΝΦΙΑ instalment, rent refund). Name the platform, who is eligible, the deadline. Press releases about
     audits, arrests, fraud, international cooperation or internal matters are kind=other.
   - "Αιτήσεις & Προσλήψεις" for jobs and hiring: municipal and public-sector hiring, ΑΣΕΠ, ΔΥΠΑ
     programmes, community-work schemes, internships, seasonal staff. Name the deadline and how to
     apply. A single private job advert is kind=advertisement.
6. municipality: the municipality the story is about. Localities per municipality: {_localities}.
   Use "{ARGOLIDA_WIDE}" if it concerns the whole regional unit or several municipalities.
7. place: the town/village (in Greek, proper case), or "" if none.
8. event_date: for kind=event the event date as YYYY-MM-DD, otherwise "". Events announced months ahead
   (a summer concert, a festival programme, a tour stop) count too: give their own date, however far ahead;
   if the year is not written, it is the next time that date comes. A tour stop counts only for its date in
   Argolida; if the article gives no date for the Argolida stop, kind=other.
   deadline: for "Επιδόματα & Προθεσμίες", "Εγγραφές & Voucher" and "Αιτήσεις & Προσλήψεις", the last day to
   apply or act as YYYY-MM-DD if the article states it, otherwise "".
   calendar_date / calendar_title: only when the article ANNOUNCES the date of something that changes
   everyone's calendar in Greece or in Argolida: elections (βουλευτικές, ευρωεκλογές, αυτοδιοικητικές), an
   extra public or school holiday, schools closed (nationwide or in Argolida, e.g. as polling stations or for
   bad weather), shops open on a Sunday (e.g. first Sunday of the summer sales, or a Sunday set by the
   Εμπορικός Σύλλογος of Άργος or Ναύπλιο), the official end of lessons or start of Panhellenic exams. calendar_date = that day as
   YYYY-MM-DD (the first day if it lasts several days); calendar_title = a short label of at most 6 words in
   Greek, e.g. "Βουλευτικές εκλογές", "Κλειστά τα σχολεία στο Άργος". Speculation, polls or rumours about a
   possible date do not count. Otherwise both "".
   pay_date: for "Επιδόματα & Προθεσμίες", the day the money is paid to people (pensions, benefits, δώρο)
   as YYYY-MM-DD if the article states it; if several groups are paid on different days, the first day
   (name every group and day in the summary). Otherwise "".
9. duplicate_of: you may receive a numbered list of stories ALREADY PUBLISHED on our site.
   If this article covers the same event or the same topic as one of them, return that number;
   otherwise 0. Count as the same: the same incident reported by another outlet (e.g. one fire,
   one accident), the same weather forecast or weather period (several forecasts for the same days
   are ONE story), the same announcement or event. A feast day or celebration (e.g. the feast of
   Άγιος Νικόλαος) is ONE story per town: its programme, liturgy, procession, the mayor's wishes and
   reports afterwards are all the same story. NOT the same: a similar event in a different
   place (e.g. a church feast in Argos and another in Nafplio), or a real new development of an
   earlier story (e.g. a road that was closed has now reopened).
"""


def _post(body: dict) -> requests.Response:
    return requests.post(URL, json=body, headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]}, timeout=60)


def retry_delay(r: requests.Response) -> float | None:
    """Seconds from Gemini's RetryInfo ('retryDelay': '23s'), or None if not given."""
    try:
        for d in r.json()["error"]["details"]:
            if d.get("@type", "").endswith("RetryInfo"):
                return float(d["retryDelay"].rstrip("s"))
    except (ValueError, KeyError, TypeError):
        pass
    return None


def build_prompt(source_title: str, source_text: str, feedback: str | None = None,
                 recent: list[str] | None = None) -> str:
    prompt = f"ΤΙΤΛΟΣ ΠΗΓΗΣ: {source_title}\n\nΚΕΙΜΕΝΟ ΠΗΓΗΣ:\n{source_text}"
    if recent:
        listing = "\n".join(f"{i}. {t}" for i, t in enumerate(recent, 1))
        prompt += f"\n\nΗΔΗ ΔΗΜΟΣΙΕΥΜΕΝΑ ΣΤΟ SITE (τελευταίες 48 ώρες):\n{listing}"
    if feedback:
        prompt += (f"\n\nΠΡΟΣΟΧΗ: η προηγούμενη απάντησή σου αντέγραψε φράση από την πηγή ({feedback}). "
                   "Ξαναγράψε τίτλο και περίληψη με εντελώς δικές σου λέξεις.")
    return prompt


def summarize(source_title: str, source_text: str, feedback: str | None = None,
              recent: list[str] | None = None) -> dict:
    """recent = titles already published (numbered from 1 in the prompt) for duplicate detection."""
    prompt = build_prompt(source_title, source_text, feedback, recent)
    body = {
        "system_instruction": {"parts": [{"text": INSTRUCTIONS}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
            "responseSchema": SCHEMA,
        },
    }
    r = _post(body)
    if r.status_code in (500, 503):  # Gemini overloaded: usually fine a few seconds later
        print(f"[news] Gemini {r.status_code}, retrying in {OVERLOAD_WAIT}s")
        time.sleep(OVERLOAD_WAIT)
        r = _post(body)
    if r.status_code == 429:  # per-minute limit: wait as long as Gemini asks, then try once more
        wait = retry_delay(r)
        if wait is None or wait > MAX_RETRY_WAIT or _rate_limited(r).daily:
            raise _rate_limited(r)  # daily limit or long wait: stop, continue next run
        print(f"[news] Gemini asked to wait {wait:.0f}s")
        time.sleep(wait)
        r = _post(body)
        if r.status_code == 429:
            raise _rate_limited(r)
    r.raise_for_status()
    time.sleep(DELAY_SECONDS)
    text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text)
