#!/usr/bin/env python3
"""Build the static site into _site/ (git-ignored).

Usage: python tools/build_site.py [--out DIR]
Copies site/, data/, schema/, llms.txt and llms-full.txt. Writes one page per genre, the A to Z index,
five information pages, site.css, sitemap.xml, robots.txt, 404.html and .nojekyll. Writes the JSON-LD of the
viewer from the data. Fails on a duplicate title or description.
The theme colours come from site/index.html (one home); site.css copies them at build time. Stdlib only. Output is
deterministic: same input, same bytes.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import unicodedata
from collections import defaultdict, deque
from html import escape
from pathlib import Path
from urllib.parse import quote, urlencode

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://genrebranch.com/"
REPO = "https://github.com/genrebranch/music-genre-taxonomy"
NOT_AFFILIATED = "Not affiliated with Discogs, MetaBrainz, MusicBrainz or the Wikimedia Foundation."
SITE_NAME = "Genre Branch"
TAGLINE = "Music Genre Taxonomy"
LICENCE_URL = "https://creativecommons.org/licenses/by/4.0/"
CREATOR = "Genre Branch contributors"
OG_ALT = "The genre tree with the Techno branch open, on a dark background."   # describes og.png; the viewer source must say the same
OG_SIZE = (1280, 640)
SITE_ID, SET_ID, DATA_ID = BASE + "#website", BASE + "genre/#termset", BASE + "#dataset"
PAGES: list = []   # (title, description, address) of each page written; main() checks them for duplicates
SRC_NAMES = {"discogs": "Discogs", "musicbrainz": "MusicBrainz", "wikidata": "Wikidata", "hand": "Hand-added"}

CSS = """\
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:calc(var(--fs,13px)*16/13)/1.55 var(--font)}
a{color:var(--ink)}
:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
header,main,footer{max-width:46rem;margin:0 auto;padding:0 16px}
header{padding-top:12px;padding-bottom:8px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px}
.site{display:inline-flex;align-items:center;gap:10px;min-height:44px;font-weight:700;text-decoration:none;color:var(--text)}
.site .mark{width:30px;height:30px;flex:none;color:var(--text)}
.site>span{display:block;line-height:1.15}
.site small{display:block;width:max-content;font-weight:400;color:var(--muted);font-size:.6em}   /* start value; the script fits it to the name width */
nav.main ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:0 4px}
nav.main a{display:inline-flex;align-items:center;min-height:44px;padding:0 8px;color:var(--text);text-decoration:none;border-bottom:2px solid transparent}
:where(:root:not([data-calm])) nav.main a:hover{border-bottom-color:var(--line)}
nav.main a[aria-current]{border-bottom-color:var(--ink);font-weight:650}
.skip{position:absolute;left:8px;top:-60px;z-index:10;background:var(--panel);color:var(--text);padding:10px 14px;border:1px solid var(--ink);border-radius:6px}
.skip:focus{top:8px}
nav.crumbs{color:var(--muted);font-size:14px;margin:4px 0 0}
nav.crumbs ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:2px 6px}
nav.crumbs li+li::before{content:"/";margin-right:6px;color:var(--muted)}
h1{font-size:2rem;line-height:1.2;margin:16px 0 4px;overflow-wrap:anywhere}
h2{font-size:1.15rem;margin:28px 0 6px}
.key{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;color:var(--muted)}
ul.plain{margin:0;padding-left:20px}
ul.plain li{margin:4px 0}
ul.cols{columns:2 14rem;column-gap:24px;padding-left:20px;margin:0}
ul.cols li{break-inside:avoid;margin:3px 0}
.small{color:var(--muted);font-size:14px}
ul.ev{margin:2px 0 8px;padding-left:18px;color:var(--muted);font-size:14px}
ul.ev li{margin:2px 0;overflow-wrap:anywhere}
.pill{display:inline-block;border:1px solid var(--ink);color:var(--ink);border-radius:99px;padding:0 8px;font-size:13px;font-weight:650}
.btn{display:inline-block;margin-top:20px;padding:10px 16px;min-height:44px;border:1px solid var(--ink);border-radius:6px;text-decoration:none;font-weight:600}
:where(:root:not([data-calm])) .btn:hover{background:var(--panel)}
.az{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0;padding:0;list-style:none}
.az a{display:inline-block;min-width:44px;min-height:44px;line-height:42px;text-align:center;border:1px solid var(--line);border-radius:6px;text-decoration:none}
footer{margin-top:40px;padding-top:16px;padding-bottom:32px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
footer p{margin:4px 0}
footer a{display:inline-block;padding:10px 4px}
main p,main li{max-width:40rem}
@media (prefers-reduced-motion:reduce){:root:not([data-motion=full]) *{transition:none!important;animation:none!important}}
"""

# Sets the tagline font size so the tagline is as wide as the name. The viewer has the same script.
TAG_FIT = "(function(){function fit(){var n=document.querySelector('.nm'),s=document.querySelector('.tag');if(!n||!s)return;s.style.fontSize='';var a=n.getBoundingClientRect().width,b=s.getBoundingClientRect().width;if(a>20&&b>20)s.style.fontSize=(parseFloat(getComputedStyle(s).fontSize)*a/b).toFixed(2)+'px';}fit();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);addEventListener('resize',fit);})();"
ROBOTS = "User-agent: *\nAllow: /\n\nSitemap: " + BASE + "sitemap.xml\n"


def fold(s: str) -> str:
    """ASCII-ish fold for sorting and the A to Z letter."""
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().casefold()


def url_key(key: str) -> str:
    return quote(key, safe="")


def page_url(key: str) -> str:
    return BASE + "genre/" + url_key(key) + ".html"


def jld(obj) -> str:
    """JSON for a script tag: no raw <, > or & can close the tag."""
    s = json.dumps(obj, ensure_ascii=False, indent=1, sort_keys=False)
    return s.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def ext_links(n: dict) -> list:
    e = n["external"]
    out = []
    if e.get("wikidata_id"):
        out.append(("Wikipedia", "https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/" + e["wikidata_id"]))
        out.append(("Wikidata", "https://www.wikidata.org/wiki/" + e["wikidata_id"]))
    if e.get("musicbrainz_id"):
        out.append(("MusicBrainz", "https://musicbrainz.org/genre/" + e["musicbrainz_id"]))
    if e.get("discogs_name"):
        kind = "genre" if e.get("discogs_kind") == "genre" else "style"
        out.append(("Discogs", "https://www.discogs.com/" + kind + "/"
                    + quote(e["discogs_name"].lower(), safe="!'()*").replace("%20", "+")))
    out.append(("Beatport search", "https://www.beatport.com/search?q=" + quote(n["name"], safe="!'()*")))
    return out


def cut(s: str, n: int) -> str:
    if len(s) <= n:
        return s
    s = s[: n - 1].rsplit(" ", 1)[0].rstrip(",;: ")
    return s + "…"


def theme_css(index_src: str) -> str:
    """Colour sets of the viewer: the one home is site/index.html."""
    m = re.search(r"/\* Colour sets.*?(?=\n\*\{box-sizing)", index_src, re.S)
    if not m or 'data-hue="' not in m.group(0):
        sys.exit("error: theme CSS block not found in site/index.html")
    return m.group(0) + "\n"


def look_script(css: str) -> str:
    """Apply the viewer's stored look before first paint. Same keys as the viewer: hue, fs, font, space, motion, calm."""
    hues = re.findall(r'data-hue="(\w+)"\]\{', css)
    return ("<script>try{var d=document.documentElement,h=localStorage.getItem('hue'),f=+localStorage.getItem('fs');"
            f"if({json.dumps(hues)}.indexOf(h)>=0)d.setAttribute('data-hue',h);"
            "if(f===13||f===15||f===17)d.style.setProperty('--fs',f+'px');"
            "var g=function(k){return localStorage.getItem(k)},c=g('calm')==='1',m=g('motion');"
            "if(g('font')==='atkinson')d.setAttribute('data-font','atkinson');if(g('space')==='wide')d.setAttribute('data-space','wide');"
            "if(c)d.setAttribute('data-calm','1');if(c||m==='reduced')d.setAttribute('data-motion','reduced');else if(m==='full')d.setAttribute('data-motion','full')"
            "}catch(e){}</script>\n")


LOOK = ""   # set in main() from the theme CSS

MARK = ('<svg class="mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M0 50H100M29 46C50 39 51 15 85 15H100'
        'M29 54C50 61 51 85 85 85H100" stroke="currentColor" stroke-width="7.5" fill="none"/>'
        '<circle cx="28" cy="50" r="15" fill="var(--accent)"/></svg>')


def top(rel: str, cur: str) -> str:
    """Skip link, brand and main nav. cur: id of the page; 'az-sub' marks a genre page (section, not page)."""
    items = [("tree", "Tree", rel or "./"), ("az", "A to Z", rel + "genre/"), ("about", "About", rel + "about.html"),
             ("method", "Method", rel + "method.html"), ("licence", "Licence", rel + "licence.html"),
             ("privacy", "Privacy", rel + "privacy.html"), ("accessibility", "Accessibility", rel + "accessibility.html"),
             ("disclaimer", "Disclaimer", rel + "disclaimer.html")]
    li = []
    for i, label, href in items:
        a = ' aria-current="page"' if i == cur else ' aria-current="true"' if (i, cur) == ("az", "az-sub") else ""
        li.append(f'<li><a href="{href}"{a}>{label}</a></li>')
    return ('<a class="skip" href="#main">Skip to main content</a>\n<header>\n'
            f'<a class="site" href="{rel or "./"}">{MARK}<span><span class="nm">{SITE_NAME}</span> <small class="tag">{TAGLINE}</small></span></a>\n'
            f'<script>{TAG_FIT}</script>\n'
            '<nav class="main" aria-label="Main"><ul>' + "".join(li) + "</ul></nav>\n</header>\n")


def alternates() -> str:
    """Machine-readable routes, in the head of every page."""
    return (f"<link rel=\"alternate\" type=\"application/json\" href=\"{BASE}data/taxonomy.json\" title=\"{SITE_NAME} data (JSON)\">\n"
            f"<link rel=\"alternate\" type=\"text/plain\" href=\"{BASE}llms.txt\" title=\"llms.txt\">\n")


def ld_script(obj) -> str:
    return f"<script type=\"application/ld+json\">\n{jld(obj)}\n</script>\n"


def head(title: str, desc: str, canon: str, extra: str = "", css: str = "../site.css", noindex: bool = False) -> str:
    PAGES.append((title, desc, canon))
    return (
        "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        f"<title>{escape(title)}</title>\n"
        f"<meta name=\"description\" content=\"{escape(desc, quote=True)}\">\n"
        + ("<meta name=\"robots\" content=\"noindex\">\n" if noindex else f"<link rel=\"canonical\" href=\"{escape(canon, quote=True)}\">\n")
        + "<meta name=\"theme-color\" content=\"#f4f2ec\" media=\"(prefers-color-scheme: light)\">\n"
        "<meta name=\"theme-color\" content=\"#19191a\" media=\"(prefers-color-scheme: dark)\">\n"
        f"<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:site_name\" content=\"{SITE_NAME}\">\n"
        f"<meta property=\"og:title\" content=\"{escape(title, quote=True)}\">\n"
        f"<meta property=\"og:description\" content=\"{escape(desc, quote=True)}\">\n"
        f"<meta property=\"og:url\" content=\"{escape(canon, quote=True)}\">\n"
        f"<meta property=\"og:locale\" content=\"en_GB\">\n"
        f"<meta property=\"og:image\" content=\"{BASE}og.png\">\n"
        f"<meta property=\"og:image:width\" content=\"{OG_SIZE[0]}\">\n<meta property=\"og:image:height\" content=\"{OG_SIZE[1]}\">\n"
        f"<meta property=\"og:image:alt\" content=\"{escape(OG_ALT, quote=True)}\">\n"
        "<meta name=\"twitter:card\" content=\"summary_large_image\">\n"
        f"<meta name=\"twitter:title\" content=\"{escape(title, quote=True)}\">\n"
        f"<meta name=\"twitter:description\" content=\"{escape(desc, quote=True)}\">\n"
        f"<meta name=\"twitter:image\" content=\"{BASE}og.png\">\n"
        f"<meta name=\"twitter:image:alt\" content=\"{escape(OG_ALT, quote=True)}\">\n"
        "<link rel=\"icon\" href=\"/favicon.ico\" sizes=\"32x32\">\n"
        "<link rel=\"icon\" href=\"/favicon.svg\" type=\"image/svg+xml\">\n"
        "<link rel=\"icon\" href=\"/favicon-32.png\" sizes=\"32x32\" type=\"image/png\">\n"
        "<link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">\n"
        f"{LOOK}<link rel=\"stylesheet\" href=\"{css}\">\n{alternates()}{extra}</head>\n"
    )


def foot(rel: str) -> str:
    return (
        "<footer>\n"
        f"<p>{NOT_AFFILIATED}</p>\n"
        f"<p><a href=\"{REPO}\">GitHub repository</a> · <a href=\"{REPO}/stargazers\">Star on GitHub</a> · <a href=\"{rel}data/taxonomy.json\">Data file (JSON)</a> · "
        f"<a href=\"{rel}licence.html\">Licence</a> · <a href=\"{rel}disclaimer.html\">Disclaimer</a></p>\n</footer>\n"
    )


def page(title: str, desc: str, canon: str, cur: str, rel: str, h1: str, body: str, css: str, noindex: bool = False, ld=None) -> str:
    return (head(title, desc, canon, css=css, noindex=noindex, extra=ld_script(ld) if ld else "") + "<body>\n" + top(rel, cur)
            + f"<main id=\"main\">\n<h1>{h1}</h1>\n{body}</main>\n{foot(rel)}</body>\n</html>\n")


INFO_IDS = ("about", "method", "licence", "privacy", "accessibility", "disclaimer")   # the information pages, in menu order


def md_page(path: Path) -> str:
    """HTML body of a small Markdown document: h2, paragraphs, lists, bold, code and links. The h1 line is dropped.
    A link to a file of the repository goes to that file on GitHub. Fails on a line it does not know."""
    def inline(t: str) -> str:
        t = escape(t, quote=False)
        t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
        t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
        def link(m):
            href = m.group(2)
            if not re.match(r"https?://|#", href):
                href = f"{REPO}/blob/main/" + re.sub(r"^(\./)+", "", href)
            return f'<a href="{escape(href, quote=True)}">{m.group(1)}</a>'
        return re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, t)
    out, items = [], []
    def flush():
        if items:
            out.append("<ul class=\"plain\">\n" + "".join(f"<li>{i}</li>\n" for i in items) + "</ul>\n")
            items.clear()
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("- "):
            items.append(inline(line[2:]))
            continue
        flush()
        if not line.strip() or line.startswith("# "):
            continue
        if line.startswith("## "):
            out.append(f"<h2>{inline(line[3:])}</h2>\n")
        elif line[0] in "#|>*" or line.startswith("  "):
            sys.exit(f"error: {path.name}: md_page does not know this line: {line[:60]}")
        else:
            out.append(f"<p>{inline(line)}</p>\n")
    flush()
    return "".join(out)


