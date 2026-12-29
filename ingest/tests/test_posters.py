import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import posters  # noqa: E402


class PostersTest(unittest.TestCase):
    def test_queries(self):
        self.assertEqual(posters.queries("ΕΚΔΙΚΗΤΕΣ: Η ΑΝΟΔΟΣ ΤΟΥ DOCTOR DOOM"),
                         ["ΕΚΔΙΚΗΤΕΣ: Η ΑΝΟΔΟΣ ΤΟΥ DOCTOR DOOM", "εκδικητες: η ανοδος του doctor doom", "DOCTOR DOOM"])
        self.assertEqual(posters.queries("Σουέλ"), ["Σουέλ", "σουελ"])
        self.assertEqual(posters.queries("“ΓΙΟΡΤΙΝΗ ΔΙΑΣΚΕΔΑΣΗ ΜΕ ΤΗΝ ΠΕΠΠΑ”")[0], "ΓΙΟΡΤΙΝΗ ΔΙΑΣΚΕΔΑΣΗ ΜΕ ΤΗΝ ΠΕΠΠΑ")

    def test_pick(self):
        results = [{"id": 1, "poster_path": None, "release_date": "2026-11-01"},
                   {"id": 2, "poster_path": "/old.jpg", "release_date": "1999-01-01"},
                   {"id": 3, "poster_path": "/new.jpg", "release_date": "2026-12-10"}]
        self.assertEqual(posters.pick(results, 2026), {"id": 3, "poster_path": "/new.jpg", "release_date": "2026-12-10"})
        self.assertEqual(posters.pick([{"id": 2, "poster_path": "/old.jpg", "release_date": "1999-01-01"}], 2026)["id"], 2)
        self.assertIsNone(posters.pick([], 2026))


if __name__ == "__main__":
    unittest.main()


class EmptyReleaseDateTest(unittest.TestCase):
    def test_result_with_empty_release_date_does_not_crash(self):
        results = [{"poster_path": "/a.jpg", "release_date": "", "id": 1}, {"poster_path": "/b.jpg", "release_date": "2026-11-01", "id": 2}]
        self.assertEqual(posters.pick(results, 2026)["id"], 2)
        self.assertEqual(posters.pick(results[:1], 2026)["id"], 1)


class WantedTitlesTest(unittest.TestCase):
    def test_films_and_childrens_films_at_cinemas(self):
        import sqlite3

        class DB:
            def __init__(self):
                self.c = sqlite3.connect(":memory:")
                self.c.row_factory = sqlite3.Row
                self.c.execute("CREATE TABLE shows (venue TEXT, title TEXT, kind TEXT, date TEXT)")

            def query(self, sql, params=()):
                return [dict(r) for r in self.c.execute(sql, params)]

        db = DB()
        db.c.executemany("INSERT INTO shows VALUES (?,?,?,?)", [
            ("cinevalia", "Ταινία", "film", "2026-12-30"), ("cinevalia", "Κινούμενα σχέδια", "kids", "2026-12-30"),
            ("fougaro", "Παιδικό θέατρο", "kids", "2026-12-30"), ("cinevalia", "Παλιά", "film", "2026-12-01")])
        self.assertEqual(sorted(posters.wanted_titles(db, "2026-12-29")), sorted(["Ταινία", "Κινούμενα σχέδια"]))
