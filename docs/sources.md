# Sources

This page says where each row comes from, how the tree is built, what a person made by hand and where the data is weak. The numbers come from [`data/taxonomy.json`](../data/taxonomy.json).

## Source table

| Source | Taken | Licence | Official licence page | Retrieved |
| --- | --- | --- | --- | --- |
| MusicBrainz genres | Genre names (<!--count:nodes_musicbrainz-->1,684<!--/count--> nodes), MusicBrainz ids, name aliases | CC0 | [Data license](https://musicbrainz.org/doc/About/Data_License) | 2026-11-15 |
| MusicBrainz core data dump | "Subgenre of" links (<!--count:links_musicbrainz-->1,603<!--/count-->), genre to Wikidata links | CC0 | [Data license](https://musicbrainz.org/doc/About/Data_License) | 2026-11-16 (dump 20261114-002230) |
| Discogs data dumps | Genre and style names (<!--count:nodes_discogs-->766<!--/count--> nodes), co-occurrence links (<!--count:links_discogs-->1,093<!--/count-->), name aliases | CC0 | [Discogs data dumps](https://data.discogs.com/) | 2026-11-15 (dump stamp 20261101) |
| Wikidata | "Subclass of" links (<!--count:links_wikidata-->2,036<!--/count-->), Wikidata ids | CC0 | [Wikidata:Licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) | 2026-11-15; ancestor chains 2026-11-16 |
| Wikidata sitelinks | English Wikipedia article titles (<!--count:with_wikipedia_title-->1,509<!--/count--> nodes) | CC0 | [Wikidata:Licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) | 2026-12-27 |
| English Wikipedia | Leads only: a script lists infobox subgenres and other names; a person checks each one and enters it as a hand link or alias that cites the article revision. No Wikipedia text is taken | CC BY-SA 4.0 (text not used) | [Wikipedia:Copyrights](https://en.wikipedia.org/wiki/Wikipedia:Copyrights) | 2026-12-27 |
| This repo | Compilation, schema, hand aliases, hand nodes and hand links, documents | CC BY 4.0 | [LICENSE-docs](../LICENSE-docs) | 2026-11-15 |

What each licence page says (read on 2026-11-15):

- **MusicBrainz:** "The core data of the database is licensed under the CC0." The MusicBrainz database page lists genres as core data. Tags and genre votes on entities are supplementary data under a non-commercial licence. This repo takes the genre list and the genre-to-genre and genre-to-Wikidata relationships only, not the votes.
- **Discogs:** "This data is made available under the CC0 No Rights Reserved license."
- **Wikidata:** "All structured data (i.e. the main, Property, Lexeme, and EntitySchema namespaces) is released into the public domain." Wikidata describes this as CC0.

## Other sources checked

These sources were checked on 2026-12-29 and are not used. A script read each page, its terms page and its `robots.txt`. The table states only what the script found. A source moves into the source table only after its own design and a new data version.

| Source | What it holds | What the check found | Possible use |
| --- | --- | --- | --- |
| [Free Music Archive (FMA) data set](https://github.com/mdeff/fma) | 163 genres, with name and parent | Metadata is CC BY 4.0, as the README states | Candidate source: same licence as this data |
| [LC Genre/Form Terms](https://id.loc.gov/download/) | Library of Congress genre and form terms, with bulk downloads | The about page calls the linked data a public domain data set. The genre page refused the script (HTTP 403) | Candidate source, mainly for art, folk and classical music |
| [AudioSet ontology](https://research.google.com/audioset/ontology/music_genre_1.html) | A genre tree for sound labels | The ontology is CC BY-SA 4.0 (download page and GitHub README) | Leads only: share-alike, as for Wikipedia |
| [Variations3 form, genre and style list](https://dlib.indiana.edu/projects/variations3/metadata/guide/controlVocabs/fgsAlpha.html) | A library list of forms, genres and styles, alphabetical and in a hierarchy | No licence statement found. The page names Library of Congress Subject Headings, Grove Music Online, Allmusic Guide and Amazon as its references | Leads only, until the licence is known |
| Fandom wikis ([Aesthetics](https://aesthetics.fandom.com/wiki/Category:Music_Genres), [Culture](https://culture.fandom.com/wiki/List_of_music_genres_and_styles)) | Genre lists | The pages, the licence page and `robots.txt` refused the script (HTTP 403). Licence not checked | Not checked |
| [Rate Your Music](https://rateyourmusic.com/genres/), [AllMusic](https://www.allmusic.com/genres), [Album of the Year](https://www.albumoftheyear.org/genre/list.php) | Genre databases with hierarchies | Each page refused the script (HTTP 403). `robots.txt` of Rate Your Music forbids automated access without permission; the files of the other two hold `Disallow: /` lines | None |
| [Musicmap](https://musicmap.info/) | A genealogy of popular music genres | "All rights reserved." The notice forbids reproduction or reuse without the written consent of the creator | None |
| [Every Noise at Once](https://everynoise.com/) | A map of genre names | No licence statement found | None |
| [Music Genres List](https://www.musicgenreslist.com/) (site and PDF) | A long list of genres and subgenres | "All rights reserved." | None |
| [Muuts](https://muuts.net/genres/) | Genres by main genre | The terms forbid copying text beyond quotation | None |
| [List Challenges](https://www.listchallenges.com/music-genres-and-sub-genres) | A user list | The terms forbid copying or publishing any part of the site | None |
| [mukken](https://www.mukken.com/genres) | Genres A to Z | "All rights reserved." The terms forbid reuse of content | None |
| [Chosic](https://www.chosic.com/list-of-music-genres/), [Muros de absenta](https://murosdeabsenta.com/en/music-genres/), [Enchanted Learning](https://www.enchantedlearning.com/wordlist/music-genres.shtml), [qntm](https://qntm.org/genres), [bliss](https://www.blisshq.com/music-library-management-blog/2011/01/25/fundamental-music-genre-list/) | Genre lists by one author or site | A copyright notice, or no licence statement | None |
| [Epidemic Sound](https://www.epidemicsound.com/music/genres/), [Tracklib](https://www.tracklib.com/songs/genres), [Viberate](https://www.viberate.com/music-genres/), [zig-zag](https://www.zig-zag.fm/genres), [Identity Music](https://support.identitymusic.com/en/articles/5553449-genre-sub-genre-list) | Genre lists of music services | No open licence found. The terms pages of some load by script only in part | None |

"None" means no data is taken. A page in this table can still help a person who checks a lead by hand.

## Attribution

CC0 asks for no credit. This repo gives credit anyway. If you reuse this data, use this line:

> Genre data from [music-genre-taxonomy](https://github.com/genrebranch/music-genre-taxonomy) by music-genre-taxonomy contributors, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Built from MusicBrainz, Discogs and Wikidata (CC0).

## How the tree is built

The pipeline that derives the tree is not in this repo. This repo holds the output and the tools that build the public files from it.

1. **Names.** MusicBrainz genres and Discogs genres and styles give the genre names. A genre in both lists is one node.
2. **Links.** The build takes links from three sources:
   - **Wikidata:** a link when the genre has a "subclass of" statement. When the direct parent is not a genre in this data set, the build walks up the "subclass of" statements. The nearest genre one step up gives a `sourced` link. The nearest genre two steps up gives a `derived` link. A genre three or four steps up goes to `data/proposals.csv` only.
   - **MusicBrainz:** a link for each "subgenre of" relationship in the core data dump.
   - **Discogs:** a link when a style and a genre occur together on nearly all releases in the dump. The evidence field holds the figure, for example `co-occurrence 1.00 of 26187 releases`.
3. **Ids.** The build matches names to MusicBrainz ids. A Wikidata id comes from the match between a MusicBrainz genre and a Wikidata item, read from the Wikidata side first and from the MusicBrainz side when Wikidata has none. A Discogs name comes from an exact or normal-form match.
4. **Aliases.** Every MusicBrainz and Discogs spelling becomes an alias with its normal form.
5. **Filter.** The build drops any row whose source is not marked as publishable in the input list.
6. **Output.** `python tools/build.py --source DIR` writes the JSON and CSV files. The same input gives the same bytes.

Then run `python tools/check.py` and `python tools/build_site.py`. The check tool tests the schema, the links between rows, the CSV row counts, the document counts and the privacy rules.

## What is made by hand

| Item | What |
| --- | --- |
| Hand aliases | <!--count:aliases_hand-->96<!--/count--> aliases, source code `hand`, for example `Goa` to `goa-trance` and `Drum n Bass` to `drum-and-bass`. |
| Hand links | <!--count:links_hand-->90<!--/count--> parent links, source code `hand`. Each reason names the public page that states the link: Wikipedia, Wikidata or a page on the genre. |
| An ignore list | A list of source entries that the pipeline skips. It lives in the private pipeline input. |
| The tag-level rule | A person decided which genres are tag-level. <!--count:tag_level-->136<!--/count--> nodes carry the mark. |

Everything else is computed from the three sources.

## Known limits

- **Names:** the names use simple title case. A name reads `Edm`, not `EDM`.
- **Conflicting parents:** some genres have parents from two sources where no parent is an ancestor of another. This repo keeps all of them. The `confidence` field helps you choose.
- **Isolated genres:** <!--count:isolated-->255<!--/count--> genres have no parent and no child.
- **Statistical links:** Discogs links come from co-occurrence on releases. They are not editorial decisions.
- **Wikidata errors:** Wikidata "subclass of" links contain errors. This repo passes them on. Two-step links have `confidence: medium`; some lead to a broad parent, such as Brass Band to Orchestral.
- **Review list:** <!--count:proposals-->212<!--/count--> possible parents in `data/proposals.csv` are not checked. Most lead to a very broad family, such as Latin or Folk, through a regional group.
- **Missing aliases:** some common tag spellings have no alias yet.
- **Single tag-level mark:** one rule decides tag-level. Your use case can need a different cut.
- **Opinion:** genre classification is a matter of opinion. See [DISCLAIMER.md](../DISCLAIMER.md).

## Report a wrong link

1. Open the genre in the [viewer](https://genrebranch.com/) and copy its key.
2. Open the [wrong-link form](https://github.com/genrebranch/music-genre-taxonomy/issues/new?template=wrong-link.yml).
3. Name the link, say what is wrong and give a public source.

If the link comes from Wikidata, fix it in Wikidata first. The next build then takes the fix. See [CONTRIBUTING.md](../CONTRIBUTING.md).
