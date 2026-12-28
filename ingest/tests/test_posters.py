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
