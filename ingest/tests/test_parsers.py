"""Offline tests: python -m unittest discover -s ingest/tests (run from repo root)."""
import os
import sys
import unittest
from datetime import date, datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import originality  # noqa: E402
from config import find_locality, municipality_of  # noqa: E402
from feeds import parse_feed  # noqa: E402
from pharmacies import duty_day, parse  # noqa: E402

# Structure as on fsargolidas.gr: every entry has its own date line.
PHARMACY_PAGE = """Αρχική
Εφημερίες Φαρμακείων Ναύπλιο
Άρθρο 118: Προϊόντα προς πώληση
Παρασκευή, 4 Δεκεμβρίου, 2026
|
08:00 π.μ.
-
08:00 π.μ.
Φαρμακείο Χθεσινό
Οδός Α 1
21100 Ναύπλιο
2752000001
Δείτε το στο xάρτη
Σάββατο, 5 Δεκεμβρίου, 2026
|
08:00 π.μ.
-
23:00 μ.μ.
Μαντά Δ. Μεταξία
Μαντά Δ. Μεταξία
Ασκληπιού 138
21100 Άρια
2752021758
Δείτε το στο xάρτη
Σάββατο, 5 Δεκεμβρίου, 2026
|
08:00 π.μ.
-
08:00 π.μ.
Σ.Φ. Κοντοβράκης Ν & Κοντοβράκης Μ. Ο.Ε.
Μιχαήλ Χασπάρη 75
21300 Κρανίδι
2754022992
Δείτε το στο xάρτη
Επικοινωνία 27520 99109
"""

