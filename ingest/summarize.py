"""Gemini: decide relevance and write OUR title + summary (structured JSON output)."""
import json
import os
import time

import requests

from config import ARGOLIDA_WIDE, CATEGORIES, LOCALITIES, MUNICIPALITIES

# Override without a code change: GitHub repo -> Settings -> Variables -> GEMINI_MODEL
MODEL = os.environ.get("GEMINI_MODEL") or "gemini-3.5-flash"
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"


class RateLimited(Exception):
    """Gemini quota hit; stop this run and continue next time."""


SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "is_argolida": {"type": "BOOLEAN"},
        "kind": {"type": "STRING", "enum": ["news", "event", "obituary", "advertisement", "other"]},
        "title": {"type": "STRING"},
        "summary": {"type": "STRING"},
        "category": {"type": "STRING", "enum": CATEGORIES},
        "municipality": {"type": "STRING", "enum": list(MUNICIPALITIES) + [ARGOLIDA_WIDE]},
        "place": {"type": "STRING"},
        "event_date": {"type": "STRING"},
    },
    "required": ["is_argolida", "kind", "title", "summary", "category", "municipality", "place", "event_date"],
}

_localities = "; ".join(f"{slug}: {', '.join(names)}" for slug, names in LOCALITIES.items())

INSTRUCTIONS = f"""You write for a local Greek news site about the regional unit of Argolida (Αργολίδα).
You receive one article from another news site. Return JSON only.

1. is_argolida: true only if the article is mainly about Argolida (its towns, villages, people, institutions).
2. kind: news | event (an upcoming event, festival, performance, meeting open to the public) |
   obituary (death notice, funeral, condolences) | advertisement (paid, promotional, job ad) | other.
3. title: a NEW Greek headline, max 12 words, factual, no clickbait, no exclamation marks.
   It must not repeat the original headline.
4. summary: 2 to 4 sentences in Greek, max 70 words, written COMPLETELY IN YOUR OWN WORDS.
   - Never copy any sequence of 5 or more words from the article. No quotations.
   - Only facts stated in the article. No opinions, guesses or added background.
   - If you only received a headline and a short snippet, write 1 to 2 sentences using only those facts.
   - Do NOT name private individuals involved in crimes, accidents, arrests or illnesses;
     describe them by age, role or place (e.g. "ένας 45χρονος από το Άργος").
     Public officials, organisations and businesses may be named.
   - Exception, kind=obituary: you may name the deceased as given in the public death notice, with
     place and funeral details if stated. Do not name or describe relatives.
5. category: one of the allowed values.
   - "Έκτακτο" ONLY for an immediate danger or disruption to people in or near Argolida:
     earthquake, wildfire, flood, severe weather warning, 112 message, evacuation, closed road.
     Also for such events outside Argolida (e.g. a strong earthquake near Athens) if the article
     says they were felt in or affect Argolida.
   - "Διακοπές" for any water or electricity interruption (scheduled or due to damage), low water
     pressure, or water declared unfit to drink. Name the affected areas and times in the summary.
   - "Ατυχήματα" for road crashes, work accidents, drownings, falls and similar incidents.
   - "Πένθη" for every obituary (kind=obituary).
6. municipality: the municipality the story is about. Localities per municipality: {_localities}.
   Use "{ARGOLIDA_WIDE}" if it concerns the whole regional unit or several municipalities.
7. place: the town/village (in Greek, proper case), or "" if none.
8. event_date: for kind=event the event date as YYYY-MM-DD, otherwise "".
"""


def summarize(source_title: str, source_text: str, feedback: str | None = None) -> dict:
    prompt = f"ΤΙΤΛΟΣ ΠΗΓΗΣ: {source_title}\n\nΚΕΙΜΕΝΟ ΠΗΓΗΣ:\n{source_text}"
    if feedback:
        prompt += (f"\n\nΠΡΟΣΟΧΗ: η προηγούμενη απάντησή σου αντέγραψε φράση από την πηγή ({feedback}). "
                   "Ξαναγράψε τίτλο και περίληψη με εντελώς δικές σου λέξεις.")
    body = {
        "system_instruction": {"parts": [{"text": INSTRUCTIONS}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
            "responseSchema": SCHEMA,
        },
    }
    r = requests.post(URL, json=body, headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]}, timeout=60)
    if r.status_code == 429:
        raise RateLimited(r.text[:200])
    r.raise_for_status()
    time.sleep(4)  # stay well under free-tier requests-per-minute
    text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text)
