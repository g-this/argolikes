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


class CompactTextTest(unittest.TestCase):
    def test_repeated_lines_and_bare_links_dropped(self):
        text = "ΑΡΧΙΚΗ\nΤΑΙΝΙΕΣ\nΑΡΧΙΚΗ\nΤΑΙΝΙΕΣ\nΠρόγραμμα Εβδομάδας\nΣΟΥΕΛ\nΤρίτη\n29 Δεκεμβρίου 2026\n19h00\nΑΡΧΙΚΗ\nΤΑΙΝΙΕΣ\nhttps://cinevalia.gr/x\nΣΟΥΕΛ 2\nΤρίτη\n29 Δεκεμβρίου 2026\n21h30"
        out = venues.compact_text(text)
        self.assertEqual(out.count("ΑΡΧΙΚΗ"), 1)
        self.assertNotIn("https://", out)
        # schedule lines repeat across shows and must stay
        self.assertEqual(out.count("29 Δεκεμβρίου 2026"), 2)
        self.assertIn("21h30", out)

    def test_cinevalia_reads_weekly_programme_and_home(self):
        import config
        v = next(x for x in config.VENUES if x["key"] == "cinevalia")
        self.assertIn("%cf%80%cf%81%cf%8c%ce%b3%cf%81%ce%b1%ce%bc%ce%bc%ce%b1", v["url"])  # "πρόγραμμα εβδομάδας"
        self.assertEqual(v["extra_urls"], ["https://cinevalia.gr/"])


class ChallengePageTest(unittest.TestCase):
    def test_bot_check_page_is_recognised(self):
        self.assertTrue(venues.is_bot_check('<html><head><title>One moment, please...</title></head><body><div class="spinner"></div></body></html>'))
        self.assertFalse(venues.is_bot_check('<html><head><title>Πρόγραμμα εβδομάδας / εισιτήρια - CINE VALIA</title></head></html>'))


class ImagesForTitlesTest(unittest.TestCase):
    """Posters from the venue's page for the shows we already have, without the AI (it may be down)."""

    def test_matches_alt_text_and_file_name(self):
        imgs = [{"src": "https://v.gr/a.jpg", "alt": "Το Μαγεμένο Βασίλειο του Χεξ", "near": ""},
                {"src": "https://v.gr/peppa-giortini-diaskedasi.jpg", "alt": "“Γιορτινή διασκέδαση με την Πέππα”", "near": ""},
                {"src": "https://v.gr/x.jpg", "alt": "", "near": ""}]
        self.assertEqual(venues.images_for_titles(["ΤΟ ΜΑΓΕΜΕΝΟ ΒΑΣΙΛΕΙΟ ΤΟΥ ΧΕΞ", "“ΓΙΟΡΤΙΝΗ ΔΙΑΣΚΕΔΑΣΗ ΜΕ ΤΗΝ ΠΕΠΠΑ”", "ΣΟΥΕΛ"], imgs), {
            "ΤΟ ΜΑΓΕΜΕΝΟ ΒΑΣΙΛΕΙΟ ΤΟΥ ΧΕΞ": "https://v.gr/a.jpg",
            "“ΓΙΟΡΤΙΝΗ ΔΙΑΣΚΕΔΑΣΗ ΜΕ ΤΗΝ ΠΕΠΠΑ”": "https://v.gr/peppa-giortini-diaskedasi.jpg"})