FEED = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
<item><title>Κάηκε αυτοκίνητο στην Ερμιονίδα</title>
<link>https://argolika.gr/2026/12/05/a/</link>
<pubDate>Sat, 05 Dec 2026 12:45:41 +0000</pubDate>
<category>Ερμιονίδα</category>
<description>Excerpt [...]</description>
<content:encoded><![CDATA[<p>Πλήρες κείμενο <b>άρθρου</b>.</p><script>x()</script>]]></content:encoded>
</item>
<item><title>No date</title><link>https://x/</link></item>
</channel></rss>""".encode("utf-8")


class Pharmacies(unittest.TestCase):
    def test_parse_with_own_dates(self):
        rows = parse(PHARMACY_PAGE)
        self.assertEqual([r["date"] for r in rows], [date(2026, 12, 4), date(2026, 12, 5), date(2026, 12, 5)])
        a, k = rows[1], rows[2]
        self.assertEqual(a["name"], "Μαντά Δ. Μεταξία")
        self.assertEqual(a["area"], "Άρια")
        self.assertEqual(a["municipality"], "nafplieon")
        self.assertEqual(a["address"], "Ασκληπιού 138, 21100 Άρια")
        self.assertEqual(a["phone"], "2752021758")
        self.assertIn("23:00", a["hours"])
        self.assertEqual(k["area"], "Κρανίδι")
        self.assertEqual(k["municipality"], "ermionidas")

    def test_first_day_kept_after_office_hours_in_the_header(self):
        # The ΦΣΑ header shows office hours ("Δ-Π: 08:30 - 15:00") before the first duty day.
        text = "Γραφείο\nΔ-Π: 08:30 - 15:00\n01/01/2027\n-\n07/01/2027\nΝαύπλιο\nΠαρασκευή, 1 Ιανουαρίου, 2027\n|\n08:00 π.μ.\n-\n08:00 π.μ.\n" \
               "Κωστάκης Γεώργιος\nΚωστάκης Γεώργιος\nΤσολακοπούλου 2\n21100\nΝαύπλιο\n2752022622\nΔείτε το στο xάρτη\n"
        rows = parse(text)
        self.assertEqual([(r["date"], r["name"], r["area"]) for r in rows], [(date(2027, 1, 1), "Κωστάκης Γεώργιος", "Ναύπλιο")])
        self.assertTrue(rows[0]["hours"].startswith("08:00"))

    def test_duty_day(self):
        from datetime import datetime
        from pharmacies import ATHENS
        self.assertEqual(duty_day(datetime(2026, 12, 6, 0, 10, tzinfo=ATHENS)), date(2026, 12, 5))
        self.assertEqual(duty_day(datetime(2026, 12, 6, 9, 0, tzinfo=ATHENS)), date(2026, 12, 6))


class Feeds(unittest.TestCase):
    def test_parse(self):
        items = parse_feed(FEED)
        self.assertEqual(len(items), 1)
        it = items[0]
        self.assertEqual(it["published_at"], "2026-12-05T12:45:41Z")
        self.assertEqual(it["text"], "Πλήρες κείμενο άρθρου .")
        self.assertEqual(it["categories"], ["Ερμιονίδα"])
        self.assertEqual(len(it["id"]), 40)


class Localities(unittest.TestCase):
    def test_lookup(self):
        self.assertEqual(municipality_of("ΝΑΥΠΛΙΟ"), "nafplieon")
        self.assertEqual(find_locality("21200 ΑΡΓΟΣ"), "Άργος")
        self.assertEqual(find_locality("Οδός Νέας Κίου"), None)  # different word form, no false hit
        self.assertEqual(find_locality("αριθμός 5"), None)       # 'Άρια' must not match inside words


class Originality(unittest.TestCase):
    SRC_T = "Κάηκε ολοσχερώς αυτοκίνητο στην Ερμιονίδα"
    SRC = ("Ολοσχερώς κάηκε ένα αυτοκίνητο το πρωί του Σαββάτου στο Σαλάντι της Ερμιονίδας "
           "σύμφωνα με την πυροσβεστική υπηρεσία που έσπευσε στο σημείο")

    def test_original_passes(self):
        self.assertIsNone(originality.check(
            "Φωτιά κατέστρεψε όχημα στο Σαλάντι",
            "Ένα όχημα έγινε στάχτη το Σάββατο το πρωί στο Σαλάντι. Οι πυροσβέστες έφτασαν γρήγορα.",
            self.SRC_T, self.SRC))

    def test_copied_summary_fails(self):
        r = originality.check(
            "Φωτιά σε όχημα",
            "Όπως έγινε γνωστό, σύμφωνα με την πυροσβεστική υπηρεσία που έσπευσε στο σημείο, κάηκε όχημα.",
            self.SRC_T, self.SRC)
        self.assertTrue(r and r.startswith("summary reuses"))

    def test_same_title_fails(self):
        self.assertEqual(originality.check("ΚΑΗΚΕ ολοσχερώς αυτοκίνητο στην Ερμιονίδα", "x", self.SRC_T, self.SRC),
                         "title identical to source")


class Quakes(unittest.TestCase):
    def test_rules(self):
        from quakes import distance_km, is_alert
        athens = distance_km(37.60, 22.85, 37.98, 23.73)
        self.assertTrue(80 < athens < 100)
        self.assertTrue(is_alert(4.6, athens))    # strong quake near Athens -> alert
        self.assertFalse(is_alert(4.0, athens))   # moderate quake near Athens -> no
        self.assertTrue(is_alert(3.6, 20))        # small but local -> alert
        self.assertFalse(is_alert(5.0, 400))      # far away -> no

    def test_describe(self):
        from quakes import describe
        title, summary, place = describe({"lat": 37.40, "lon": 23.00, "mag": 4.6, "depth": 9.8,
                                          "time": "2026-12-05T12:05:00.0Z"})
        self.assertEqual(place, "Κρανίδι")
        self.assertTrue(title.startswith("Σεισμός 4,6 — "))
        self.assertIn("14:05", summary)  # Athens time (UTC+2)


class Namedays(unittest.TestCase):
    def test_parse(self):
        from namedays import parse
        xml = ("<?xml version='1.0' encoding='UTF-8'?><rss><channel><item><title>&#9658;&#9658;γιορτάζουν σήμερα "
               "Σαβ 05 Δεκ 2026: Διογένης, Σάββας</title></item></channel></rss>").encode("utf-8")
        self.assertEqual(parse(xml), "Διογένης, Σάββας")


class Power(unittest.TestCase):
    def test_rows(self):
        from power import parse_rows
        rows = parse_rows([
            ["05/12/2026 08:00", "05/12/2026 14:30", "ΝΑΥΠΛΙΕΩΝ", "Οδός Παραδείγματος 1-20", "12345", "Εργασίες"],
            ["06/12/2026 09:00", "06/12/2026 11:00", "ΑΡΓΟΥΣ - ΜΥΚΗΝΩΝ", "Κουτσοπόδι", "12346", "Συντήρηση"],
            ["Δεν βρέθηκαν αποτελέσματα"],
        ])
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["municipality"], "nafplieon")
        self.assertEqual(rows[0]["start_iso"], "2026-12-05T08:00")
        self.assertEqual(rows[1]["municipality"], "argous-mykinon")

    def test_real_deddie_format(self):
        """ΔΕΔΔΗΕ uses 12-hour times with πμ/μμ and the old (pre-2011) municipality names."""
        from power import parse_rows
        rows = parse_rows([
            ["6/12/2026 7:30:00 πμ", "6/12/2026 3:30:00 μμ", "ΑΣΙΝΗΣ", "Δρέπανο", "538", "Κατασκευές"],
            ["7/12/2026 12:00:00 μμ", "7/12/2026 12:30:00 μμ", "ΚΡΑΝΙΔΙΟΥ", "Πορτοχέλι", "539", "Λειτουργία"],
            ["8/12/2026 12:15:00 πμ", "8/12/2026 2:00:00 πμ", "ΛΥΡΚΕΙΑΣ", "Σχινοχώρι", "540", "Λειτουργία"],
            ["6/12/2026 8:00:00 πμ", "6/12/2026 1:00:00 μμ", "ΥΔΡΑΣ", "Ύδρα", "541", "Λειτουργία"],
        ])
        self.assertEqual([r["municipality"] for r in rows], ["nafplieon", "ermionidas", "argous-mykinon"])
        self.assertEqual((rows[0]["start_iso"], rows[0]["end_iso"]), ("2026-12-06T07:30", "2026-12-06T15:30"))
        self.assertEqual(rows[1]["start_iso"], "2026-12-07T12:00")  # 12 μμ = noon
        self.assertEqual(rows[2]["start_iso"], "2026-12-08T00:15")  # 12 πμ = midnight


class WaterTests(unittest.TestCase):
    FEED = """<?xml version="1.0" encoding="UTF-8"?><rss><channel>
      <item><title>Αναλύσεις Νερού Ναύπλιο 23.07.26</title><link>https://x/a</link>
        <pubDate>Fri, 31 Jul 2026 10:00:00 +0000</pubDate><category>ΑΝΑΛΥΣΕΙΣ ΝΕΡΟΥ-ΥΔΡΕΥΣΗΣ</category></item>
      <item><title>Απόφαση Δ.Σ.</title><link>https://x/b</link>
        <pubDate>Fri, 31 Jul 2026 10:00:00 +0000</pubDate><category>ΑΠΟΦΑΣΕΙΣ</category></item>
    </channel></rss>""".encode("utf-8")

    def test_filter(self):
        from water_tests import parse
        self.assertEqual(len(parse(self.FEED)), 2)
        only = parse(self.FEED, "ΑΝΑΛΥΣ")
        self.assertEqual([i["url"] for i in only], ["https://x/a"])


class GoogleNews(unittest.TestCase):
    def test_source_name(self):
        xml = ("<?xml version='1.0' encoding='UTF-8'?><rss><channel><item>"
               "<title>Διακοπή ρεύματος στο Ναύπλιο - in.gr</title><link>https://news.google.com/rss/articles/x</link>"
               "<pubDate>Sat, 05 Dec 2026 10:00:00 GMT</pubDate><description>&lt;a href='x'&gt;Διακοπή&lt;/a&gt;</description>"
               "<source url='https://www.in.gr'>in.gr</source></item></channel></rss>").encode("utf-8")
        it = parse_feed(xml)[0]
        self.assertEqual(it["source_name"], "in.gr")

    def test_query_in_config(self):
        from config import SOURCES
        g = next(s for s in SOURCES if s["key"] == "gnews-outages")
        self.assertTrue(g["feed"].startswith("https://news.google.com/rss/search?q="))
        self.assertEqual(g["only_categories"], ["Διακοπές", "Έκτακτο"])


class Headers(unittest.TestCase):
    def test_user_agent_is_ascii(self):
        from config import USER_AGENT
        USER_AGENT.encode("ascii")  # raises if a header would break requests


class Duplicates(unittest.TestCase):
    def test_prompt_lists_recent(self):
        from summarize import build_prompt
        p = build_prompt("Τίτλος", "Κείμενο", recent=["Κρύο την Κυριακή", "Φωτιά στο Άργος"])
        self.assertIn("1. Κρύο την Κυριακή", p)
        self.assertIn("2. Φωτιά στο Άργος", p)
        self.assertNotIn("ΗΔΗ ΔΗΜΟΣΙΕΥΜΕΝΑ", build_prompt("Τίτλος", "Κείμενο"))

    def test_duplicate_id(self):
        from news import duplicate_id
        recent = [{"id": "a", "title": "x"}, {"id": "b", "title": "y"}]
        self.assertEqual(duplicate_id({"duplicate_of": 2}, recent), "b")
        self.assertIsNone(duplicate_id({"duplicate_of": 0}, recent))
        self.assertIsNone(duplicate_id({"duplicate_of": 7}, recent))  # out of range -> not a duplicate

    def test_similar_titles_caught_without_ai(self):
        """The AI said 0, but the titles are the same story worded differently."""
        from news import duplicate_id, similar_title
        recent = [{"id": "n1", "title": "Γιορτή του Αγίου Νικολάου στο Ναύπλιο με λιτανεία"}]
        self.assertEqual(duplicate_id({"duplicate_of": 0, "title": "Λιτανεία για τον Άγιο Νικόλαο στο Ναύπλιο"},
                                      recent), "n1")
        # a real new development, or a similar thing elsewhere, is not a duplicate
        self.assertFalse(similar_title("Κλειστός ο δρόμος προς το Ναύπλιο", "Ανοιχτός ξανά ο δρόμος προς το Ναύπλιο"))
        self.assertFalse(similar_title("Παγετός στην Αργολίδα την Κυριακή", "Πυρκαγιά στην Αργολίδα την Κυριακή"))
        self.assertFalse(similar_title("Γιορτή του Αγίου Νικολάου στο Κρανίδι",
                                       "Γιορτή του Αγίου Νικολάου στο Ναύπλιο με λιτανεία"))

    def test_second_weather_story_is_skipped(self):
        """Two outlets, same forecast: the first is published, the second skipped as duplicate."""
        import news

        class FakeDB:
            def __init__(self):
                self.stored = []

            def existing_ids(self, ids):
                return set()

            def get_meta(self, key):
                return None

            def set_meta(self, key, value):
                pass

            def query(self, sql, params=None):
                if sql.startswith("INSERT"):
                    self.stored.append((params[6], params[7], params[8]))  # status, reason, title
                return []

        long = "Κείμενο πρόγνωσης για τον καιρό στην Αργολίδα. " * 10
        items = {
            "a": [{"id": "1", "url": "https://a/1", "title": "Κρύο και βοριάδες", "published_at": "2099-01-01T10:00:00Z",
                   "categories": [], "text": long}],
            "b": [{"id": "2", "url": "https://b/2", "title": "Παγετός την Κυριακή", "published_at": "2099-01-01T09:00:00Z",
                   "categories": [], "text": long}],
        }
        seen_recent = []

        def fake_summarize(title, text, feedback=None, recent=None):
            seen_recent.append(list(recent or []))
            dup = 1 if recent else 0  # the AI recognises the forecast already on the site
            return {"is_argolida": True, "kind": "news", "title": "Ψύχρα το Σαββατοκύριακο " + title[:3],
                    "summary": "Δική μας περίληψη.", "category": "Καιρός & Περιβάλλον", "municipality": "argolida",
                    "place": "", "event_date": "", "duplicate_of": dup}

        orig = (news.SOURCES, news.fetch_feed, news.summarize)
        news.SOURCES = [{"key": "a", "name": "A", "full_text_in_feed": True},
                        {"key": "b", "name": "B", "full_text_in_feed": True}]
        news.fetch_feed = lambda src, **kw: items[src["key"]]
        news.summarize = fake_summarize
        try:
            db = FakeDB()
            news.run(db)
        finally:
            news.SOURCES, news.fetch_feed, news.summarize = orig
        self.assertEqual(db.stored[0][0], "published")
        self.assertEqual(db.stored[1][0], "skipped")
        self.assertEqual(db.stored[1][1], "duplicate_of:1")
        self.assertEqual(len(seen_recent[1]), 1)  # the second call saw the first story


class GeminiRetry(unittest.TestCase):
    def test_retry_delay(self):
        from summarize import retry_delay

        class R:
            def __init__(self, body): self.body = body
            def json(self): return self.body

        r = R({"error": {"code": 429, "details": [
            {"@type": "type.googleapis.com/google.rpc.QuotaFailure"},
            {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "23s"}]}})
        self.assertEqual(retry_delay(r), 23.0)
        self.assertIsNone(retry_delay(R({"error": {"code": 429}})))

    def test_daily_quota_detected(self):
        from summarize import _rate_limited

        class R:
            text = ""
            def __init__(self, body): self.body = body
            def json(self): return self.body

        daily = R({"error": {"details": [{"@type": "type.googleapis.com/google.rpc.QuotaFailure", "violations": [
            {"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}]}})
        minute = R({"error": {"details": [{"@type": "type.googleapis.com/google.rpc.QuotaFailure", "violations": [
            {"quotaId": "GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}]}]}})
        self.assertTrue(_rate_limited(daily).daily)
        self.assertFalse(_rate_limited(minute).daily)

    def test_next_quota_reset_is_after_pacific_midnight(self):
        from datetime import datetime, timezone
        from news import next_quota_reset
        # 10:00 Athens (08:00 UTC) on 6 Dec = 00:00 PST 6 Dec -> next reset 00:05 PST 7 Dec = 08:05 UTC
        self.assertEqual(next_quota_reset(datetime(2026, 12, 6, 8, 0, tzinfo=timezone.utc)), "2026-12-07T08:05:00Z")
        self.assertEqual(next_quota_reset(datetime(2026, 12, 6, 7, 0, tzinfo=timezone.utc)), "2026-12-06T08:05:00Z")


class Prefilter(unittest.TestCase):
    def test_mentions_argolida(self):
        from config import mentions_argolida
        self.assertTrue(mentions_argolida("Φωτιά σε διαμέρισμα της οδού Θεάτρου στο Άργος"))
        self.assertTrue(mentions_argolida("Άναψε το χριστουγεννιάτικο δέντρο του Δήμου Ναυπλιέων"))
        self.assertTrue(mentions_argolida("Συναυλία στο Πορτοχέλι"))
        self.assertTrue(mentions_argolida("Παγετός στην Αργολίδα"))
        self.assertFalse(mentions_argolida("Βλαχοκερασιά Τριπόλεως: χάθηκε μαζεύοντας μανιτάρια"))
        self.assertFalse(mentions_argolida("Το χειμερινό σινεμά επιστρέφει στο Κιάτο"))


class MoreLocalities(unittest.TestCase):
    def test_argonafplia(self):
        self.assertEqual(municipality_of("Νέο Ροεινό"), "nafplieon")
        self.assertEqual(municipality_of("Πορτοχέλι"), "ermionidas")
        self.assertEqual(find_locality("21100 Πρόνοια Ναυπλίου"), "Πρόνοια")


if __name__ == "__main__":
    unittest.main()


class Push(unittest.TestCase):
    PRIV = None

    @classmethod
    def setUpClass(cls):
        from cryptography.hazmat.primitives.asymmetric import ec
        import base64
        k = ec.generate_private_key(ec.SECP256R1())
        cls.PRIV = base64.urlsafe_b64encode(k.private_numbers().private_value.to_bytes(32, "big")).rstrip(b"=").decode()

    def test_vapid_jwt_verifies(self):
        import base64, json
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
        from push import vapid_header
        h = vapid_header("https://fcm.googleapis.com/fcm/send/abc", self.PRIV, now=1000)
        t, k = h[len("vapid t="):].split(", k=")
        d = lambda s: base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
        head, claims, sig = t.split(".")
        self.assertEqual(json.loads(d(claims)), {"aud": "https://fcm.googleapis.com", "exp": 1000 + 43200,
                                                 "sub": "mailto:contact@argolikes.gr"})
        pub = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), d(k))
        raw = d(sig)
        der = encode_dss_signature(int.from_bytes(raw[:32], "big"), int.from_bytes(raw[32:], "big"))
        pub.verify(der, f"{head}.{claims}".encode(), ec.ECDSA(hashes.SHA256()))  # raises if invalid

    def test_run_first_initialises_then_sends_and_prunes(self):
        import json, os
        import push

        class DB:
            def __init__(s):
                s.meta, s.subs, s.alerts = {}, ["https://fcm.googleapis.com/a", "https://fcm.googleapis.com/gone"], [
                    {"id": "old", "title": "Παλιό"}]
            def get_meta(s, k): return s.meta.get(k)
            def set_meta(s, k, v): s.meta[k] = v
            def query(s, sql, params=None):
                if sql.startswith("SELECT id, title"): return s.alerts
                if sql.startswith("SELECT s.endpoint"): return [{"endpoint": e} for e in s.subs]
                if sql.startswith("DELETE FROM push_subs"): s.subs.remove(params[0])
                return []

        db, calls = DB(), []
        orig_send = push.send
        push.send = lambda ep, key: calls.append(ep) or (410 if ep.endswith("gone") else 201)
        os.environ["VAPID_PRIVATE_KEY"] = self.PRIV
        try:
            self.assertEqual(push.run(db), 0)          # first run: remember "old", send nothing
            self.assertEqual(calls, [])
            db.alerts = [{"id": "new", "title": "Σεισμός"}, {"id": "old", "title": "Παλιό"}]
            self.assertEqual(push.run(db), 1)          # one delivered, one expired
            self.assertEqual(db.subs, ["https://fcm.googleapis.com/a"])
            self.assertEqual(json.loads(db.meta["push_sent_ids"])[:2], ["new", "old"])
            calls.clear()
            self.assertEqual(push.run(db), 0)          # nothing new: no push
            self.assertEqual(calls, [])
        finally:
            push.send = orig_send
            del os.environ["VAPID_PRIVATE_KEY"]


class PushTopics(unittest.TestCase):
    """Daily notifications per topic: built from the data, sent once a day inside their time window."""

    class DB:
        def __init__(s, rows):
            s.rows, s.meta, s.msgs, s.sent_to = rows, {}, [], []
        def get_meta(s, k): return s.meta.get(k)
        def set_meta(s, k, v): s.meta[k] = v
        def query(s, sql, params=None):
            if sql.startswith("SELECT s.endpoint"):
                return [{"endpoint": e} for e, topics in s.rows["subs"] if params[0].strip("%") in f",{topics},"]
            if sql.startswith("INSERT INTO push_msgs"): s.msgs.append(tuple(params))
            for key, rows in s.rows.items():
                if f"/*{key}*/" in sql: return rows
            return []

    def run_at(self, rows, hour, minute=0, sent=None):
        import push
        from datetime import datetime
        from zoneinfo import ZoneInfo
        db = self.DB(rows)
        if sent: db.meta.update(sent)
        calls = []
        orig = push.send
        push.send = lambda ep, key: calls.append(ep) or 201
        try:
            push.daily(db, "key", datetime(2026, 12, 9, hour, minute, tzinfo=ZoneInfo("Europe/Athens")))
        finally:
            push.send = orig
        return db, calls

    SUBS = [("https://fcm.googleapis.com/a", "ektakta"), ("https://fcm.googleapis.com/b", "ektakta,kairos,ekdiloseis,nea,diakopes")]
    WEATHER = [{"place": "Άργος", "temp_max": 15.6, "temp_min": 7.2, "code": 61}, {"place": "Ναύπλιο", "temp_max": 16, "temp_min": 9, "code": 3}]

    def test_weather_in_the_morning_only_to_its_topic(self):
        db, calls = self.run_at({"subs": self.SUBS, "weather": self.WEATHER}, 8)
        self.assertEqual(calls, ["https://fcm.googleapis.com/b"])
        topic, title, body, url = db.msgs[0][:4]
        self.assertEqual((topic, title, url), ("kairos", "Καιρός σήμερα", "/kairos"))
        self.assertEqual(body, "Άργος 16°/7° Βροχή · Ναύπλιο 16°/9° Συννεφιά")
        self.assertEqual(db.meta["push_daily:kairos"], "2026-12-09")

    def test_not_twice_a_day_and_not_outside_the_window(self):
        _, calls = self.run_at({"subs": self.SUBS, "weather": self.WEATHER}, 8, sent={"push_daily:kairos": "2026-12-09"})
        self.assertEqual(calls, [])
        _, calls = self.run_at({"subs": self.SUBS, "weather": self.WEATHER}, 6)
        self.assertEqual(calls, [])
        _, calls = self.run_at({"subs": self.SUBS, "weather": self.WEATHER}, 12)
        self.assertEqual(calls, [])

    def test_events_today_and_skip_when_nothing(self):
        rows = {"subs": self.SUBS, "events": [{"title": "Χριστουγεννιάτικη αγορά"}], "shows": [{"title": "Avatar"}, {"title": "Avatar"}]}
        db, calls = self.run_at(rows, 10, 30)
        self.assertEqual(len(calls), 1)
        self.assertEqual(db.msgs[0][1:4], ("Σήμερα: 1 εκδήλωση, 1 σε σινεμά/θέατρο",
                                           "Χριστουγεννιάτικη αγορά · Avatar", "/ekdiloseis"))
        _, calls = self.run_at({"subs": self.SUBS}, 10, 30)
        self.assertEqual(calls, [])

    def test_evening_news_needs_three_stories(self):
        news = [{"title": f"Είδηση {i}"} for i in range(5)]
        db, calls = self.run_at({"subs": self.SUBS, "news": news}, 19, 15)
        self.assertEqual(db.msgs[0][1:4], ("Η μέρα στην Αργολίδα: 5 ειδήσεις", "Είδηση 0 · Είδηση 1 · Είδηση 2", "/nea"))
        _, calls = self.run_at({"subs": self.SUBS, "news": news[:2]}, 19, 15)
        self.assertEqual(calls, [])

    def test_benefits_at_noon_with_the_nearest_deadline(self):
        subs = [("https://fcm.googleapis.com/a", "ektakta"), ("https://fcm.googleapis.com/b", "ektakta,epidomata")]
        rows = {"subs": subs, "benefits": [{"title": "Άνοιξε η πλατφόρμα για το επίδομα θέρμανσης", "deadline": "2026-12-15"},
                                           {"title": "Πληρωμή επιδόματος παιδιού", "deadline": None}]}
        db, calls = self.run_at(rows, 12, 10)
        self.assertEqual(calls, ["https://fcm.googleapis.com/b"])
        self.assertEqual(db.msgs[0][:4], ("epidomata", "Επιδόματα & προθεσμίες: 2 νέα",
                                          "Άνοιξε η πλατφόρμα για το επίδομα θέρμανσης (έως 15/12) · Πληρωμή επιδόματος παιδιού",
                                          "/epidomata"))

    def test_outages_in_the_morning(self):
        rows = {"subs": self.SUBS, "outages": [{"label": "Άργος"}, {"label": "Άργος"}, {"label": "Κρανίδι"}]}
        db, calls = self.run_at(rows, 7, 45)
        self.assertEqual(db.msgs[0][1:4], ("Σήμερα: 3 διακοπές νερού ή ρεύματος", "Άργος · Κρανίδι", "/diakopes"))


class Cleanup(unittest.TestCase):
    def test_deletes_form_messages_older_than_12_months(self):
        import cleanup
        from datetime import datetime, timezone
        calls = []
        class DB:
            def query(s, sql, params=None): calls.append((sql, params))
        cleanup.run(DB(), datetime(2026, 12, 9, tzinfo=timezone.utc))
        self.assertEqual(calls, [("DELETE FROM tips WHERE created_at < ?", ["2025-12-09T00:00:00Z"]),
                                 ("DELETE FROM business_leads WHERE created_at < ?", ["2025-12-09T00:00:00Z"]),
                                 ("DELETE FROM event_submissions WHERE created_at < ?", ["2025-12-09T00:00:00Z"])])


class NewsSitesAllCategories(unittest.TestCase):
    def test_news_sites_give_every_category_and_no_police_feed(self):
        import config
        by_key = {s["key"]: s for s in config.SOURCES}
        for k in ("argolika", "anagnostis", "argolikeseidhseis", "argolida24", "argolidaplanet", "argonafplia"):
            self.assertNotIn("only_categories", by_key[k], k)  # opinion, ads, obituaries are still skipped by kind
        self.assertNotIn("gnews-police", by_key)
        self.assertNotIn("only_categories", by_key["argos-gov"])  # official sources keep everything


class BenefitsAndDeadlines(unittest.TestCase):
    AADE_HTML = """<div class="view-content">
      <h3>11 Δεκ 2026</h3>
      <div class="views-row"><a href="/deltia-typoy-anakoinoseis/deltio-typoy-11122026">Δελτίο Τύπου 11/12/2026 ΑΑΔΕ–ΔΕΟΣ: Έλεγχοι σε κλινική</a></div>
      <h3>09 Δεκ 2026</h3>
      <div class="views-row"><a href="/deltia-typoy-anakoinoseis/deltio-typoy-09122026-1">Δελτίο Τύπου 09/12/2026 Άνοιξε η πλατφόρμα myΘέρμανση για το επίδομα θέρμανσης</a></div>
      <a href="/deltia-typoy-anakoinoseis?page=1">Σελίδα 2</a>
      <a href="/deltia-typoy-anakoinoseis/deltio-typoy-09122026-1">Δελτίο Τύπου 09/12/2026 Άνοιξε η πλατφόρμα myΘέρμανση για το επίδομα θέρμανσης</a>
    </div>"""

    def test_aade_list_gives_titles_links_and_dates(self):
        from feeds import parse_html_list
        items = parse_html_list(self.AADE_HTML, "https://aade.gr", r"/deltia-typoy-anakoinoseis/deltio-typoy-[\w-]+")
        self.assertEqual([i["url"] for i in items], ["https://aade.gr/deltia-typoy-anakoinoseis/deltio-typoy-11122026",
                                                     "https://aade.gr/deltia-typoy-anakoinoseis/deltio-typoy-09122026-1"])
        self.assertEqual(items[1]["title"], "Άνοιξε η πλατφόρμα myΘέρμανση για το επίδομα θέρμανσης")  # "Δελτίο Τύπου <date>" removed
        self.assertEqual(items[1]["published_at"], "2026-12-09T08:00:00Z")
        self.assertEqual(items[0]["text"], "")

    def test_national_sources_are_official_and_only_benefits(self):
        import config
        by_key = {s["key"]: s for s in config.SOURCES}
        for k in ("aade", "opeka"):
            self.assertTrue(by_key[k]["national"], k)
            self.assertEqual(by_key[k]["only_categories"], ["Επιδόματα & Προθεσμίες"], k)
        self.assertIn("Επιδόματα & Προθεσμίες", config.CATEGORIES)

    def test_deadline_saved_only_when_it_is_a_date(self):
        from news import save_deadline
        calls = []
        class DB:
            def query(s, sql, params=None): calls.append(params)
        save_deadline(DB(), "a1", "2026-12-05")
        save_deadline(DB(), "a2", "")
        save_deadline(DB(), "a3", "5 Δεκεμβρίου")
        self.assertEqual(calls, [["a1", "2026-12-05"]])

    def test_event_dates_are_not_deadlines(self):
        from news import save_deadline
        calls = []
        class DB:
            def query(s, sql, params=None): calls.append(params)
        save_deadline(DB(), "e1", "2027-01-05", kind="event")
        save_deadline(DB(), "n1", "2027-01-20", kind="news")
        self.assertEqual(calls, [["n1", "2027-01-20"]])

    def test_payment_date_saved_only_when_it_is_a_date(self):
        from news import save_payment
        calls = []
        class DB:
            def query(s, sql, params=None): calls.append((sql, params))
        save_payment(DB(), "p1", "2027-01-27")
        save_payment(DB(), "p2", "")
        self.assertEqual(len(calls), 1)
        self.assertIn("payments", calls[0][0])
        self.assertEqual(calls[0][1], ["p1", "2027-01-27"])

    def test_calendar_item_saved_only_with_date_and_title(self):
        from news import save_calendar
        calls = []
        class DB:
            def query(s, sql, params=None): calls.append((sql, params))
        save_calendar(DB(), "c1", "2027-05-23", "Βουλευτικές εκλογές")
        save_calendar(DB(), "c2", "", "Κάτι")
        save_calendar(DB(), "c3", "2027-05-23", "")
        self.assertEqual(len(calls), 1)
        self.assertIn("calendar_items", calls[0][0])
        self.assertEqual(calls[0][1], ["c1", "2027-05-23", "Βουλευτικές εκλογές"])

    def test_calendar_source_and_ai_fields(self):
        from config import SOURCES
        from summarize import SCHEMA, INSTRUCTIONS
        for f in ("calendar_date", "calendar_title"):
            self.assertIn(f, SCHEMA["properties"])
            self.assertIn(f, SCHEMA["required"])
        self.assertIn("calendar_date", INSTRUCTIONS)
        src = next(s for s in SOURCES if s["key"] == "gnews-calendar")
        self.assertTrue(src["national"] and src["calendar_only"] and src["low_priority"])

    def test_ai_returns_payment_date_and_gov_feed_covers_payments(self):
        from urllib.parse import unquote
        from config import SOURCES
        from summarize import SCHEMA, INSTRUCTIONS as PROMPT
        self.assertIn("pay_date", SCHEMA["properties"])
        self.assertIn("pay_date", SCHEMA["required"])
        self.assertIn("e-ΕΦΚΑ", PROMPT)
        q = unquote(next(s for s in SOURCES if s["key"] == "gnews-gov-programmes")["feed"])
        for w in ("συντάξεων", "πληρωμή"):
            self.assertIn(w, q)


class OwnerAlerts(unittest.TestCase):
    def test_failure_alert_schedule(self):
        from run import failure_alert
        self.assertEqual([n for n in range(1, 200) if failure_alert(n)], [4, 100, 196])

    def test_stale_alert_once_a_day(self):
        from datetime import datetime, timezone
        from run import stale_alert

        class DB:
            meta = {}
            def __init__(s, last): s.last = last
            def query(s, sql, params=None): return [{"last": s.last}]
            def get_meta(s, k): return s.meta.get(k)
            def set_meta(s, k, v): s.meta[k] = v

        now = datetime(2026, 12, 6, 12, 0, tzinfo=timezone.utc)
        self.assertIsNone(stale_alert(DB("2026-12-06T09:00:00Z"), now))
        db = DB("2026-12-05T09:00:00Z")
        self.assertIn("No new articles", stale_alert(db, now))
        self.assertIsNone(stale_alert(db, now))  # same day: no second email


class FixesAfterLiveRun(unittest.TestCase):
    def test_dates_and_times_are_not_copying(self):
        from originality import check
        src = "Η εκδήλωση θα πραγματοποιηθεί τη Δευτέρα 7 Δεκεμβρίου 2026 στις 19:30 στο δημαρχείο."
        ours = "Ενημερωτική συνάντηση γίνεται τη Δευτέρα 7 Δεκεμβρίου 2026 στις 19:30 στο Ναύπλιο."
        self.assertIsNone(check("Συνάντηση στο Ναύπλιο", ours, "Εκδήλωση", src))
        # a real copied sentence is still caught
        self.assertIsNotNone(check("x", "Η εκδήλωση θα πραγματοποιηθεί στην αίθουσα του δημοτικού συμβουλίου με ελεύθερη είσοδο",
                                   "y", "Η εκδήλωση θα πραγματοποιηθεί στην αίθουσα του δημοτικού συμβουλίου με ελεύθερη είσοδο"))

    def test_pause_is_per_model(self):
        """Switching GEMINI_MODEL must not wait for the old model's quota reset."""
        import news
        self.assertIn(news.MODEL, news.PAUSE_KEY)

    def test_gemini_outage_stops_run_early(self):
        """Timeouts/503 twice in a row: stop instead of waiting 60 s on every article."""
        import news, requests

        class DB:
            def __init__(s): s.stored = []
            def existing_ids(s, ids): return set()
            def get_meta(s, k): return None
            def set_meta(s, k, v): pass
            def query(s, sql, params=None):
                if sql.startswith("INSERT"): s.stored.append(params[6])
                return []

        long = "Κείμενο για εκδήλωση στο Ναύπλιο με αρκετές λέξεις. " * 10
        items = [{"id": str(i), "url": f"https://a/{i}", "title": f"Θέμα {i} Ναύπλιο", "published_at": f"2099-01-01T1{i}:00:00Z",
                  "categories": [], "text": long} for i in range(5)]
        calls = []

        def boom(*a, **k):
            calls.append(1)
            raise requests.exceptions.ReadTimeout("timed out")

        orig = (news.SOURCES, news.fetch_feed, news.summarize)
        news.SOURCES = [{"key": "a", "name": "A", "full_text_in_feed": True}]
        news.fetch_feed = lambda src, **kw: items
        news.summarize = boom
        try:
            news.run(DB())
        finally:
            news.SOURCES, news.fetch_feed, news.summarize = orig
        self.assertEqual(len(calls), 2)


