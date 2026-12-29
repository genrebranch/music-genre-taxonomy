# Changelog

All notable changes to the data, schema, documents and tools. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The data version follows semantic versioning as the [data guide](docs/data-guide.md#versions-and-pinning) describes.

## [Unreleased]

### Added

- **Other sources checked:** `docs/sources.md` has a new table of 25 genre sources that a script checked on 2026-12-29 but that the data does not use. It names two candidate sources with open licences: the FMA data set (CC BY 4.0) and the Library of Congress genre terms (public domain).

## [1.6.0] - 2026-12-29

### Added

- **More data from Wikipedia leads:** 21 parent links and 35 aliases. Examples: Big Room House under Electro House, Drill under Gangsta Rap, Crunk and Trap under Southern Hip Hop, and "Baile funk" for Funk Carioca. Each link cites the article revision whose text states the relation. Leads where only the infobox names the genre, or where the tree already implies the link, are left out.
- **Counts:** <!--count:nodes-->2,472<!--/count--> genres, <!--count:links-->4,822<!--/count--> links, <!--count:aliases-->3,086<!--/count--> aliases.

## [1.5.0] - 2026-12-28

### Added

- **Data from Wikipedia leads:** three parent links (Regional Mexicano under Latin, Dark Cabaret under Darkwave, Benna under Calypso) and 13 aliases, such as "8-bit music" for Chiptune. A script lists leads from the English Wikipedia infoboxes; a person checks each one. Each reason cites the article revision, and the source where one exists. No Wikipedia text is taken.
- **Counts:** 2,472 genres, 4,801 links, 3,051 aliases.
- **Wikipedia title (schema 1.2.0):** `external.wikipedia_title` in `taxonomy.json` and a last column `wikipedia_title` in `nodes.csv`. It is the title of the English Wikipedia article on the genre's Wikidata item, from the Wikidata sitelinks (CC0). The field is left out when there is no English article.

- **FAQ page:** `faq.html` answers 17 common questions: sources, main genres, more than one parent, confidence, reports, reuse and credit, files and versions, matching tags, changes over time, API, affiliation, tracking and LLM tools. Each answer links to the page or file that holds the detail. The page has `FAQPage` JSON-LD from the same list. It is in the menu, both footers and `sitemap.xml`.
- **Accessibility options:** the Options panel has two high contrast themes, one colour-safe theme (blue and orange), a font menu (Atkinson Hyperlegible, self-hosted in `site/vendor/`), Wide spacing, a Motion menu (Match my device, Reduced, Full), Focus mode, Calm mode and a Reset options button. Each choice is stored, and the information and genre pages apply the theme, font, spacing, motion and calm choices. In the point cloud a main genre is also a larger dot. The Accessibility and Privacy pages list the options. Tests compute the contrast ratios.
- **Meta data:** every page has its own title and description, `og:locale`, `og:image:alt`, a Twitter image alt and links to the JSON data file and `llms.txt`. Genre descriptions come from the data (parents, subgenres, aliases, link sources). The build fails on a duplicate title or description.
- **Structured data:** the viewer has `Dataset` (version, date, licence, creator, downloads for JSON and CSV) and `WebSite`, both written from the data at build time. Genre pages add `sameAs` for Discogs and a `DefinedTermSet`. The A to Z page has `CollectionPage`. Information pages have `WebPage` or `AboutPage`.
- **Sitemap:** `<lastmod>` on genre pages and the A to Z page, from the date of the data version in this file.
- **LLM route:** the site serves `llms.txt` and `llms-full.txt` at its root. The About page lists the data files, the schema and both files.
- **Information pages:** the site has About, Method, Licence, Privacy and Accessibility pages. The build writes them from the data, so each count is current. They are in `sitemap.xml`.
- **Six themes:** Press, Acid, Cobalt, Grove, Orchid and Mono join the Theme menu of the viewer.
- **Tests:** the browser test checks the new pages, the shared menu, the ten themes and the stored theme on a genre page and an information page.
- **Disclaimer page:** the site has a Disclaimer page in the menu and in both footers. The build writes it from `DISCLAIMER.md`, so the text has one home. `DISCLAIMER.md` has new sections: how the project is made (tool use), not advice, other sites, availability, errors and rights.
- **Feedback request:** `CONTRIBUTING.md` has the section "A request, not a condition". It asks people and tools that use the data to report errors and sources. The README, the About page and `llms.txt` point to it. The licence does not change.
- **Research note form:** a new issue form for research on one or more genres. It asks for sources, provenance, confidence and tool use. No automatic check runs on it.
- **Two more forms:** "Suggest a source" for a public source on a genre or a parent link, and "Idea or feedback" as the suggestion box. No automatic check runs on them.
- **Contribute block:** the About page lists all six forms from one list in `tools/build_site.py`. The viewer footer has a "Contribute" link to it.
- **Suggest form:** two optional fields, "How you found it" and "Confidence". The automatic check does not read them.
- **Star link:** the viewer footer, the page footer, the About page and the README have a plain link to the GitHub star page. The site loads nothing from GitHub.
- **Publishing:** `docs/publishing.md` gives the maintainer steps for a copy on Hugging Face and on Zenodo, with a dataset card in `docs/huggingface/` and `.zenodo.json`. No copy is live yet.

### Changed

- **Navigation of the generated pages:** each page, except the 404 page, has a breadcrumb row. Information pages end with Previous and Next buttons in menu order. Genre pages end with buttons for the genres before and after in A to Z order, and a link to the letter. The menu has nine items and fits one row at 1280 px and a 3 by 3 grid on a phone. The page footer has the four link groups of the viewer footer, built from one list. The viewer footer has a new FAQ link. The build stops if the two footers differ. The breadcrumb and the menu use the type and the hover box of the viewer footer. `BreadcrumbList` is on the information pages and the A to Z page.
- **View options in the top bar:** on a screen wider than 640 px, five view options move from the Options panel to icon buttons between the view switch and Options. They are Order, Text size (smaller and larger), Focus mode, Follow the selected genre and Calm mode. On a phone they stay in the panel. The panel and the bar show the same state.
- **Order menu:** a new choice, "Smallest first", sorts each level by size, smallest first. The default is still Standard.
- **Text size:** four sizes now: Small, Medium, Large and Extra large. Medium is the old Normal and stays the default. Reset options also sets Follow back to on.
- **Accessibility page:** the options list names the top bar buttons and the four text sizes. The text size test is in the list of tests.
- **README and `llms.txt`:** both link to the FAQ page. The README names the forms for a source and an idea.
- **Footer:** the count line moves from the top bar to the first line of the footer. It shows at every width. The footer links sit in four groups (Explore, Project, Legal, GitHub) inside one navigation block, with a label and a thin divider for each group. On a phone the footer is one row that scrolls sideways: the links first, then the counts and the note.
- **Link style:** the footer links and the steps of the path row use the type of the site name. They have no underline. Hover and keyboard focus show a soft box.
- **Detail card:** the card is shorter. It shows the name, the key and the "Main genre" mark. The rows are in a "More info" drop-down that is closed at the start. The viewer remembers the choice. Reset options clears it.
- **Card layout:** the links form a grid of equal buttons. "Open the page for this genre" is the main button. "Suggest a change" is a quieter link beside it. On a phone the drop-down and all buttons are 44 px high.
- **Point cloud names:** the name of each top genre runs along the top of its circle and fits on it. A name shows only when it is large enough to read. The circle lines are as thin as the tree lines. The Fit view centres on the circles.
- **Escape at the top level:** when Escape closes the last open level, the view zooms to show all genres.
- **Label:** the viewer and the pages say "Main genre" where they said "Tag level". A main genre is a good value for a file's genre tag. The data field `tag_level` keeps its name.
- **Shared look:** all generated pages (genre pages, A to Z, 404 and the new pages) share one header with the Genre Branch mark, a menu, a skip link and one footer. They apply the theme and text size that the visitor chose in the viewer. The theme colours have one home, `site/index.html`; the build copies them into `site.css`.
- **Name:** generated pages and `og:site_name` say "Genre Branch". The viewer footer links to the new pages.

- **Search journey:** a search result no longer jumps to the genre. The view zooms out, the focus goes up to the shared parent and down to the found genre, and each level takes 1.2 seconds. Then the view zooms in and opens three levels below the genre. When the shared parent is more than two levels up, the view shows the top of the tree and the journey goes down from there. A new selection stops the journey. Reduced-motion users and the point cloud get one direct move.
- **Escape key:** in the tree, each press closes the deepest open level. A selection below that level moves up. With no open level, Escape clears the selection.
- **Shift+Escape:** closes each open genre that does not lead to the selected genre.
- **Arrow Left:** the key goes to the parent and no longer closes a level.
- **Empty area:** a click on an empty part of the tree or the cloud clears the selection.
- **Click split:** in the tree, a click on the plus or minus mark opens or closes the branch and does not select. A click on the name selects the genre and does not open or close the branch. Enter and Space select only. The mark has a larger click and touch area. The tip, the key and the viewer guide say this.
- **Images:** `site/og.png` and `docs/viewer.png` show the new mark. `tools/shots.mjs` hides the first-use tip in both.
- **Genre descriptions:** a genre that was added by hand says "Added by hand." and "Parent links from hand edits".
- **Point cloud names:** a long name uses a shorter arc, so it stays clear of the next circle.
- **Selected genre position:** on a wide screen the selected genre sits at one third of the width from the left, so the detail card does not cover its sub-genres.
- **Path colour:** the lines from the top of the tree to the selected genre use the highlight colour.
- **Logo:** the header shows the new Genre Branch mark, an open branch with one coloured node. The site has icon files for browser tabs and home screens.

### Fixed

- **Wikipedia link:** genre pages and the viewer card now link straight to the English article, and only when one exists. Before, every genre with a Wikidata id showed the link, and for a genre with no English article it opened an error page.
- **Phone, field zoom:** the search box and the Options menus use 16 px text on a touch screen. iOS Safari no longer zooms the page when a field gets the focus.
- **Phone, detail card:** a genre name in a parent link no longer breaks in the middle of a word.
- **Short window:** on a phone on its side, the open key scrolls inside the canvas and its button stays in view. The tools show icons only and the footer is one line.
- **Footer:** the footer links are 29 px high on a touch screen.
- **Genre pages:** a parent or a sub-genre showed once for each source. Each genre now shows once, and every source for the link is a line under it.
- **Viewer:** the branch "No parent and no child" held 5 genres that have sub-genres in the data. The tree draws those sub-genres under another parent. These genres are now top-level entries, and the detail card has a row "Also parent of" for sub-genres that the tree draws elsewhere.

## [1.4.0] - 2026-12-23

- **16 new genres in the Trance branch.** Each one has one parent link, and each link cites the page that was read.
  - Under Goa Trance: Classic Goa, Neo-Goa, Nitzhogoa and Proto-Goa.
  - Under Full-on: Morning Full-On.
  - Under Progressive Psytrance: Bush Prog, Classic Progressive Psy, Dark Progressive, Forest Progressive, Futureprog, Minimal Progressive Psy, Offbeat Progressive and Serbian Progressive.
  - Under Psy-Trance: Experimental Psytrance, Natural Trance and UK Psychedelic.
- **Eight aliases:** "Darkpsy" for Dark Psytrance; "Forest Psy" for Forest Psytrance; "Psyprog", "Prog Psy" and "Psygressive" for Progressive Psytrance; "Psytech", "Psytechno" and "Psytek" for Psychedelic Techno.
- **Source:** the genre pages of Psytrance Connection (`psytranceconnection.com`). The data holds each genre name, its parent and the page address. It holds no text from the pages. One source states each of these links.
- **Counts:** 2,472 genres, 4,798 links, 3,038 aliases.
- **Method:** a script fetched each cited page and read its "Part of" line. Tree `b33228d9338d`.

## [1.3.0] - 2026-12-22

### Added

- **25 parent links for isolated genres.** Each link cites the page that was read.
  - Under Folk: Bocet, Cante Alentejano, Cantu A Tenore, Dohori, Doina, Duma, Gaana, Klapa, Lavani, Maracatu, Powada, Quan Họ, Shima-uta, Urtiin Duu and Xẩm.
  - Under Andean Music: Harawi, Morenada and Sikuri.
  - Others: Pungmul under Korean Folk, Rizitika under Cretan, Ondō under Min'yō, Colindă under Christmas Music, Chalga under Folk Pop, Xaxado under Forró, and Sacred Harp under the new genre Shape-note Singing.
- **New genre Psychedelic Techno** (`psychedelic-techno`), under Techno and Psy-Trance. Aliases "Psy-Techno" and "Psy-Tech".
- **New genre Psydub** (`psydub`), under Dub and Psybient.
- **New genre Shape-note Singing** (`shape-note-singing`). It holds Sacred Harp and has no parent yet.
- **Two aliases for Night Full-on:** "Twilight" and "South African Full-on".
- **Suggest route:** each genre page and the viewer link to a prefilled issue form, "Suggest a link". A GitHub Action checks the issue and opens a pull request that edits `contrib/hand-links.yaml`. A maintainer decides. The data version does not change.

### Changed

- **Counts:** 2,456 genres, 4,782 links, 3,014 aliases. Isolated genres go down to 257.
- **Method:** the candidates came from an AI review. A script fetched each cited page and searched it for the quoted words, and a person-readable record holds each decision. An AI answer is never the evidence.
- **Viewer layout:** the site name is Genre Branch. The top bar is one row: search, Tree and Cloud buttons, and an Options panel (theme, text size, Follow, Zoom). The tools are on the canvas. On a phone the bar is about 60 px high.
- **Tree text:** names are larger. Each column is as wide as its longest name, so no line crosses a name. A plus or minus sign marks a genre with sub-genres. The selected genre, its path and the genres below it stand out.
- **Key and help:** one panel explains each mark and how to move. A tip shows on the first visit.
- **Keyboard:** the tree is one tab stop. Arrow keys move between genres.
- **Order:** an Options menu sets the order of the genres in each level: Standard, A to Z, Z to A, Largest first or Tag level first.
- **Motion:** a genre opens in two steps. The genres on the page move to make the space, then the sub-genres fade in. A close runs the other way. The move to a selected genre uses the same clock. Reduced-motion users get no animation.
- **Lines:** an open genre has a thin stem to a small dot at the end of its column. One vertical line starts at that dot, and each sub-genre has its own short branch, so no two lines overlap. All lines are thinner.
- **New home:** the viewer is at [genrebranch.com](https://genrebranch.com/) and the repository is at `github.com/genrebranch/music-genre-taxonomy`. GitHub redirects the old repository address. The schema `$id` and the `$schema` value in the data keep the old address until the next data version.

## [1.2.0] - 2026-11-16

### Added

- **New genre Korean Folk** (`korean-folk`, Korean folk music or minsogak, Wikidata Q107000797), under Folk. Aliases "Korean Folk Music" and "Minsogak".
- **Four links under it:** Pansori, Sanjo, Sinawi and Muak. Wikidata gives each as a subclass of Korean folk music.
- **New genres Sampler-based Music and Tracker Music** (Wikidata Q2271846 and Q106423092). The chain is Demostyle, Tracker Music, Sampler-based Music, Bit Music, with one Wikidata "subclass of" statement per link.
- **Two folk links:** Kan Ha Diskan (Wikidata: Breton folk music) and Puirt À Beul (Wikipedia: traditional song of Scotland) go under Folk.

### Changed

- **Counts:** 2,453 genres, 4,753 links, 3,007 aliases. Isolated genres go down to 282.

`schema_version` 1.1.0, `version` 1.2.0, `tree_version` `d344f2c9e382`.

## [1.1.1] - 2026-11-16

### Added

- **Hand links:** 11 parent links for 10 isolated genres, with source `hand`. Each one names the Wikipedia or Wikidata page that states it. Candidates came from an AI review of the isolated genres, and each was checked against the cited page. Isolated genres go down from 300 to 289.

### Changed

- **Counts:** 4,743 links; confidence `high` on 3,498.
- **Hand links in the files:** licence CC BY 4.0 and basis `sourced`, the same as the other rows this repo makes. No schema change.

`schema_version` 1.1.0, `version` 1.1.1, `tree_version` `c9b1909cbab4`.

## [1.1.0] - 2026-11-16

More genres have a parent. Isolated genres go down from 481 to 300, and roots go down from 557 to 348.

### Added

- **MusicBrainz links:** 1,603 "subgenre of" links from the MusicBrainz core data dump (CC0).
- **Wikidata ids from MusicBrainz:** a genre whose Wikidata item has no MusicBrainz genre id now takes its Wikidata id from the MusicBrainz side. Wikidata ids go up from 1,655 to 2,216.
- **Two-step Wikidata links:** when the direct Wikidata parent is not a genre in this data set, the build takes the nearest genre two "subclass of" steps up (152 links, basis `derived`).
- **Field `confidence`** on each link: `high` (3,487), `medium` (152) or `low` (1,093). The data guide gives the rule. `links.csv` has it as the last column.
- **Review list:** `data/proposals.csv` holds 212 possible parents three or four Wikidata steps up. They are not links.

### Changed

- **Schema 1.1.0:** `confidence` is a required link field.
- **Counts:** 4,732 links, 3,002 aliases, 136 tag-level genres.

`schema_version` 1.1.0, `version` 1.1.0, `tree_version` `a94079cc6db8`.

## [1.0.0] - 2026-11-15

First public release.

### Added

- **Data:** 2,450 genres, 2,938 parent links and 2,993 aliases in `data/taxonomy.json`, with CSV copies of each table.
- **Tag level:** 135 genres marked as tag-level.
- **Sources:** names from MusicBrainz and Discogs, links from Wikidata and Discogs. Every link has a source, licence, basis and evidence.
- **Ids:** MusicBrainz id on 2,221 genres, Wikidata id on 1,655, Discogs name on 766.
- **Schema:** JSON Schema 1.0.0 in `schema/taxonomy.schema.json`.
- **Viewer:** a web viewer, one static page per genre and website metadata for search engines.
- **Tools:** `tools/build.py`, `tools/check.py`, `tools/build_site.py` and `tools/llms_full.py`.
- **Documents:** README, data guide, sources, viewer guide, disclaimer, contributing guide, `llms.txt`, `llms-full.txt` and `CITATION.cff`.

`schema_version` 1.0.0, `version` 1.0.0, `tree_version` `47461e523d86`.

[1.6.0]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.6.0
[1.5.0]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.5.0
[1.4.0]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.4.0
[1.3.0]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.3.0
[1.2.0]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.2.0
[1.1.1]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.1.1
[1.1.0]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.1.0
[1.0.0]: https://github.com/genrebranch/music-genre-taxonomy/releases/tag/v1.0.0
