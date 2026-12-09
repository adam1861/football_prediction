# Data provenance

Source: OpenFootball football.json, English Premier League, seasons 2017–18 through 2023–24. Seven complete seasons, 2,660 matches. `manifest.json` pins source revision, file paths, immutable download URLs and SHA-256 digests. `LICENSE-CC0.txt` is the source repository's CC0 1.0 license at that revision.

Run `python -m experiment.download` from the repository root; the raw JSON files are cached under ignored `data/raw/`. Training uses only date, home and away team names, and full-time result. The checked-in experiment export contains derived pre-match features/probabilities and the CC0 fixture/results fields needed to assess them. No player-level personal data is used.