class GeminiOverload(unittest.TestCase):
    def test_503_is_retried_once(self):
        import summarize

        class R:
            def __init__(s, code): s.status_code = code
            def raise_for_status(s):
                if s.status_code >= 400: raise summarize.requests.HTTPError(response=s)
            def json(s): return {"candidates": [{"content": {"parts": [{"text": '{"ok": true}'}]}}]}

        replies = [R(503), R(200)]
        orig = (summarize._post, summarize.time.sleep)
        summarize._post = lambda body: replies.pop(0)
        summarize.time.sleep = lambda s: None
        try:
            self.assertEqual(summarize.summarize("t", "x"), {"ok": True})
            self.assertEqual(replies, [])
        finally:
            summarize._post, summarize.time.sleep = orig


class WeatherDetail(unittest.TestCase):
    def test_summarise_open_meteo(self):
        from weather import beaufort, summarise
        hours = [f"2026-12-06T{h:02d}:00" for h in range(24)]
        d = {"current": {"time": "2026-12-06T13:00", "temperature_2m": 11, "apparent_temperature": 8.5,
                         "weather_code": 3, "precipitation": 0.4, "is_day": 1, "wind_speed_10m": 25,
                         "wind_direction_10m": 20, "relative_humidity_2m": 88},
             "hourly": {"time": hours, "temperature_2m": list(range(24)), "weather_code": [61] * 24,
                        "precipitation_probability": [70] * 24, "is_day": [1] * 24},
             "daily": {"time": ["2026-12-06", "2026-12-07"], "weather_code": [61, 3], "temperature_2m_max": [13, 14],
                       "temperature_2m_min": [7, 6], "precipitation_probability_max": [80, 20], "wind_speed_10m_max": [30, 10]}}
        s = summarise(d)
        self.assertEqual(s["hours"][0]["t"], "13:00")      # starts at the current hour
        self.assertEqual(len(s["hours"]), 11)               # until the end of the data (max 12)
        self.assertEqual((s["precip"], s["pop_today"], s["wind_bft"]), (0.4, 80, 4))
        self.assertEqual(s["days"][1], {"date": "2026-12-07", "code": 3, "max": 14, "min": 6, "pop": 20, "bft": 2, "uv": None})
        self.assertEqual([beaufort(k) for k in (0, 5, 40, 120)], [0, 1, 6, 12])