# The issue forms, in one place: (template file, link text, what it is for). The About page lists them.
FORMS = (
    ("suggest-link.yml", "Suggest a link", "add or remove one parent link. An automatic check runs"),
    ("suggest-source.yml", "Suggest a source", "give a public source that supports the data, speaks against it or adds a fact"),
    ("wrong-link.yml", "Wrong link", "a parent is wrong or missing, and the case is not one parent link"),
    ("missing-genre.yml", "Missing genre", "a genre or a name spelling is not in the data"),
    ("research-note.yml", "Research note", "research on one or more genres, with sources, provenance and confidence"),
    ("idea.yml", "Idea or feedback", "the suggestion box for the data, the viewer and the documents"),
)


def info_pages(doc: dict, nodes: dict, parents, kids) -> dict:
    """The five information pages: id -> (title, description, h1, body). Every count comes from the data."""
    f = lambda n: f"{n:,}"
    nn, nl = len(nodes), len(doc["links"])
    conf = {c: sum(1 for l in doc["links"] if l["confidence"] == c) for c in ("high", "medium", "low")}
    hand = sum(1 for l in doc["links"] if l["source"] == "hand")
    iso = sum(1 for k in nodes if not parents.get(k) and not kids.get(k))
    tag = sum(1 for n in nodes.values() if n["tag_level"])
    a = lambda href, t: f'<a href="{href}">{t}</a>'
    sug = REPO + "/issues/new?template=suggest-link.yml"
    P = {}
    P["about"] = ("About: an open map of music genres", f"Genre Branch is an open map of {f(nn)} music genres with {f(nl)} parent links. Each link names its source. Data as JSON and CSV, CC BY 4.0.", "About Genre Branch", f"""\
<p>Genre Branch is an open map of {f(nn)} music genres and subgenres. It holds {f(nl)} parent links. Each link names its source. A genre can have more than one parent.</p>
<h2>Who it is for</h2>
<ul class="plain">
<li><strong>People who tag music:</strong> find a genre name and see the genres above and below it. {f(tag)} genres are marked as main genres. A main genre is a good value for a file's genre tag.</li>
<li><strong>Developers:</strong> take the data as JSON or CSV. A JSON Schema describes the file.</li>
<li><strong>LLM tools:</strong> {a("llms.txt", "llms.txt")} and {a("llms-full.txt", "llms-full.txt")} give a model the whole project.</li>
</ul>
<h2>What you can do</h2>
<ul class="plain">
<li>{a("./", "Explore the tree")} in the viewer.</li>
<li>Open a genre page from the {a("genre/", "A to Z list")}.</li>
<li>Download the data files. The list is below.</li>
<li>{a("#contribute", "Contribute")} a link, a source, research or an idea.</li>
</ul>
<h2>Data files</h2>
<ul class="plain">
<li>{a("data/taxonomy.json", "taxonomy.json")}: the full data (JSON). {a("schema/taxonomy.schema.json", "taxonomy.schema.json")} is its JSON Schema.</li>
<li>CSV: {a("data/nodes.csv", "nodes.csv")}, {a("data/links.csv", "links.csv")}, {a("data/aliases.csv", "aliases.csv")} and {a("data/proposals.csv", "proposals.csv")}.</li>
<li>For LLM tools: {a("llms.txt", "llms.txt")} and {a("llms-full.txt", "llms-full.txt")}.</li>
</ul>
<h2>Open source</h2>
<p>The data, the code and the history are in the {a(REPO, "GitHub repository")}. Read the {a("method.html", "method")} to see where the links come from.</p>
<p>If the project helps you, {a(REPO, "a star on GitHub")} helps other people to find it.</p>
<h2 id="contribute">Contribute</h2>
<p>Each form opens on GitHub. You need a GitHub account. A maintainer reads each report.</p>
<ul class="plain">
{"".join(f'<li>{a(REPO + "/issues/new?template=" + t, n)}: {d}.</li>' + chr(10) for t, n, d in FORMS)}</ul>
<h2>A request, not a condition</h2>
<p>The licence asks for credit and nothing more. If you use the data and you find an error, a missing source or a better parent, tell the project. Then the next user gets the corrected data. The request is the same for a person and for a software tool that works for a person. You can ignore it. {a(REPO + "/blob/main/CONTRIBUTING.md#a-request-not-a-condition", "Read what a useful report holds")}.</p>
""")
    # One home: the text of this page is DISCLAIMER.md in the repository root.
    P["disclaimer"] = ("Disclaimer: data as is, no tie to any service", "Genre Branch is a data set and a viewer, not a service. The data comes as is, genre classification is opinion, and the project has no tie to any named service.", "Disclaimer", md_page(ROOT / "DISCLAIMER.md"))
    P["method"] = ("Method: sources, links and confidence", "Where the genres and parent links of Genre Branch come from, what sourced, derived and confidence mean, and the known limits.", "Method", f"""\
<h2>Where the data comes from</h2>
<ul class="plain">
<li><strong>Names:</strong> genres from MusicBrainz, genres and styles from Discogs. A genre in both lists is one node.</li>
<li><strong>Links:</strong> Wikidata "subclass of", MusicBrainz "subgenre of", and Discogs co-occurrence on releases.</li>
<li><strong>Hand-added links:</strong> {f(hand)} links. Each one names the page that states the link.</li>
</ul>
<h2>Sourced and derived</h2>
<ul class="plain">
<li><strong>Sourced:</strong> the source states the link.</li>
<li><strong>Derived:</strong> this project computed the link from source data.</li>
</ul>
<h2>Confidence</h2>
<ul class="plain">
<li><strong>High ({f(conf["high"])}):</strong> a source states the link.</li>
<li><strong>Medium ({f(conf["medium"])}):</strong> a chain of two Wikidata statements.</li>
<li><strong>Low ({f(conf["low"])}):</strong> a statistic from Discogs. Co-occurrence does not state a hierarchy.</li>
</ul>
<h2>Evidence</h2>
<p>Each suggestion needs a public source that states the link. An answer from an AI tool is not a source.</p>
<h2>Known limits</h2>
<ul class="plain">
<li>{f(iso)} genres have no parent and no child.</li>
<li>Wikidata contains errors. This project passes them on.</li>
<li>Genre classification is a matter of opinion.</li>
</ul>
<p>Details: {a(REPO + "/blob/main/docs/sources.md", "Sources")} and {a(REPO + "/blob/main/docs/data-guide.md", "Data guide")}.</p>
""")
    P["licence"] = ("Licence: CC BY 4.0 data, MIT code", "Genre Branch data is CC BY 4.0 and the code is MIT. How to give credit, and the licences of the MusicBrainz, Discogs and Wikidata source data.", "Licence", f"""\
<p>© 2026 Genre Branch contributors</p>
<ul class="plain">
<li><strong>Data, schema and documents:</strong> {a("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")}.</li>
<li><strong>Code:</strong> MIT.</li>
</ul>
<p>You may share links, screenshots and short extracts of this site with credit.</p>
<h2>How to give credit</h2>
<p>Use this line:</p>
<blockquote><p>Genre data from {a(REPO, "Genre Branch")}, licensed {a("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")}. Built from MusicBrainz, Discogs and Wikidata (CC0).</p></blockquote>
<h2>Source data</h2>
<ul class="plain">
<li><strong>MusicBrainz:</strong> genre data is CC0. See the {a("https://musicbrainz.org/doc/About/Data_License", "MusicBrainz data licence")}. This project does not use tags or votes.</li>
<li><strong>Discogs:</strong> data dumps are CC0. See {a("https://data.discogs.com/", "Discogs data dumps")}.</li>
<li><strong>Wikidata:</strong> structured data is CC0. See {a("https://www.wikidata.org/wiki/Wikidata:Licensing", "Wikidata licensing")}.</li>
</ul>
<p>CC0 asks for no credit. This project gives credit anyway. Details: {a(REPO + "/blob/main/docs/sources.md", "Sources")}.</p>
""")
    P["privacy"] = ("Privacy: no analytics, no cookies", "Genre Branch uses no analytics, no tracker, no cookies and no account. The viewer keeps your look options in your browser only.", "Privacy", f"""\
<ul class="plain">
<li>No analytics.</li>
<li>No tracker.</li>
<li>No cookies.</li>
<li>No account.</li>
</ul>
<h2>What your browser stores</h2>
<p>The viewer stores your choices in your browser, on your device only. It never sends them anywhere.</p>
<ul class="plain">
<li><strong>Theme</strong>, <strong>text size</strong>, <strong>font</strong>, <strong>spacing</strong>, <strong>motion</strong> and <strong>calm mode</strong>, so every page uses your look.</li>
<li><strong>Focus mode</strong> on or off.</li>
<li><strong>Order</strong> of the genres in the tree.</li>
<li><strong>Key open or closed</strong> and <strong>first-use tip closed</strong>.</li>
</ul>
<p>Clear the site data in your browser to remove them.</p>
<h2>Requests to other sites</h2>
<p>The viewer loads no file from another site. A test checks this. A link to another site loads only when you open it.</p>
<h2>Hosting</h2>
<p>GitHub Pages hosts this site. GitHub can log technical data, such as your IP address. Read the {a("https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement", "GitHub privacy statement")}.</p>
<h2>Suggest a link</h2>
<p>The "Suggest a link" route opens a public GitHub issue. Everyone can read it. Write no personal data in it.</p>
""")
    P["accessibility"] = ("Accessibility statement", "An honest accessibility statement for Genre Branch: what the tests check for keyboard and touch use, and what is not checked for screen readers.", "Accessibility", f"""\
<p>This is an honest statement, not a claim of conformance.</p>
<h2>What the tests check</h2>
<p>An automated browser test ({a(REPO + "/blob/main/tests/viewer.smoke.mjs", "tests/viewer.smoke.mjs")}) checks these:</p>
<ul class="plain">
<li>The tree is one tab stop. The arrow keys move through it.</li>
<li>You can reach the search results with the keyboard.</li>
<li>On a phone, buttons and links are at least 44 px high. The options panel fits on a 390 px wide screen.</li>
<li>Pages load without script errors and without a request to another site.</li>
<li>The two high contrast themes have a contrast ratio of 7 or more for text, and 3 or more for lines. The test computes the ratios from the theme colours.</li>
<li>The colour-safe theme has a contrast ratio of 4.5 or more for every text and accent colour.</li>
<li>The font file loads only after you pick the font. No two tree labels overlap in the Wide spacing.</li>
<li>With motion set to Reduced, a search moves to the genre in one step. With Full, it animates when your device asks for less.</li>
<li>Focus mode hides the genres outside the focus set. Calm mode hides the counts and the tip.</li>
<li>Each choice stays after a reload and applies on the other pages. "Reset options" clears them.</li>
</ul>
<h2>Options you can set</h2>
<p>Open Options in the viewer. Your choices stay in your browser.</p>
<ul class="plain">
<li><strong>Theme:</strong> light and dark themes, two high contrast themes, and one colour-safe theme in blue and orange.</li>
<li><strong>Text size:</strong> three sizes.</li>
<li><strong>Font:</strong> Standard, or Atkinson Hyperlegible. The site hosts the font file itself.</li>
<li><strong>Spacing:</strong> Standard, or Wide. Wide adds row height, line height, and space between letters and words.</li>
<li><strong>Motion:</strong> Match my device, Reduced or Full.</li>
<li><strong>Focus mode:</strong> shows only the selected genre, its path and its sub-genres.</li>
<li><strong>Calm mode:</strong> one switch for a quiet page. It reduces motion, hides the counts and the first-use tip, and removes hover effects.</li>
<li><strong>Reset options:</strong> clears all of these.</li>
</ul>
<p>The theme, text size, font, spacing, motion and calm choices also apply on these information pages and on the genre pages.</p>
<h2>What works but has no test</h2>
<ul class="plain">
<li>The theme menu has light and dark themes. You can match your device.</li>
<li>The text size option has three sizes.</li>
<li>The viewer code reads the reduced-motion setting of your device.</li>
<li>In the tree, a genre with sub-genres has a larger marker with a plus or minus sign. Main genres have a filled marker. In the point cloud a main genre is also a larger dot. Shape, fill and size carry this meaning, not colour alone.</li>
</ul>
<h2>What is not checked</h2>
<ul class="plain">
<li>No screen reader test was done.</li>
<li>No formal WCAG audit was done.</li>
<li>No person with low vision, dyslexia or colour-vision difference tried the options. Only the contrast numbers were computed.</li>
<li>The tree is dense. It is hard to use with a screen reader or a small screen.</li>
</ul>
<p>The {a("genre/", "A to Z list")} and the genre pages use plain HTML. They are an alternative to the tree.</p>
<h2>Report a problem</h2>
<p>{a(REPO + "/issues/new/choose", "Open a GitHub issue")} and say what you could not do. </p>
""")
    return P


