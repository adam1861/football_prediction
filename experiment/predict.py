"""Refresh pre-match inference data without tuning or refitting on the holdout.

python -m experiment.predict --refresh     # advance source revision/as-of date
python -m experiment.predict               # replay the pinned inference manifest

Uses the same OpenFootball CC0 dataset as the experiment. A stale source produces
an explicitly dated snapshot and warning, never a claim of current/live form.
"""
import argparse
from datetime import date, datetime, timezone
import hashlib
import json
from urllib.request import urlopen

import numpy as np

from experiment.download import ROOT, download
from experiment.train import FEATURES, LABELS, features, load_matches

MANIFEST = ROOT / 'data/inference-manifest.json'
OUTPUT = ROOT / 'reports/matchups.json'
REPO = 'https://api.github.com/repos/openfootball/football.json'
MAX_AGE_DAYS = 7


def fetch(url):
    with urlopen(url, timeout=60) as response:
        return response.read()


def full_time(m):
    score = m.get('score')
    if score is None:
        return None
    # OpenFootball uses both {"ft": [h,a]} and the direct [h,a] shorthand.
    goals = score.get('ft') if isinstance(score, dict) else score
    if goals is None:
        return None
    if not isinstance(goals, list) or len(goals) != 2 or not all(type(g) is int and g >= 0 for g in goals):
        raise ValueError('Invalid full-time score in inference source')
    return goals


def parse_season(source, season, as_of):
    """Validate fixtures; only completed results on dates BEFORE as_of enter X."""
    rows, clubs, seen = [], set(), set()
    pending_past = 0
    for m in source['matches']:
        played = date.fromisoformat(m['date'])
        home, away = m['team1'], m['team2']
        if not all(isinstance(t, str) and t.strip() for t in (home, away)):
            raise ValueError('Invalid team name')
        if home == away or (home, away) in seen:
            raise ValueError('Duplicate/self fixture in inference source')
        start = int(season[:4])
        if not date(start, 7, 1) <= played < date(start + 1, 7, 1):
            raise ValueError(f'Fixture date outside season: {played}')
        seen.add((home, away))
        clubs.update((home, away))
        # Even if a future/today fixture erroneously has a score, exclude it.
        if played >= as_of:
            continue
        goals = full_time(m)
        if goals is None:
            pending_past += 1
            continue
        h, a = goals
        rows.append(dict(season=season, date=m['date'], home=home, away=away,
                         home_goals=h, away_goals=a, outcome='H' if h > a else 'A' if a > h else 'D'))
    if len(clubs) != 20 or len(seen) > 380:
        raise ValueError(f'Expected 20 clubs and at most 380 fixtures: {season}')
    return rows, sorted(clubs), pending_past


def refresh_manifest(as_of):
    commit = json.loads(fetch(REPO + '/commits/master'))
    revision = commit['sha']
    current_start = as_of.year if as_of.month >= 7 else as_of.year - 1
    items = []
    for year in range(2024, current_start + 1):
        season = f'{year}-{str(year + 1)[2:]}'
        url = f'https://raw.githubusercontent.com/openfootball/football.json/{revision}/{season}/en.1.json'
        content = fetch(url)
        # Validate before advancing the manifest, including schema drift.
        parse_season(json.loads(content), season, as_of)
        path = f'data/raw/inference/{revision}/{season}.json'
        cached = ROOT / path
        cached.parent.mkdir(parents=True, exist_ok=True)
        cached.write_bytes(content)
        items.append(dict(season=season, path=path, url=url, sha256=hashlib.sha256(content).hexdigest()))
    manifest = dict(dataset='OpenFootball football.json / English Premier League',
                    revision=revision, license='CC0-1.0',
                    license_url=f'https://github.com/openfootball/football.json/blob/{revision}/LICENSE.md',
                    as_of=as_of.isoformat(), max_age_days=MAX_AGE_DAYS, files=items)
    return manifest


def softmax(fitted, x):
    z = ((x - fitted['scaler_mean']) / fitted['scaler_scale']) @ np.array(fitted['coefficients']).T + fitted['intercept']
    z -= z.max(axis=1, keepdims=True)
    p = np.exp(z)
    return p / p.sum(axis=1, keepdims=True)