class Frost(unittest.TestCase):
    def test_frost_alert_only_below_zero(self):
        from weather import frost_alert
        calls = []
        db = type("DB", (), {"query": lambda s, sql, p=None: calls.append(p)})()
        frost_alert(db, "Άργος", [{"date": "2026-12-06", "min": 5}, {"date": "2026-12-07", "min": 1.2}], "now")
        self.assertEqual(calls, [])
        frost_alert(db, "Άργος", [{"date": "2026-12-06", "min": 5}, {"date": "2026-12-07", "min": -2.4}], "now")
        self.assertEqual(calls[0][0], "frost-2026-12-07")
        self.assertIn("-2°C", calls[0][7])


class Fuel(unittest.TestCase):
    def test_parse_argolida_and_national_average(self):
        from fuel import parse
        csv_text = ("date,prefecture,pref_eng,diesel_driving,unleaded_100,unleaded_95,autogas\n"
                    "2026-12-03,ΝΟΜΟΣ ΑΡΓΟΛΙΔΟΣ,ARGOLIDAS,1.50,1.95,1.75,1.04\n"
                    "2026-12-03,ΝΟΜΟΣ ΑΤΤΙΚΗΣ,ATTIKIS,1.40,1.85,1.65,\n"
                    "2026-12-04,ΝΟΜΟΣ ΑΤΤΙΚΗΣ,ATTIKIS,1.41,1.86,1.66,1.00\n")
        rows = parse(csv_text)
        self.assertEqual(len(rows), 1)                       # 04/12 has no Argolida row
        self.assertEqual(rows[0]["unleaded_95"], 1.75)
        self.assertEqual(rows[0]["unleaded_95_gr"], 1.7)
        self.assertEqual(rows[0]["autogas_gr"], 1.04)        # blanks are skipped in the average