def names_list(xs: list) -> str:
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1]


def genre_desc(n: dict, nodes: dict, ps: list, ks: list, ak: list) -> str:
    """110 to 160 characters, built from the data: kind, parents, subgenre count, aliases, link sources, listings."""
    name = n["name"]
    head_ = f"{name} is a main genre of music." if n["tag_level"] else f"{name} is a music genre."
    if ps:
        pk = list(dict.fromkeys(l["parent"] for l in ps))
        head_ += " Parent genre" + ("s" if len(pk) > 1 else "") + ": " + ", ".join(nodes[k]["name"] for k in pk[:3]) + (" and more" if len(pk) > 3 else "") + "."
    else:
        head_ += " It has no parent genre."
    # "hand" is not a source with a name: write "hand edits" in a list, and "Added by hand." for a hand-only listing
    src = lambda xs: names_list(["hand edits" if x == "hand" else SRC_NAMES.get(x, x) for x in dict.fromkeys(xs)])
    opt = []
    if ks:
        opt.append(f"{len(ks)} subgenre" + ("s" if len(ks) != 1 else "") + ".")
    if ak:
        opt.append("Also known as " + names_list(ak[:2]) + ".")
    if ps:
        opt.append("Parent links from " + src(l["source"] for l in ps) + ".")
    listed = [x for x in n.get("seen_in") or [] if x != "hand"]
    if listed:
        opt.append("Listed in " + src(listed) + ".")
    elif n.get("seen_in"):
        opt.append("Added by hand.")
    opt.append(f"Part of {SITE_NAME}, an open music genre map.")
    out = head_
    for o in opt:
        if len(out) + 1 + len(o) <= 160:
            out += " " + o
    return cut(out, 160)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(ROOT / "_site"))
    out = Path(ap.parse_args().out).resolve()

    doc = json.loads((ROOT / "data" / "taxonomy.json").read_text(encoding="utf-8"))
    nodes = {n["key"]: n for n in doc["nodes"]}
    if len({k.lower() for k in nodes}) != len(nodes):
        sys.exit("error: two keys differ only by case; file names would collide")

    # The page and its JSON-LD must match the data.
    index_src = (ROOT / "site" / "index.html").read_text(encoding="utf-8")
    for needle in (f"{len(nodes):,} music genres", "<!--seo-->", f'<link rel="canonical" href="{BASE}">',
                   f'<meta property="og:url" content="{BASE}">', f'content="{OG_ALT}"'):
        if needle not in index_src:
            sys.exit(f"error: site/index.html is out of date with the data (missing: {needle})")

    parents = defaultdict(list)  # child -> [link]
    kids = defaultdict(list)  # parent -> [child key]
    for l in doc["links"]:
        parents[l["child"]].append(l)
        kids[l["parent"]].append(l["child"])
    aliases = defaultdict(list)
    for a in doc["aliases"]:
        seen = {nodes[a["node"]]["name"].casefold()} | {x.casefold() for x in aliases[a["node"]]}
        if a["name"].casefold() not in seen:  # skip the name itself and case-only variants
            aliases[a["node"]].append(a["name"])

    def porder(l):
        rank = {("wikidata", "sourced"): 0, ("musicbrainz", "sourced"): 1, ("wikidata", "derived"): 2}   # same order as the viewer
        return (rank.get((l["source"], l["basis"]), 3), l["parent"])

    for k in parents:
        parents[k].sort(key=porder)
    for k in kids:
        kids[k] = sorted(set(kids[k]), key=lambda c: (fold(nodes[c]["name"]), c))   # one entry per sub-genre, whatever the number of sources

    def crumb_path(key):
        """Shortest parent chain from a root down to key (BFS up, wikidata parents first)."""
        prev = {key: None}
        dq = deque([key])
        while dq:
            cur = dq.popleft()
            if not parents.get(cur):
                path = []
                while cur is not None:
                    path.append(cur)
                    cur = prev[cur]
                return path  # root ... key
            for l in parents[cur]:
                if l["parent"] not in prev:
                    prev[l["parent"]] = cur
                    dq.append(l["parent"])
        return [key]  # cycle only

    if out.exists():
        shutil.rmtree(out)
    (out / "genre").mkdir(parents=True)

    def copytree(src: Path, dst: Path):
        for p in sorted(src.rglob("*")):
            if p.is_file() and p.name != ".DS_Store":
                t = dst / p.relative_to(src)
                t.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(p, t)

    copytree(ROOT / "site", out)
    copytree(ROOT / "data", out / "data")
    copytree(ROOT / "schema", out / "schema")
    for f in ("llms.txt", "llms-full.txt"):
        shutil.copyfile(ROOT / f, out / f)
    (out / ".nojekyll").write_text("", encoding="utf-8")
    (out / "robots.txt").write_text(ROBOTS, encoding="utf-8")
    global LOOK
    tcss = theme_css(index_src)
    LOOK = look_script(tcss)
    sitecss = tcss + CSS
    (out / "site.css").write_text(sitecss, encoding="utf-8")

    n_tag = sum(1 for n in nodes.values() if n["tag_level"])
    # Date of the data version: the release heading in CHANGELOG.md. None if there is none; then no date is written.
    m = re.search(r"^## \[" + re.escape(doc["version"]) + r"\] - (\d{4}-\d\d-\d\d)", (ROOT / "CHANGELOG.md").read_text(encoding="utf-8"), re.M)
    dmod = m.group(1) if m else None
    website = {"@type": "WebSite", "@id": SITE_ID, "name": SITE_NAME, "alternateName": TAGLINE, "url": BASE, "inLanguage": "en"}
    ref_site = {"@id": SITE_ID}
    csvs = sorted((ROOT / "data").glob("*.csv"))
    dataset = {"@type": "Dataset", "@id": DATA_ID, "name": doc["name"],
               "description": f"A taxonomy of {len(nodes):,} music genres and subgenres with {len(doc['links']):,} sourced parent links, "
                              f"{len(doc['aliases']):,} aliases and links to Discogs, MusicBrainz and Wikidata.",
               "url": BASE, "version": doc["version"], "license": LICENCE_URL, "isAccessibleForFree": True, "inLanguage": "en",
               "keywords": ["music genres", "subgenres", "taxonomy", "genre tree", "music metadata", "Discogs", "MusicBrainz", "Wikidata", "open data"],
               "creator": {"@type": "Organization", "name": CREATOR, "url": REPO}, "sameAs": [REPO], "isPartOf": ref_site,
               "isBasedOn": [{"@type": "Dataset", "name": "Discogs data dumps (genres and styles)", "url": "https://data.discogs.com/"},
                             {"@type": "Dataset", "name": "MusicBrainz genres", "url": "https://musicbrainz.org/genres"},
                             {"@type": "Dataset", "name": "Wikidata", "url": "https://www.wikidata.org/"}],
               "distribution": [{"@type": "DataDownload", "name": "taxonomy.json", "encodingFormat": "application/json", "contentUrl": BASE + "data/taxonomy.json"}]
                               + [{"@type": "DataDownload", "name": c.name, "encodingFormat": "text/csv", "contentUrl": BASE + "data/" + c.name} for c in csvs]}
    if dmod:
        dataset["dateModified"] = dmod
    # SearchAction left out: the viewer address ?g=<key> takes a genre key, not free text.
    seo = ("<link rel=\"alternate\" type=\"application/json\" href=\"" + BASE + "data/taxonomy.json\" title=\"" + SITE_NAME + " data (JSON)\">\n"
           "<link rel=\"alternate\" type=\"text/plain\" href=\"" + BASE + "llms.txt\" title=\"llms.txt\">\n"
           "<meta property=\"og:locale\" content=\"en_GB\">\n"
           + ld_script({"@context": "https://schema.org", **website}) + ld_script({"@context": "https://schema.org", **dataset}))
    (out / "index.html").write_text(index_src.replace("<!--seo-->\n", seo), encoding="utf-8")
    vt = re.search(r"<title>(.*?)</title>", index_src, re.S).group(1)
    vd = re.search(r'<meta name="description" content="(.*?)">', index_src).group(1)
    PAGES.append((vt, vd, BASE))
    ordered = sorted(nodes.values(), key=lambda n: (fold(n["name"]), n["key"]))

    # ---- genre pages ----
    for n in ordered:
        key, name = n["key"], n["name"]
        ps, ks, ak = parents.get(key, []), kids.get(key, []), aliases.get(key, [])
        path = crumb_path(key)
        canon = page_url(key)

        desc = genre_desc(n, nodes, ps, ks, ak)
        title = next((t for t in (f"{name}: genre, parents and subgenres | {SITE_NAME}", f"{name} | {SITE_NAME}") if len(t) <= 60),
                     f"{name} | {SITE_NAME}")

        same = [u for t, u in ext_links(n) if t in ("Wikidata", "MusicBrainz", "Discogs")]
        term = {"@context": "https://schema.org", "@type": "DefinedTerm", "name": name, "identifier": key, "url": canon, "description": desc,
                "inDefinedTermSet": {"@type": "DefinedTermSet", "@id": SET_ID, "name": doc["name"], "url": BASE + "genre/"}}
        if ak:
            term["alternateName"] = ak
        if same:
            term["sameAs"] = same
        crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement":
                  [{"@type": "ListItem", "position": 1, "name": SITE_NAME, "item": BASE}] +
                  [{"@type": "ListItem", "position": i + 2, "name": nodes[k]["name"], "item": page_url(k)} for i, k in enumerate(path)]}
        extra = ld_script(term) + ld_script(crumbs)

        h = [head(title, desc, canon, extra), "<body>\n", top("../", "az-sub"), "<main id=\"main\">\n",
             "<nav class=\"crumbs\" aria-label=\"Breadcrumb\"><ol>\n<li><a href=\"../\">Home</a></li>\n"]
        for k in path[:-1]:
            h.append(f"<li><a href=\"{url_key(k)}.html\">{escape(nodes[k]['name'])}</a></li>\n")
        h.append(f"<li aria-current=\"page\">{escape(name)}</li>\n</ol></nav>\n")
        h.append(f"<h1>{escape(name)}</h1>\n<div class=\"key\">{escape(key)}</div>\n")

        h.append("<h2>Parent genres</h2>\n")
        if ps:
            # One row per parent genre. Each source for that link is one line under it.
            h.append("<ul class=\"plain parents\">\n")
            for pkey in dict.fromkeys(l["parent"] for l in ps):
                rows = [l for l in ps if l["parent"] == pkey]
                h.append(f"<li><a href=\"{url_key(pkey)}.html\">{escape(nodes[pkey]['name'])}</a>"
                         f" <span class=\"small\">{len(rows)} source{'s' if len(rows) != 1 else ''}</span>\n<ul class=\"ev\">\n")
                for l in rows:
                    h.append(f"<li>{escape(SRC_NAMES.get(l['source'], l['source']))}, {escape(l['basis'])}, {escape(l['confidence'])} confidence. {escape(l['evidence'])}</li>\n")
                h.append("</ul></li>\n")
            h.append("</ul>\n")
        else:
            h.append("<p>None. This genre sits at the top of the tree.</p>\n")

        h.append("<h2>Subgenres</h2>\n")
        if ks:
            h.append("<ul class=\"cols\">\n" + "".join(
                f"<li><a href=\"{url_key(c)}.html\">{escape(nodes[c]['name'])}</a></li>\n" for c in ks) + "</ul>\n")
        else:
            h.append("<p>None listed.</p>\n")

        if ak:
            h.append("<h2>Also known as</h2>\n<ul class=\"plain\">\n" + "".join(f"<li>{escape(a)}</li>\n" for a in ak) + "</ul>\n")

        h.append("<h2>Main genre</h2>\n")
        if n["tag_level"]:
            h.append("<p><span class=\"pill\">Main genre</span> This genre is broad enough to write as a genre tag on a track, "
                     "and fine enough to be useful. It is one of " f"{n_tag} such genres.</p>\n")
        else:
            h.append("<p>This genre is not marked as a main genre. It is broader or narrower than the depth that a file's genre tag usually uses.</p>\n")

        h.append("<h2>External links</h2>\n<ul class=\"plain\">\n")
        for t, u in ext_links(n):
            h.append(f"<li><a href=\"{escape(u, quote=True)}\" target=\"_blank\" rel=\"noopener noreferrer\">{escape(t)}</a> <span class=\"small\">(opens in a new tab)</span></li>\n")
        h.append("</ul>\n")
        h.append(f"<p><a class=\"btn\" href=\"../?g={url_key(key)}\">Open in the tree viewer</a></p>\n")
        sug = f"{REPO}/issues/new?" + urlencode({"template": "suggest-link.yml", "change": "Add a parent", "child": key, "title": "Suggest: " + n["name"]})
        h.append("<h2>Suggest a change</h2>\n"
                 f"<p><a class=\"btn\" href=\"{escape(sug, quote=True)}\">Suggest a parent for this genre</a> "
                 f"<a href=\"{REPO}/issues/new/choose\">Report another problem</a></p>\n"
                 "<p class=\"small\">You need a GitHub account. Each suggestion needs a public source.</p>\n")
        h.append(f"</main>\n{foot('../')}</body>\n</html>\n")
        (out / "genre" / f"{key}.html").write_text("".join(h), encoding="utf-8")

    # ---- A to Z index ----
    groups = defaultdict(list)
    for n in ordered:
        c = fold(n["name"])[:1].upper()
        groups[c if c.isalpha() else "#"].append(n)
    letters = sorted(groups, key=lambda c: (c == "#", c))
    idx_desc = (f"All {len(nodes):,} music genres and subgenres in {SITE_NAME}, from A to Z. {n_tag} are main genres. "
                "Each page lists parents, subgenres, aliases and sources.")
    # CollectionPage: the page is a list. Its main entity is the term set that each genre page names in inDefinedTermSet.
    az_ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": f"All {len(nodes):,} music genres, A to Z", "description": idx_desc,
             "url": BASE + "genre/", "isPartOf": ref_site, "inLanguage": "en",
             "mainEntity": {"@type": "DefinedTermSet", "@id": SET_ID, "name": doc["name"], "url": BASE + "genre/"}}
    h = [head(f"All {len(nodes):,} music genres A to Z | {SITE_NAME}", idx_desc, BASE + "genre/", ld_script(az_ld)),
         "<body>\n", top("../", "az"), "<main id=\"main\">\n",
         f"<h1>All {len(nodes):,} music genres, A to Z</h1>\n<p>Main genres are marked <span class=\"pill\">main</span>. "
         "Open a genre for its parents, subgenres and links, or use the <a href=\"../\">tree viewer</a>.</p>\n",
         "<ul class=\"az\">" + "".join(f"<li><a href=\"#l-{'0' if c == '#' else c}\">{escape(c)}</a></li>" for c in letters) + "</ul>\n"]
    for c in letters:
        h.append(f"<h2 id=\"l-{'0' if c == '#' else c}\">{escape(c)}</h2>\n<ul class=\"cols\">\n")
        for n in groups[c]:
            tag = " <span class=\"pill\">main</span>" if n["tag_level"] else ""
            h.append(f"<li><a href=\"{url_key(n['key'])}.html\">{escape(n['name'])}</a>{tag}</li>\n")
        h.append("</ul>\n")
    h.append(f"</main>\n{foot('../')}</body>\n</html>\n")
    (out / "genre" / "index.html").write_text("".join(h), encoding="utf-8")

    # ---- information pages ----
    for pid, (t, d, h1, body) in info_pages(doc, nodes, parents, kids).items():
        ld = {"@context": "https://schema.org", "@type": "AboutPage" if pid == "about" else "WebPage", "name": f"{t} | {SITE_NAME}",
              "description": d, "url": BASE + f"{pid}.html", "isPartOf": ref_site, "inLanguage": "en"}
        (out / f"{pid}.html").write_text(page(f"{t} | {SITE_NAME}", d, BASE + f"{pid}.html", pid, "", h1, body, "site.css", ld=ld), encoding="utf-8")

    # ---- 404 (any depth: absolute paths) ----
    nf = page(f"Page not found | {SITE_NAME}", "This page does not exist. Use the tree viewer or the A to Z list to find a music genre on Genre Branch.", BASE + "404.html", "", "/", "Page not found",
              f"<p>This page does not exist. Try the <a href=\"/\">tree viewer</a> or the <a href=\"/genre/\">A to Z list of genres</a>.</p>\n",
              "/site.css", noindex=True)
    (out / "404.html").write_text(nf, encoding="utf-8")
    # ---- sitemap: lastmod only where the data version has a date and the page comes from the data ----
    from_data = {BASE + "genre/"} | {page_url(n["key"]) for n in ordered}
    urls = [BASE, BASE + "genre/"] + [BASE + p + ".html" for p in INFO_IDS] + [page_url(n["key"]) for n in ordered]
    lm = lambda u: f"<lastmod>{dmod}</lastmod>" if dmod and u in from_data else ""
    (out / "sitemap.xml").write_text(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"
        + "".join(f"<url><loc>{escape(u)}</loc>{lm(u)}</url>\n" for u in urls) + "</urlset>\n", encoding="utf-8")

    # ---- no two pages may share a title or a description ----
    bad = []
    for i, label in ((0, "title"), (1, "description")):
        seen = {}
        for rec in PAGES:
            if rec[i] in seen:
                bad.append(f"duplicate {label}: {rec[2]} and {seen[rec[i]]}: {rec[i]}")
            seen[rec[i]] = rec[2]
    if len({u for u in urls}) != len(urls) or len({r[2] for r in PAGES}) != len(PAGES):
        bad.append("duplicate page address")
    if bad:
        sys.exit("error: " + "\n".join(bad[:20]) + (f"\n... {len(bad)} in all" if len(bad) > 20 else ""))

    files = [p for p in out.rglob("*") if p.is_file()]
    size = sum(p.stat().st_size for p in files)
    print(f"built {out}: {len(files)} files, {size / 1e6:.1f} MB, {len(nodes)} genre pages, {len(urls)} sitemap URLs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
