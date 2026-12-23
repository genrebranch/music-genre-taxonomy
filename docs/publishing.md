# Publish copies of the data

This page is for maintainers. It says how to put a copy of a data release on Hugging Face and on Zenodo. The home of the data stays in this repository.

Neither copy exists yet. This page does not say that a copy is live.

## Hugging Face

The card is [huggingface/README.md](huggingface/README.md). Its counts come from the data.

1. Make a dataset repository on Hugging Face. Use an organisation account, not a personal one.
2. Copy `docs/huggingface/README.md` to the root of the dataset repository as `README.md`.
3. Copy `data/nodes.csv`, `data/links.csv`, `data/aliases.csv`, `data/proposals.csv`, `data/taxonomy.json` and `schema/taxonomy.schema.json` to the same root.
4. Open the dataset page. Make sure that the viewer shows the four CSV tables.
5. Do steps 2 to 4 again after each data release.

## Zenodo

Zenodo gives each release a DOI, which is a permanent address that a paper can cite. The file [.zenodo.json](../.zenodo.json) holds the record text.

1. Sign in to Zenodo with the GitHub account that owns the organisation.
2. In the Zenodo GitHub settings, switch on this repository.
3. Publish the next GitHub release. Zenodo makes a record for a release only after the switch is on.
4. Make sure that the Zenodo record shows the title, the CC BY 4.0 licence and the files.
5. Add the DOI to `CITATION.cff` and to the README.

Zenodo stores a copy of the whole repository. The record names one licence, CC BY 4.0, for the data. The code in the copy stays MIT.