class Fix17(unittest.TestCase):
    def test_opinion_and_obituary_titles_skipped_without_ai(self):
        from news import skip_without_ai
        self.assertEqual(skip_without_ai("Άρθρο του Παναγιώτη Νίκα για την ανάπτυξη"), "prefilter_opinion")
        self.assertEqual(skip_without_ai("Γράφει ο Γιώργος Παπαδόπουλος: σκέψεις για το Ναύπλιο"), "prefilter_opinion")
        self.assertEqual(skip_without_ai("Απεβίωσε ο Ιωάννης Π. σε ηλικία 87 ετών"), "prefilter_obituary")
        self.assertEqual(skip_without_ai("Κηδεία σήμερα στο Κουτσοπόδι"), "prefilter_obituary")
        self.assertIsNone(skip_without_ai("Κλειστός ο δρόμος προς Τολό λόγω κατολίσθησης"))

    def test_no_obituary_category(self):
        from config import CATEGORIES
        self.assertNotIn("Πένθη", CATEGORIES)

    def test_ai_kinds_skipped(self):
        from news import SKIP_KINDS
        self.assertEqual(set(SKIP_KINDS), {"advertisement", "other", "opinion", "obituary"})

    def test_wordpress_posts_parsed(self):
        from feeds import parse_wp
        posts = [{"id": 9866, "date_gmt": "2026-12-05T20:47:06", "link": "https://argos.gov.gr/deltia-typou/x/",
                  "title": {"rendered": "Δωρεάν στάθμευση &#8211; Κυριακή"},
                  "content": {"rendered": "<p>Ο Δήμος <b>ανακοινώνει</b> δωρεάν στάθμευση.</p>"}}]
        items = parse_wp(posts)
        self.assertEqual(items[0]["title"], "Δωρεάν στάθμευση – Κυριακή")
        self.assertEqual(items[0]["published_at"], "2026-12-05T20:47:06Z")
        self.assertEqual(items[0]["text"], "Ο Δήμος ανακοινώνει δωρεάν στάθμευση.")
        self.assertEqual(items[0]["url"], "https://argos.gov.gr/deltia-typou/x/")


