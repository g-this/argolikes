import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import photos  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "src")


class PhotosTest(unittest.TestCase):
    def test_every_place_is_on_the_site(self):
        js = open(os.path.join(ROOT, "outdoors.js"), encoding="utf-8").read() + open(os.path.join(ROOT, "useful.js"), encoding="utf-8").read()
        for name in photos.PLACES:
            self.assertIn(f'name: "{name}"', js, name)

    def test_commons_file(self):
        self.assertEqual(photos.commons_file("https://upload.wikimedia.org/wikipedia/commons/a/ab/Lion_Gate_%28Mycenae%29.jpg"),
                         "Lion_Gate_(Mycenae).jpg")
        self.assertIsNone(photos.commons_file("https://upload.wikimedia.org/wikipedia/en/1/12/Poster.jpg"))
        # Wikipedia now adds tracking parameters to image URLs; they are not part of the file name.
        self.assertEqual(photos.commons_file("https://upload.wikimedia.org/wikipedia/commons/1/17/Palamidi_fortress_%28Nafplio%2C_Greece%29.jpg"
                                             "?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"),
                         "Palamidi_fortress_(Nafplio,_Greece).jpg")

    def test_credit(self):
        meta = {"Artist": {"value": '<a href="//commons.wikimedia.org/wiki/User:X">Jane Doe</a>'}, "LicenseShortName": {"value": "CC BY-SA 4.0"}}
        self.assertEqual(photos.credit(meta), ("Jane Doe", "CC BY-SA 4.0"))
        self.assertEqual(photos.credit({}), ("Wikimedia Commons", ""))


if __name__ == "__main__":
    unittest.main()


class PickFileTest(unittest.TestCase):
    def test_a_chosen_file_wins_over_the_article_image(self):
        self.assertEqual(photos.pick_file("Χιονοδρομικό Καλαβρύτων", {"originalimage": {"source": "https://upload.wikimedia.org/wikipedia/commons/b/ba/DE_Aroanias.svg"}}),
                         "Kalavryta ski resort panoramic.JPG")
        self.assertEqual(photos.pick_file("Σπήλαιο των Λιμνών", {}), "Σπήλαιο Λιμνών.jpg")

    def test_maps_and_drawings_are_not_photos(self):
        self.assertIsNone(photos.pick_file("Αλεπού", {"originalimage": {"source": "https://upload.wikimedia.org/wikipedia/commons/b/ba/Map.svg"}}))
        self.assertEqual(photos.pick_file("Αλεπού", {"originalimage": {"source": "https://upload.wikimedia.org/wikipedia/commons/c/ce/Fox.jpg"}}), "Fox.jpg")

    def test_every_chosen_file_is_for_a_place_on_the_site(self):
        for name in photos.FILES:
            self.assertIn(name, photos.PLACES)


class TownPhotoTest(unittest.TestCase):
    def test_towns_are_argolida_localities(self):
        from config import find_locality
        for town in photos.TOWNS:
            self.assertEqual(find_locality(town), town, town)
        self.assertFalse(set(photos.TOWNS) & set(photos.PLACES))


class SitePhotoTest(unittest.TestCase):
    def test_the_farm_uses_its_own_site_photo_with_credit(self):
        url, page, artist = photos.SITE_PHOTOS["Φάρμα Άμπελος Βοχαϊκού"]
        self.assertTrue(url.startswith("https://ampelosvochaikou.gr/"))
        self.assertEqual(page, "https://ampelosvochaikou.gr/")
        self.assertEqual(artist, "ampelosvochaikou.gr")
        self.assertNotIn("Φάρμα Άμπελος Βοχαϊκού", photos.FILES)
