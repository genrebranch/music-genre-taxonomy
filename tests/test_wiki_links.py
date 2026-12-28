"""Wikipedia link on genre pages: shown only when the data holds an English title; the address is built from that title."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build_site as B  # noqa: E402


def node(**ext):
    return {"name": "Two Tone", "external": ext}


def test_link_from_title():
    links = dict(B.ext_links(node(wikidata_id="Q209498", wikipedia_title="Two-tone (music genre)")))
    assert links["Wikipedia"] == "https://en.wikipedia.org/wiki/Two-tone_(music_genre)"
    assert links["Wikidata"] == "https://www.wikidata.org/wiki/Q209498"


def test_no_title_no_link():
    links = dict(B.ext_links(node(wikidata_id="Q1")))
    assert "Wikipedia" not in links and "Wikidata" in links


def test_title_encoding():
    assert B.wiki_url("Bulerías") == "https://en.wikipedia.org/wiki/Buler%C3%ADas"
    assert B.wiki_url("Drum and bass/Liquid, funk") == "https://en.wikipedia.org/wiki/Drum_and_bass/Liquid,_funk"
    assert B.wiki_url("R&B? Yes") == "https://en.wikipedia.org/wiki/R%26B%3F_Yes"
