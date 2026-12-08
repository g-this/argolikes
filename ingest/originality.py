"""Copy check: our text must not reuse long word sequences from the source."""
import re
import unicodedata

SUMMARY_NGRAM = 8   # any shared run of 8 words between our summary and the source text fails
TITLE_NGRAM = 6     # any shared run of 6 words between our title and the source title fails


def _words(s: str) -> list[str]:
    s = unicodedata.normalize("NFD", s or "")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower().replace("ς", "σ")
    return re.findall(r"\w+", s)


def _ngrams(words: list[str], n: int) -> set[tuple]:
    """Word runs, except those with 2+ numbers: dates and times ('7 Δεκεμβρίου 2026 στις 19:30') are facts."""
    runs = (tuple(words[i : i + n]) for i in range(len(words) - n + 1))
    return {g for g in runs if sum(w.isdigit() for w in g) < 2}


def shared_run(ours: str, source: str, n: int) -> str | None:
    """Return the first shared n-word run (for logging), or None if there is none."""
    src = _ngrams(_words(source), n)
    for g in _ngrams(_words(ours), n):
        if g in src:
            return " ".join(g)
    return None


MAX_WORD = 30  # longest Greek words are ~20 letters; links never belong in our text


def check(title: str, summary: str, source_title: str, source_text: str) -> str | None:
    """None if original enough, else a short reason."""
    # Broken AI output: words glued together without spaces. Shown as is, one 100-letter "word"
    # stretches the news list past the screen.
    if any(len(w) > MAX_WORD for w in f"{title} {summary}".split()):
        return "words joined without spaces; write normal Greek with a space between words"
    if _words(title) == _words(source_title):
        return "title identical to source"
    run = shared_run(title, source_title, TITLE_NGRAM)
    if run:
        return f"title reuses: {run}"
    run = shared_run(summary, source_text + " " + source_title, SUMMARY_NGRAM)
    if run:
        return f"summary reuses: {run}"
    return None
