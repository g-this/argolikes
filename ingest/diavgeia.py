"""Decisions of the four municipalities from Diavgeia (open data API): tenders, awards and contracts.

Organisation and decision-type ids are looked up from the API itself (by label), so nothing is hard-coded.
Each new decision's official subject is kept, plus a short plain-Greek title written by Gemini in one
batched call per run (if Gemini fails, the site shows the official subject).
"""
import json
import re
import unicodedata
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import requests

from config import HTTP_TIMEOUT, USER_AGENT

API = "https://diavgeia.gov.gr/opendata"
DAYS_BACK = 14
MUNICIPALITY_STEMS = {"argous-mykinon": ["ΑΡΓΟΥΣ", "ΜΥΚΗΝ"], "nafplieon": ["ΝΑΥΠΛΙΕΩΝ"],
                      "epidavrou": ["ΕΠΙΔΑΥΡ"], "ermionidas": ["ΕΡΜΙΟΝΙΔ"]}
TYPE_RE = re.compile(r"ΔΙΑΚΗΡΥΞ|ΚΑΤΑΚΥΡΩΣ|ΑΝΑΘΕΣ|ΣΥΜΒΑΣ")
ATHENS = ZoneInfo("Europe/Athens")
PLAIN_PROMPT = ("Για κάθε αριθμημένο θέμα απόφασης δήμου γράψε έναν σύντομο τίτλο (έως 12 λέξεις) σε απλά ελληνικά, "
                "χωρίς κωδικούς, ΚΑΕ και νομικούς όρους, που να λέει τι γίνεται και πού. Απάντησε JSON λίστα με "
                "τους τίτλους με την ίδια σειρά.\n\n")


def _plain(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.upper()) if unicodedata.category(c) != "Mn")


def pick_orgs(data: dict) -> dict:
    out = {}
    for o in data.get("organizations", []):
        label = _plain(o.get("label", ""))
        if o.get("status") != "active" or not label.startswith("ΔΗΜΟΣ "):
            continue
        for slug, stems in MUNICIPALITY_STEMS.items():
            if all(st in label for st in stems):
                out[slug] = o["uid"]
    return out


def pick_types(data: dict) -> set:
    return {t["uid"] for t in data.get("decisionTypes", []) if TYPE_RE.search(_plain(t.get("label", "")))}


def _amount(extra: dict):
    for key in ("awardAmount", "amountWithVAT", "amountWithKae", "estimatedAmount"):
        v = extra.get(key)
        if isinstance(v, dict) and isinstance(v.get("amount"), (int, float)):
            return v["amount"]
        if isinstance(v, list) and v and isinstance(v[0], dict) and isinstance(v[0].get("amount"), (int, float)):
            return v[0]["amount"]
    return None


def parse_decisions(data: dict, types: set) -> list:
    rows = []
    for d in data.get("decisions", []):
        if d.get("decisionTypeId") not in types or not d.get("ada"):
            continue
        day = datetime.fromtimestamp(d["issueDate"] / 1000, ATHENS).strftime("%Y-%m-%d")
        rows.append({"ada": d["ada"], "subject": (d.get("subject") or "").strip(), "day": day,
                     "type": d["decisionTypeId"], "amount": _amount(d.get("extraFieldValues") or {})})
    return rows


def _get(path: str, params: dict | None = None) -> dict:
    r = requests.get(f"{API}/{path}", params=params, timeout=HTTP_TIMEOUT,
                     headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    r.raise_for_status()
    return r.json()


def plain_titles(subjects: list[str]) -> list:
    if not subjects:
        return []
    try:
        from summarize import _post
        listing = "\n".join(f"{i}. {s[:400]}" for i, s in enumerate(subjects, 1))
        r = _post({"contents": [{"role": "user", "parts": [{"text": PLAIN_PROMPT + listing}]}],
                   "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}})
        r.raise_for_status()
        out = json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])
        if isinstance(out, list) and len(out) == len(subjects):
            return [str(t)[:160] for t in out]
    except Exception as e:
        print(f"[diavgeia] plain titles: {e}")
    return [None] * len(subjects)


def run(db) -> int:
    orgs = json.loads(db.get_meta("diavgeia_orgs") or "{}")
    if len(orgs) < len(MUNICIPALITY_STEMS):
        orgs = pick_orgs(_get("organizations.json", {"category": "MUNICIPALITY"}))
        db.set_meta("diavgeia_orgs", json.dumps(orgs))
    types = pick_types(_get("types.json"))
    since = (date.today() - timedelta(days=DAYS_BACK)).isoformat()
    known = {r["ada"] for r in db.query("SELECT ada FROM diavgeia WHERE day >= ?", [since])}
    new = []
    for slug, uid in orgs.items():
        try:
            data = _get("search.json", {"org": uid, "from_issue_date": since, "size": 200})
        except Exception as e:
            print(f"[diavgeia] {slug}: {e}")
            continue
        new += [dict(r, municipality=slug) for r in parse_decisions(data, types) if r["ada"] not in known]
    new = new[:40]  # one Gemini call per run stays small
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for r, plain in zip(new, plain_titles([r["subject"] for r in new])):
        db.query("INSERT INTO diavgeia(ada, municipality, day, type, subject, plain, amount, fetched_at) "
                 "VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(ada) DO NOTHING",
                 [r["ada"], r["municipality"], r["day"], r["type"], r["subject"], plain, r["amount"], now])
    db.query("DELETE FROM diavgeia WHERE day < ?", [(date.today() - timedelta(days=120)).isoformat()])
    print(f"[diavgeia] {len(new)} new decision(s) from {len(orgs)} municipalities")
    return len(new)