class Venues(unittest.TestCase):
    AI = {"shows": [
        {"title": "Όβολος", "kind": "film", "info": "Ελληνική ταινία, 1ω33", "times": [
            {"date": "2026-12-07", "time": "21:30"}, {"date": "2026-12-08", "time": "21:30"}]},
        {"title": "Υπάρχει και φιλότιμο!", "kind": "theatre", "info": "Κωμωδία", "times": [{"date": "2026-12-07", "time": "19:30"}]},
        {"title": "Παλιό", "kind": "film", "info": "", "times": [{"date": "2026-11-01", "time": "20:00"}]},
        {"title": "Κακό", "kind": "film", "info": "", "times": [{"date": "7/12", "time": "9"}]},
    ]}

    def test_rows_keep_future_valid_times_only(self):
        from venues import rows_from_ai
        rows = rows_from_ai({"key": "cinevalia"}, self.AI, today="2026-12-06")
        self.assertEqual([(r["title"], r["date"], r["time"]) for r in rows], [
            ("Όβολος", "2026-12-07", "21:30"), ("Όβολος", "2026-12-08", "21:30"),
            ("Υπάρχει και φιλότιμο!", "2026-12-07", "19:30")])
        self.assertEqual(rows[2]["kind"], "theatre")

    def test_wrong_year_from_the_model_is_corrected(self):
        from venues import rows_from_ai
        ai = {"shows": [{"title": "Σουέλ", "kind": "film", "info": "", "times": [
            {"date": "2025-12-26", "time": "19:00"},   # last year's date for an upcoming screening
            {"date": "2026-12-29", "time": "19:00"},
            {"date": "2027-01-02", "time": "19:00"},
            {"date": "2026-01-02", "time": "19:00"}]}]}   # January without the new year
        rows = rows_from_ai({"key": "cinevalia"}, ai, today="2026-12-25")
        self.assertEqual([r["date"] for r in rows], ["2026-12-26", "2026-12-29", "2027-01-02", "2027-01-02"])

    def test_nothing_found_keeps_the_programme_we_have(self):
        from venues import keep_old_programme
        self.assertTrue(keep_old_programme(new_rows=0, old_future=34))
        self.assertFalse(keep_old_programme(new_rows=0, old_future=0))
        self.assertFalse(keep_old_programme(new_rows=5, old_future=34))

    def test_everything_kept_up_to_a_year_ahead_films_too(self):
        from venues import rows_from_ai
        from config import VENUES
        ai = {"shows": [
            {"title": "Αντιγόνη", "kind": "theatre", "info": "", "times": [{"date": "2027-07-16", "time": "21:00"}]},
            {"title": "Συναυλία", "kind": "music", "info": "", "times": [{"date": "2027-12-20", "time": "21:00"}]},
            {"title": "Ταινία", "kind": "film", "info": "", "times": [{"date": "2027-02-20", "time": "21:00"}]},
        ]}
        rows = rows_from_ai({"key": "aefestival"}, ai, today="2026-12-13")
        self.assertEqual([r["title"] for r in rows], ["Αντιγόνη", "Ταινία"])  # 20/12/2027 is past a year
        self.assertFalse(any(v.get("months") for v in VENUES), "festivals are read all year")

    def test_unknown_kind_becomes_other(self):
        from venues import rows_from_ai
        rows = rows_from_ai({"key": "x"}, {"shows": [{"title": "A", "kind": "opera", "info": "", "times": [
            {"date": "2026-12-07", "time": "20:00"}]}]}, today="2026-12-06")
        self.assertEqual(rows[0]["kind"], "other")


class Strapi(unittest.TestCase):
    def test_parse_arcci(self):
        from feeds import parse_strapi
        data = {"data": [
            {"id": 7534, "attributes": {"published": "2026-12-02", "publishedAt": "2026-12-02T10:11:12.345Z",
                                        "title": "Δελτίο Τύπου: Βραβεία", "body": "<p>Το Επιμελητήριο Αργολίδας</p>"}},
            {"id": 12, "attributes": {"published": "2026-11-20", "publishedAt": "2024-01-01T00:00:00.000Z",
                                      "title": "Παλιά μεταφορά", "body": "<p>x</p>"}},
            {"id": 13, "attributes": {"published": None, "title": "", "body": ""}},
        ]}
        items = parse_strapi(data, "https://www.arcci.gr/page/{id}")
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]["url"], "https://www.arcci.gr/page/7534")
        self.assertEqual(items[0]["published_at"], "2026-12-02T10:11:12Z")
        self.assertEqual(items[1]["published_at"], "2026-11-20T08:00:00Z")  # CMS date differs: use the shown date
        self.assertIn("Επιμελητήριο Αργολίδας", items[0]["text"])

    def test_new_sources_in_config(self):
        from config import SOURCES
        keys = {s["key"]: s for s in SOURCES}
        for k in ("argolida24", "argolidaplanet", "argonafplia", "deya-arm", "dipe-argolida", "arcci"):
            self.assertIn(k, keys)
        self.assertNotIn("17", keys["argolida24"]["wp_api"][0].split("categories=")[1].split(","))


class AllLocalities(unittest.TestCase):
    def test_villages_map_to_their_municipality(self):
        cases = {"Ίρια": "nafplieon", "Τολό": "nafplieon", "Κιβέρι": "argous-mykinon", "Πουλλακίδα": "nafplieon",
                 "Τημένιο": "argous-mykinon", "Φρέγκαινα": "argous-mykinon", "Δήμαινα": "epidavrou",
                 "Θυνί": "ermionidas", "Πλέπι": "ermionidas", "Καραθώνα": "nafplieon"}
        for name, slug in cases.items():
            self.assertEqual(municipality_of(name), slug, name)

    def test_names_unique_and_no_common_words(self):
        from config import LOCALITIES
        names = [_n for v in LOCALITIES.values() for _n in v]
        self.assertEqual(len(names), len(set(names)))  # a name in two municipalities would be ambiguous
        self.assertGreater(len(names), 120)
        for word in ("Το νερό είναι πανόραμα με γάλα στη στέρνα", "βρήκαν πηγάδια και χαντάκια"):
            self.assertIsNone(find_locality(word), word)
        self.assertEqual(find_locality("Τροχαίο στη Νέα Δήμαινα"), "Νέα Δήμαινα")  # longest name wins


class PharmacyCities(unittest.TestCase):
    def test_city_options(self):
        from pharmacies import city_values
        html = '<select name="poleis_efimeries"><option value="">Επιλογή Πόλης</option>' \
               '<option value="65">Αγία Τριάδα</option><option value="87">Τολό</option></select>'
        self.assertEqual(city_values(html), ["65", "87"])


class WholeArgolida(unittest.TestCase):
    def test_weather_reaches_the_edges(self):
        from config import WEATHER_PLACES
        places = [p["place"] for p in WEATHER_PLACES]
        self.assertEqual(places[:4], ["Άργος", "Ναύπλιο", "Λυγουριό", "Κρανίδι"])  # front-page bar order
        for p in ("Κιβέρι", "Αχλαδόκαμπος", "Πόρτο Χέλι", "Ερμιόνη"):
            self.assertIn(p, places)
        for p in WEATHER_PLACES:
            self.assertEqual(municipality_of(p["place"]), p["municipality"], p["place"])

    def test_google_news_covers_edges(self):
        from urllib.parse import unquote
        from config import SOURCES
        for s in SOURCES:
            if s["key"].startswith("gnews") and not s.get("national"):
                q = unquote(s["feed"])
                self.assertIn("Κιβέρι", q)
                self.assertIn('"Πόρτο Χέλι"', q)


SAMPLES_HTML = """<table><tr><th>Ημερομηνία Δειγματοληψίας</th><th>Κολοβακτηρίδια</th><th>Εντερόκοκκοι</th></tr>
<tr><td class="views-field-field-sample-date"><a href="/el/eperservice/218567/X">12-10-2026</a> </td>
<td class="views-field-field-concec">92 </td><td class="views-field-field-concie">5 </td></tr>
<tr><td class="views-field-field-sample-date"><a href="/el/eperservice/218566/X">14-09-2026</a></td>
<td class="views-field-field-concec">&lt;1</td><td class="views-field-field-concie">640</td></tr></table>"""
RATING_HTML = "<table><tr><th>Έτος</th><th>Αξιολόγηση</th></tr><tr><td>2024</td><td>Εξαιρετική</td></tr>" \
              "<tr><td>2022</td><td>Καλή</td></tr></table>"
PROFILE_HTML = """<div class="field field--name-field-coast-type"><div class="field__label">Έιδος Ακτής</div>
<div class="field__item">Βότσαλο</div></div>
<div class="field field--name-field-coast-infrastructure"><div class="field__label">Υποδομές</div>
<div class="field__items"><div class="field__item">WC</div><div class="field__item">Ντους</div></div></div>
<div class="field field--name-field-coast-shadow"><div class="field__label">Σκίαση</div><div class="field__item">Ομπρέλες</div></div>
<div class="field field--name-field-coast-disabled-access"><div class="field__label">ΑΜΕΑ</div><div class="field__item">ΝΑΙ</div></div>"""


