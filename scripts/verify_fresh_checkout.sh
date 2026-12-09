#!/usr/bin/env bash
# Verify committed code in an isolated clone, with no raw data or environment cache.
set -euo pipefail
repo_root=$(git rev-parse --show-toplevel)
review_branch=$(git branch --show-current)
fresh_dir=$(mktemp -d -t football-reproduce-XXXXXX)
printf 'Isolated verification directory: %s\n' "$fresh_dir"
git clone --no-local --quiet --single-branch --branch "$review_branch" "$repo_root" "$fresh_dir/repo"
cd "$fresh_dir/repo"
printf 'Verifying commit: '
git rev-parse HEAD
test ! -d data/raw
test ! -d node_modules
test ! -d .venv
cp reports/experiment.json "$fresh_dir/expected.json"
cp reports/matchups.json "$fresh_dir/expected-matchups.json"
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m experiment.download
.venv/bin/python -m experiment.train
cmp "$fresh_dir/expected.json" reports/experiment.json
.venv/bin/python -m experiment.predict
cmp "$fresh_dir/expected-matchups.json" reports/matchups.json
.venv/bin/python -m unittest discover -s tests -v
npm ci
NEXT_TELEMETRY_DISABLED=1 npm run build
npm run typecheck
git diff --exit-code
printf 'PASS: clean clone, download, byte-identical experiment and serving exports, tests, production build, types, clean diff.\n'
printf 'Verification checkout retained at %s\n' "$fresh_dir/repo"
