"""Offline tests for fire risk and pollen helpers."""
import os
import sys
import unittest
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import fire  # noqa: E402
from weather import pollen_high  # noqa: E402


class FireTest(unittest.TestCase):
    def test_map_image_and_day(self):
        page = '<img src="/sites/default/files/2026-07/260715.jpg" alt="Χάρτης">'
        self.assertEqual(fire.map_image(page), ("https://civilprotection.gov.gr/sites/default/files/2026-07/260715.jpg", "2026-07-15"))
        self.assertIsNone(fire.map_image("<p>τίποτα</p>"))

    def test_season(self):
        self.assertTrue(fire.in_season(date(2026, 5, 1)))
        self.assertTrue(fire.in_season(date(2026, 10, 31)))
        self.assertFalse(fire.in_season(date(2026, 12, 27)))

    def test_level_parse(self):
        self.assertEqual(fire.parse_level('{"level": 4}'), 4)
        self.assertIsNone(fire.parse_level('{"level": 9}'))
        self.assertIsNone(fire.parse_level('όχι json'))

    def test_confirm(self):
        titles = ["Πολύ υψηλός κίνδυνος πυρκαγιάς αύριο σε Αργολίδα και Κορινθία", "Άλλο θέμα"]
        self.assertTrue(fire.confirmed_by(titles))
        self.assertFalse(fire.confirmed_by(["Κίνδυνος πυρκαγιάς στην Αττική"]))


class PollenTest(unittest.TestCase):
    def test_high(self):
        self.assertEqual(pollen_high({"olive_pollen": 250, "grass_pollen": 10}), ["ελιάς"])
        self.assertEqual(pollen_high({"grass_pollen": 60, "birch_pollen": None}), ["αγρωστωδών"])
        self.assertEqual(pollen_high({}), [])


if __name__ == "__main__":
    unittest.main()
