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