class Beaches(unittest.TestCase):
    def test_samples(self):
        from beaches import parse_samples
        s = parse_samples(SAMPLES_HTML)
        self.assertEqual(s[0], {"date": "2026-10-12", "ecoli": 92, "entero": 5, "ok": True,
                                "detail": "/el/eperservice/218567/X"})
        self.assertEqual(s[1], {"date": "2026-09-14", "ecoli": 0, "entero": 640, "ok": False,
                                "detail": "/el/eperservice/218566/X"})

    def test_rating_and_profile(self):
        from beaches import parse_profile, parse_rating
        self.assertEqual(parse_rating(RATING_HTML), ("Εξαιρετική", 2024))
        self.assertEqual(parse_profile(PROFILE_HTML),
                         {"type": "Βότσαλο", "facilities": ["WC", "Ντους"], "shade": "Ομπρέλες", "amea": True})

    def test_config(self):
        from config import BEACHES, BLUE_FLAGS
        codes = {b[0] for b in BEACHES}
        self.assertEqual(len(codes), len(BEACHES))
        for year, flagged in BLUE_FLAGS.items():
            self.assertTrue(set(flagged) <= codes, year)
        self.assertEqual({b[2] for b in BEACHES}, {"argous-mykinon", "nafplieon", "epidavrou", "ermionidas"})

    def test_alert_only_for_recent_bad_sample(self):
        from beaches import alert_sample
        bad = {"date": "2026-07-10", "ecoli": 900, "entero": 10, "ok": False}
        self.assertEqual(alert_sample([bad], today="2026-07-15"), bad)
        self.assertIsNone(alert_sample([bad], today="2026-08-15"))          # too old
        self.assertIsNone(alert_sample([dict(bad, ok=True)], today="2026-07-15"))


class Timetables(unittest.TestCase):
    def test_timetable_pages(self):
        from timetables import is_timetable_page
        page = {"link": "https://www.ktelargolida.gr/naufplio-tolo/",
                "content": {"rendered": "<p>ΝΑΥΠΛΙΟ – ΤΟΛΟ</p><p>07:00 – 10:30 – 14:30 – 16:30 – 18:30 – 20:30</p>"}}
        self.assertTrue(is_timetable_page(page))
        self.assertFalse(is_timetable_page(dict(page, link="https://www.ktelargolida.gr/en/drepano-tolo/")))
        self.assertFalse(is_timetable_page(dict(page, content={"rendered": "<p>Επικοινωνία 09:00 – 17:00</p>"})))

    def test_rows_from_ai(self):
        from timetables import rows_from_ai
        ai = {"routes": [
            {"origin": "Ναύπλιο", "destination": "Τολό", "via": ["Άρια", "Δρέπανο"], "days": "weekdays",
             "times": ["07:00", "10:30", "7:5", "25:00", "14:30"], "notes": "", "valid_from": "", "valid_to": ""},
            {"origin": "Ναύπλιο", "destination": "Καραθώνα", "via": [], "days": "funday",
             "times": ["09:30"], "notes": "Μόνο καλοκαίρι", "valid_from": "2026-06-17", "valid_to": "2026-08-16"},
            {"origin": "", "destination": "Άργος", "via": [], "days": "daily", "times": ["09:00"]},
        ]}
        rows = rows_from_ai(ai)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["times"], ["07:00", "10:30", "14:30"])
        self.assertEqual(rows[0]["via"], "Άρια, Δρέπανο")
        self.assertEqual(rows[1]["days"], "daily")          # unknown day type falls back to daily
        self.assertEqual(rows[1]["valid_to"], "2026-08-16")


class OfficialBackfill(unittest.TestCase):
    def test_official_sources_keep_90_days(self):
        from config import SOURCES
        from news import source_cutoff
        now = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
        keys = {s["key"]: s for s in SOURCES}
        self.assertEqual(source_cutoff(keys["argos-gov"], now), "2026-09-08T12:00:00Z")
        self.assertEqual(source_cutoff(keys["argolika"], now), "2026-12-04T12:00:00Z")  # news sites: 3 days
        for k in ("argos-gov", "epidavros-gov", "ermionida-gov", "ppel-argolida", "arcci", "ktel-argolida"):
            self.assertGreaterEqual(keys[k].get("backfill_days", 0), 90, k)

    def test_deep_wp_url(self):
        from feeds import wp_url
        now = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
        base = "https://argos.gov.gr/wp-json/wp/v2/posts?categories=1,65,64"
        self.assertIn("per_page=15", wp_url(base, None, now))
        deep = wp_url(base, 90, now)
        self.assertIn("per_page=100", deep)
        self.assertIn("after=2026-09-08T12:00:00", deep)
        self.assertTrue(deep.startswith(base + "&"))

    def test_board_notices_skipped_without_ai(self):
        from news import skip_without_ai
        self.assertEqual(skip_without_ai("Πρόσκληση για συνεδρίαση δημοτικού συμβουλίου στις 18/8/2026"), "prefilter_board")
        self.assertEqual(skip_without_ai("Πίνακας συζητηθέντων θεμάτων κατά την υπ’ 21/2026 Τακτική Συνεδρίαση"), "prefilter_board")
        self.assertIsNone(skip_without_ai("Υποβολή νέων αιτήσεων voucher ΕΣΠΑ για εγγραφή παιδιών"))


class Relay(unittest.TestCase):
    def test_blocked_hosts_go_through_the_worker(self):
        import feeds
        from unittest import mock
        env = {"RELAY_URL": "https://argolikes.gr/api/relay", "RELAY_TOKEN": "t"}
        with mock.patch.dict(os.environ, env):
            url, headers = feeds.route("https://www.ktelargolida.gr/wp-json/wp/v2/pages?per_page=100")
            self.assertTrue(url.startswith("https://argolikes.gr/api/relay?url=https%3A%2F%2Fwww.ktelargolida.gr"))
            self.assertEqual(headers["X-Relay-Token"], "t")
            self.assertEqual(feeds.route("https://argos.gov.gr/feed/")[0], "https://argos.gov.gr/feed/")
            # aade.gr and nafplio.gr refuse the relay too (403 from Cloudflare): read directly / via Google News
            for u in ("https://aade.gr/deltia-typoy-anakoinoseis", "https://nafplio.gr/feed/"):
                self.assertEqual(feeds.route(u)[0], u)
        with mock.patch.dict(os.environ, {}, clear=True):  # no relay configured: direct
            self.assertEqual(feeds.route("https://www.ktelargolida.gr/")[0], "https://www.ktelargolida.gr/")


DETAIL_HTML = """<div class="views-row">
<div class="views-field views-field-field-bpcode"><span class="views-label">Κωδικός Σημείου Δειγματοληψίας: </span><div class="field-content">ELBW039236079101</div></div>
<div class="views-field views-field-field-coast-name"><span class="views-label">Όνομα Ακτής: </span><div class="field-content">Αρβανιτιά</div></div>
<div class="views-field views-field-field-point-desc"><span class="views-label">Περιγραφή Σημείου Δειγματοληψίας: </span><div class="field-content"><p>Μέσον ακτής</p></div></div>
<div class="views-field views-field-field-sample-date"><span class="views-label">Ημερομηνία Δειγματοληψίας: </span><div class="field-content"><time datetime="2026-10-12">2026-10-12</time></div></div>
<div class="views-field views-field-field-sample-time"><span class="views-label">Ώρα Δειγματοληψίας:: </span><div class="field-content">11:37:00</div></div>
<div class="views-field views-field-field-water"><span class="views-label">Κατάσταση Υδάτινης Επιφάνειας: </span><div class="field-content">Ήρεμη</div></div>
<div class="views-field views-field-field-ent"><span class="views-label">Intestinal Enterococci (cfu/100ml): </span><div class="field-content">5</div></div>
<div class="views-field views-field-field-plastic"><span class="views-label">Πλαστικά: </span><div class="field-content">Μικρή Ποσότητα</div></div>
<div class="views-field views-field-field-nomos"><span class="views-label">Νομός: </span><div class="field-content"></div></div>
</div>"""


class BeachDetails(unittest.TestCase):
    def test_sample_links(self):
        from beaches import parse_samples
        self.assertEqual(parse_samples(SAMPLES_HTML)[0]["detail"], "/el/eperservice/218567/X")

    def test_sample_detail(self):
        from beaches import parse_sample_detail
        d = parse_sample_detail(DETAIL_HTML)
        self.assertEqual(d["point"], "Μέσον ακτής")
        self.assertEqual(d["time"], "11:37")
        self.assertEqual(d["fields"], [["Κατάσταση Υδάτινης Επιφάνειας", "Ήρεμη"],
                                       ["Intestinal Enterococci (cfu/100ml)", "5"], ["Πλαστικά", "Μικρή Ποσότητα"]])

    def test_keep_known_details(self):
        from beaches import merge_details
        old = [{"date": "2026-09-14", "details": {"time": "10:00"}}]
        new = [{"date": "2026-10-12"}, {"date": "2026-09-14"}]
        merged = merge_details(new, old)
        self.assertNotIn("details", merged[0])
        self.assertEqual(merged[1]["details"], {"time": "10:00"})


