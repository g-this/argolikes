import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import venues  # noqa: E402

PAGE = """<html><body>
<header><img src="/logo.png" alt="Cine Valia logo"></header>
<div class="movie"><img data-src="/uploads/zootopia-2.jpg" src="data:image/gif;base64,R0lGOD" alt="">
  <h3>ZOOTOPIA 2</h3><p>Κινούμενα σχέδια</p></div>
<div class="movie"><img src="https://cdn.example.com/avatar3_poster.webp" alt="Avatar: Φωτιά και Στάχτη"></div>
<img src="/icons/fb.svg" alt="facebook">
<img src="/uploads/zootopia-2.jpg" alt="dup">
</body></html>"""


class ShowImagesTest(unittest.TestCase):
    def test_page_images(self):
        imgs = venues.page_images(PAGE, "https://www.cinevalia.gr/")
        self.assertEqual([i["src"] for i in imgs],
                         ["https://www.cinevalia.gr/uploads/zootopia-2.jpg", "https://cdn.example.com/avatar3_poster.webp"])
        self.assertIn("ZOOTOPIA 2", imgs[0]["near"])
        self.assertEqual(imgs[1]["alt"], "Avatar: Φωτιά και Στάχτη")

    def test_images_from_ai(self):
        imgs = venues.page_images(PAGE, "https://www.cinevalia.gr/")
        ai = {"shows": [{"title": "ZOOTOPIA 2", "image": 0},
                        {"title": "Avatar: Φωτιά και Στάχτη", "image": -1},  # model missed it: matched by alt text
                        {"title": "Άγνωστη ταινία", "image": 7},             # index out of range: nothing
                        {"title": "Χωρίς", "image": -1}]}
        self.assertEqual(venues.images_from_ai(ai, imgs), {
            "ZOOTOPIA 2": "https://www.cinevalia.gr/uploads/zootopia-2.jpg",
            "Avatar: Φωτιά και Στάχτη": "https://cdn.example.com/avatar3_poster.webp"})

    def test_prompt_lists_images(self):
        imgs = venues.page_images(PAGE, "https://www.cinevalia.gr/")
        p = venues.prompt({"name": "Cine Valia", "town": "Άργος"}, "text", "2026-12-29", imgs)
        self.assertIn("[0]", p)
        self.assertIn("zootopia-2.jpg", p)


if __name__ == "__main__":
    unittest.main()