def generate(manifest):
    download()
    as_of = date.fromisoformat(manifest['as_of'])
    rows = load_matches()
    current_teams = None
    pending_by_season = {}
    for i, item in enumerate(manifest['files']):
        path = ROOT / item['path']
        content = path.read_bytes() if path.exists() else fetch(item['url'])
        if hashlib.sha256(content).hexdigest() != item['sha256']:
            raise ValueError(f"Inference checksum mismatch: {item['season']}")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        parsed, current_teams, pending = parse_season(json.loads(content), item['season'], as_of)
        if i < len(manifest['files']) - 1 and len(parsed) != 380:
            raise ValueError(f"Incomplete intervening season: {item['season']}")
        pending_by_season[item['season']] = pending
        rows.extend(parsed)
        print(f"Verified inference {item['season']}: {len(parsed)} completed, {pending} past fixtures without results")
    if not current_teams:
        raise ValueError('No current-season clubs available')
    rows.sort(key=lambda m: (m['date'], m['home'], m['away']))
    if rows[-1]['date'] >= manifest['as_of']:
        raise ValueError('Inference cutoff must be after all included results')
    _, state = features(rows, return_state=True)
    # Clubs without top-flight history receive the exact same neutral priors
    # used by training. Eligible club identities may come from fixture lists,
    # but future scores, standings or form never enter the state.
    for team in current_teams:
        state.setdefault(team, dict(elo=1500.0, points=1.0, goal_difference=0.0, last_match=None))
    pairs = [(h, a) for h in current_teams for a in current_teams if h != a]
    x = np.array([[state[h]['elo'] - state[a]['elo'], state[h]['points'] - state[a]['points'],
                   state[h]['goal_difference'] - state[a]['goal_difference']] for h, a in pairs])
    report = json.loads((ROOT / 'reports/experiment.json').read_text())
    expected = hashlib.sha256()
    for path in ['experiment/train.py', 'experiment/download.py', 'requirements.txt', 'data/manifest.json']:
        expected.update((ROOT / path).read_bytes())
    if expected.hexdigest() != report['experiment_fingerprint']:
        raise ValueError('Experiment export is stale; run python -m experiment.train first')
    p = softmax(report['fitted_model'], x)
    assert np.isfinite(p).all() and np.all(p > 0) and np.allclose(p.sum(axis=1), 1)
    age = (as_of - date.fromisoformat(rows[-1]['date'])).days
    warnings = []
    if age > MAX_AGE_DAYS:
        warnings.append(f'Source results are {age} days behind the snapshot date. These are dated scenario estimates, not current forecasts.')
    if any(pending_by_season.values()):
        warnings.append('Some past-dated fixtures have no published result; their scores were excluded. Team histories may be incomplete.')
    fingerprint = hashlib.sha256()
    fingerprint.update(json.dumps(manifest, sort_keys=True).encode())
    for path in ['experiment/predict.py', 'experiment/train.py', 'reports/experiment.json']:
        fingerprint.update((ROOT / path).read_bytes())
    return dict(model_version=report['model_version'], experiment_fingerprint=report['experiment_fingerprint'],
                pipeline_fingerprint=fingerprint.hexdigest(), data_through=rows[-1]['date'],
                snapshot_date=manifest['as_of'], max_age_days=MAX_AGE_DAYS, source_age_days=age,
                stale=age > MAX_AGE_DAYS, warnings=warnings, pending_results=pending_by_season,
                model_fit_through=report['splits']['validation']['end'], source_revision=manifest['revision'],
                season=manifest['files'][-1]['season'], history_matches=len(rows),
                teams={t: state[t] for t in current_teams},
                predictions=[dict(home=h, away=a, probabilities=dict(zip(LABELS, pi.tolist())),
                                  features=dict(zip(FEATURES, xi.tolist())))
                             for (h, a), xi, pi in zip(pairs, x, p)])


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true', help='Resolve newest source revision and advance snapshot date')
    parser.add_argument('--as-of', type=date.fromisoformat, help='UTC date cutoff for --refresh; results must be strictly earlier')
    args = parser.parse_args()
    if args.as_of and not args.refresh:
        parser.error('--as-of requires --refresh; replay uses the recorded manifest date')
    if args.refresh:
        as_of = args.as_of or datetime.now(timezone.utc).date()
        manifest = refresh_manifest(as_of)
    else:
        if not MANIFEST.exists():
            parser.error('Run with --refresh once to pin an inference source manifest')
        manifest = json.loads(MANIFEST.read_text())
    # Stage outputs only after all downloads, validation and inference succeed.
    # Failures preserve the last usable export and pinned manifest.
    result = generate(manifest)
    if args.refresh:
        MANIFEST.write_text(json.dumps(manifest, indent=2) + '\n')
    OUTPUT.write_text(json.dumps(result, indent=2, allow_nan=False) + '\n')
    print(json.dumps({k: result[k] for k in ['snapshot_date', 'data_through', 'season', 'history_matches', 'stale', 'warnings']}, indent=2))


if __name__ == '__main__':
    run()