class Mountains(unittest.TestCase):
    def test_summary(self):
        from mountains import summarise
        api = {"current": {"temperature_2m": -1.4, "weather_code": 73, "is_day": 1, "wind_speed_10m": 22},
               "hourly": {"time": ["2026-12-08T10:00", "2026-12-08T11:00"], "snow_depth": [0.35, 0.36]},
               "daily": {"time": ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"],
                         "snowfall_sum": [2.1, 0.0, 5.4, 9.9], "temperature_2m_min": [-4, -3, -6, -2],
                         "temperature_2m_max": [1, 2, 0, 3]}}
        s = summarise(api, "2026-12-08T11:20")
        self.assertEqual(s["snow_cm"], 36)
        self.assertEqual(s["snowfall_3d_cm"], 7.5)   # today + next two days
        self.assertEqual(s["temp"], -1.4)
        self.assertEqual(s["days"][0], {"date": "2026-12-08", "min": -4, "max": 1, "snow": 2.1})
        self.assertEqual(len(s["days"]), 4)


class PoliceNews(unittest.TestCase):
    def test_news_sites_give_police_and_accident_stories(self):
        from config import SOURCES
        sites = [s for s in SOURCES if s["key"] in ("argolika", "anagnostis", "argolikeseidhseis", "argolida24",
                                                     "argolidaplanet", "argonafplia")]
        self.assertEqual(len(sites), 6)
        for s in sites:
            self.assertNotIn("only_categories", s)  # every category, police and accidents included

    def test_bare_deaths_are_skipped_but_crashes_and_robberies_are_not(self):
        from news import skip_without_ai
        self.assertEqual(skip_without_ai("Βρέθηκε νεκρός ηλικιωμένος στο σπίτι του στο Άργος"), "prefilter_obituary")
        self.assertEqual(skip_without_ai("Αυτοκτονία 45χρονου στο Ναύπλιο"), "prefilter_obituary")
        self.assertIsNone(skip_without_ai("Ληστεία σε σούπερ μάρκετ στο Άργος"))
        self.assertIsNone(skip_without_ai("Τροχαίο στην εθνική οδό Άργους – Ναυπλίου"))

    def test_prompt_keeps_police_news_neutral_and_skips_bare_deaths(self):
        from summarize import INSTRUCTIONS
        self.assertIn("only that someone died", INSTRUCTIONS)
        self.assertIn("neutral", INSTRUCTIONS)

    def test_deploy_migration_no_longer_hides_local_news(self):
        # schema.sql runs on every deploy; the fix-31 UPDATE kept hiding the news sites' local stories
        # (society, municipalities, economy) after #46 had started publishing them again.
        from pathlib import Path
        sql = (Path(__file__).resolve().parents[2] / "schema.sql").read_text(encoding="utf-8")
        self.assertNotIn("SET status = 'skipped', skip_reason = 'news_site_not_event'", sql)
        self.assertIn("SET status = 'published' WHERE status = 'skipped' AND skip_reason = 'news_site_not_event'", sql)


class QuakeListTest(unittest.TestCase):
    def test_quakes_up_to_200_km_are_listed(self):
        from quakes import listed
        self.assertTrue(listed(2.5, 87))
        self.assertTrue(listed(2.7, 159))     # was left out at 150 km
        self.assertTrue(listed(2.5, 200))
        self.assertFalse(listed(3.6, 250))    # Crete: not felt here
        self.assertFalse(listed(2.4, 50))


class MountainsReported(unittest.TestCase):
    def test_past_snowfall_is_counted_and_only_future_days_shown(self):
        from mountains import summarise
        api = {"current": {"temperature_2m": -2, "weather_code": 3, "is_day": 1, "wind_speed_10m": 10},
               "hourly": {"time": ["2026-12-25T10:00"], "snow_depth": [0.0]},
               "daily": {"time": ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"],
                         "snowfall_sum": [12.0, 3.5, 0.0, 0.0, 1.0], "temperature_2m_min": [-5, -6, -4, -3, -2],
                         "temperature_2m_max": [0, -1, 1, 2, 3]}}
        s = summarise(api, "2026-12-25T10:30")
        self.assertEqual(s["snowfall_past_cm"], 15.5)
        self.assertEqual([d["date"] for d in s["days"]], ["2026-12-25", "2026-12-26"])
        self.assertEqual(s["snowfall_3d_cm"], 1.0)

    def test_snow_report_rows_map_to_our_mountains(self):
        from mountains import report_rows
        ai = {"centres": [
            {"centre": "Ziria", "snow_base_cm": 10, "snow_top_cm": 20, "lifts": "", "status": "Not enough snow",
             "last_snowfall": "13/12/26", "updated": "25/12/2026 09:36"},
            {"centre": "Kalavrita (Helmos)", "snow_base_cm": None, "snow_top_cm": None, "lifts": "Styga, Thetis",
             "status": "", "last_snowfall": "", "updated": "25/12/2026 09:36"},
            {"centre": "Parnassos", "snow_base_cm": 50, "snow_top_cm": 90, "lifts": "", "status": "", "last_snowfall": "",
             "updated": ""},
        ]}
        rows = report_rows(ai)
        self.assertEqual(set(rows), {"ziria", "kalavryta"})
        self.assertEqual(rows["ziria"]["snow_top_cm"], 20)
        self.assertEqual(rows["kalavryta"]["lifts"], "Styga, Thetis")


class OfficialNewsSources(unittest.TestCase):
    def _q(self, key):
        from urllib.parse import unquote
        from config import SOURCES
        src = next(s for s in SOURCES if s["key"] == key)
        return src, unquote(src["feed"])

    def test_police_fire_sea_and_road_sources_stay_in_argolida(self):
        for key, must in [("gnews-astynomia", "site:astynomia.gr"), ("gnews-fire", "site:fireservice.gr"),
                          ("gnews-sea", "απαγορευτικό απόπλου"), ("gnews-roads", "κυκλοφοριακές ρυθμίσεις")]:
            src, q = self._q(key)
            self.assertIn(must, q, key)
            self.assertIn("Αργολίδα", q, key)          # always limited to Argolida places
            self.assertFalse(src.get("national"), key)  # the AI still checks it is about Argolida
        _, roads = self._q("gnews-roads")
        for road in ("Άργους", "Αρτεμίσιο"):              # roads that lead into Argolida
            self.assertIn(road, roads)

    def test_prompt_covers_sailing_bans_and_roads_into_argolida(self):
        from summarize import INSTRUCTIONS
        self.assertIn("απαγορευτικό απόπλου", INSTRUCTIONS)
        self.assertIn("roads leading into Argolida", INSTRUCTIONS)


class EventsAhead(unittest.TestCase):
    def test_search_for_announced_concerts_and_plays_months_ahead(self):
        from urllib.parse import unquote
        from config import SOURCES
        src = next(s for s in SOURCES if s["key"] == "gnews-events-ahead")
        q = unquote(src["feed"])
        for w in ("συναυλία", "προπώληση", "Αργολίδα", "when:14d"):
            self.assertIn(w, q)
        self.assertEqual(src["only_categories"], ["Εκδηλώσεις"])


class Malformed(unittest.TestCase):
    def test_text_without_spaces_is_rejected(self):
        from originality import check
        bad = "Πυροσβέστεςενεργήσανεάμεσακαιαπεγκλώβισαντετράποδοπουείχεεγκλωβιστεί"
        self.assertIn("spaces", check("Απεγκλωβισμός ζώου στο Άργος", bad, "Τίτλος πηγής", "κείμενο"))
        self.assertIn("spaces", check(bad, "Κανονική περίληψη με κενά.", "Τίτλος πηγής", "κείμενο"))
        self.assertIsNone(check("Νέο πρόγραμμα για τα αρχοντικά", "Ο δήμος ανακοίνωσε σχέδιο αποκατάστασης.",
                                "Άλλος τίτλος", "άσχετο κείμενο"))


def test_gnews_gov_only_official_sites_and_programmes():
    from urllib.parse import unquote
    from config import SOURCES, gnews_gov
    url = unquote(gnews_gov(["Σπίτι μου", "Market Pass"], "7d"))
    assert "site:gov.gr" in url and '"Σπίτι μου"' in url and "Market Pass" in url and "Αργολίδα" not in url
    src = next(s for s in SOURCES if s["key"] == "gnews-gov-programmes")
    assert src["national"] and src["only_categories"] == ["Επιδόματα & Προθεσμίες"]


class BlockedOfficialSources(unittest.TestCase):
    def test_both_by_google_news(self):
        import config
        by_key = {s["key"]: s for s in config.SOURCES}
        self.assertNotIn("nafplio-gov", by_key)  # its API and RSS both answer 403 to us: Google News only
        self.assertIn("site%3Aaade.gr", by_key["aade"]["feed"])
        self.assertNotIn("html_list", by_key["aade"])
        self.assertIn("site%3Anafplio.gr", by_key["gnews-nafplio-gov"]["feed"])
        self.assertEqual(by_key["gnews-nafplio-gov"]["municipality"], "nafplieon")
