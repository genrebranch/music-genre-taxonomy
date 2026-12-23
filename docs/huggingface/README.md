---
license: cc-by-4.0
pretty_name: Music Genre Taxonomy (Genre Branch)
language:
  - en
tags:
  - music
  - genres
  - taxonomy
  - knowledge-graph
  - musicbrainz
  - wikidata
  - discogs
size_categories:
  - 1K<n<10K
configs:
  - config_name: nodes
    data_files: nodes.csv
    default: true
  - config_name: links
    data_files: links.csv
  - config_name: aliases
    data_files: aliases.csv
  - config_name: proposals
    data_files: proposals.csv
---

# Music Genre Taxonomy (Genre Branch)

An open music genre taxonomy: <!--count:nodes-->2,472<!--/count--> genres and subgenres with <!--count:links-->4,798<!--/count--> parent links and <!--count:aliases-->3,038<!--/count--> name spellings. The hierarchy is a directed acyclic graph, so a genre can have more than one parent. Every parent link names its source, its basis, its evidence and a confidence value.

This page is a copy. The home of the data is the [GitHub repository](https://github.com/genrebranch/music-genre-taxonomy). The [viewer](https://genrebranch.com/) shows the tree.

## Files

- `nodes.csv`: one row per genre, with MusicBrainz and Wikidata ids, the Discogs name and a parents column.
- `links.csv`: one row per parent link, with source, basis, evidence and confidence (high, medium, low).
- `aliases.csv`: one row per name spelling, with its normal form for tag matching.
- `proposals.csv`: possible parents for review. They are not links.
- `taxonomy.json`: the full data set in one file. `taxonomy.schema.json` is its JSON Schema.

The [data guide](https://github.com/genrebranch/music-genre-taxonomy/blob/main/docs/data-guide.md) describes each field.

## Sources and limits

- **Sources:** MusicBrainz, Discogs and Wikidata, plus a small number of links added by hand. The [sources document](https://github.com/genrebranch/music-genre-taxonomy/blob/main/docs/sources.md) gives each source, its licence and the method.
- **Limits:** genre classification is opinion. Discogs links come from statistics, not from an editor. The data is supplied as is. Read the [disclaimer](https://github.com/genrebranch/music-genre-taxonomy/blob/main/DISCLAIMER.md).
- **No tie:** the project is not affiliated with Discogs, MetaBrainz, MusicBrainz or the Wikimedia Foundation.

## Licence and credit

Data, schema and documents are CC BY 4.0. Credit "music-genre-taxonomy contributors" and link to the GitHub repository. To cite the data, use [CITATION.cff](https://github.com/genrebranch/music-genre-taxonomy/blob/main/CITATION.cff).

## Corrections

Did you find an error or a better source? Send a [research note](https://github.com/genrebranch/music-genre-taxonomy/issues/new?template=research-note.yml). This is [a request, not a condition](https://github.com/genrebranch/music-genre-taxonomy/blob/main/CONTRIBUTING.md#a-request-not-a-condition) of the licence.
