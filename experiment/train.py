"""A deterministic, date-batched, pre-match three-outcome backtest.

Run: python -m experiment.train (downloads checksum-pinned data if absent).
No odds, current-match goals or end-of-season tables enter X.
"""
from collections import defaultdict, deque
from copy import deepcopy
from itertools import groupby
import hashlib
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, log_loss, precision_recall_fscore_support
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from experiment.download import ROOT, download

LABELS = ['H', 'D', 'A']
FEATURES = ['elo_difference', 'last5_points_difference', 'last5_goal_difference']
VERSION = 'elo-form-logit-v1'
C_GRID = [0.01, 0.1, 1.0, 10.0]


def load_matches():
    rows = []
    manifest = json.loads((ROOT / 'data/manifest.json').read_text())
    for item in manifest['files']:
        source = json.loads((ROOT / item['path']).read_text())
        seen = set()
        for m in source['matches']:
            date, home, away = m['date'], m['team1'], m['team2']
            goals = m.get('score', {}).get('ft')
            if not goals or len(goals) != 2 or not all(type(g) is int and g >= 0 for g in goals):
                raise ValueError(f'Missing/invalid full-time result: {m}')
            from datetime import date as date_type
            date_type.fromisoformat(date)
            key = (home, away)
            if home == away or key in seen:
                raise ValueError(f'Duplicate/invalid fixture: {key}')
            seen.add(key)
            h, a = goals
            rows.append(dict(season=item['season'], date=date, home=home, away=away,
                             home_goals=h, away_goals=a, outcome='H' if h > a else 'A' if a > h else 'D'))
        teams = {t for pair in seen for t in pair}
        assert len(seen) == 380 and len(teams) == 20, 'Expected a complete 20-team EPL season'
    return sorted(rows, key=lambda m: (m['date'], m['home'], m['away']))


def features(rows, return_state=False):
    """Use strictly earlier calendar dates; update only after a whole date batch.

    1500 for unseen teams; Elo K=20, home advantage=60, scale=400.
    Recent form: mean points and goal difference over at most five past games,
    in either venue. No history -> neutral 1 point / 0 goal difference.
    Ratings and histories carry over season boundaries, including relegation.
    """
    ratings = defaultdict(lambda: 1500.0)
    history = defaultdict(lambda: deque(maxlen=5))
    last_seen = {}
    result = []
    for date, batch_iter in groupby(rows, key=lambda m: m['date']):
        batch = list(batch_iter)
        pending = []
        for m in batch:
            home, away = m['home'], m['away']
            assert all(last_seen.get(t, '') < date for t in (home, away))
            def form(t, column, default):
                return float(np.mean([v[column] for v in history[t]])) if history[t] else default
            result.append([ratings[home] - ratings[away],
                           form(home, 0, 1.0) - form(away, 0, 1.0),
                           form(home, 1, 0.0) - form(away, 1, 0.0)])
            expected = 1 / (1 + 10 ** ((ratings[away] - ratings[home] - 60) / 400))
            actual = {'H': 1, 'D': 0.5, 'A': 0}[m['outcome']]
            pending.append((m, 20 * (actual - expected)))
        for m, delta in pending:
            home, away = m['home'], m['away']
            ratings[home] += delta
            ratings[away] -= delta
            gd = m['home_goals'] - m['away_goals']
            history[home].append((3 if gd > 0 else 1 if gd == 0 else 0, gd))
            history[away].append((3 if gd < 0 else 1 if gd == 0 else 0, -gd))
            last_seen[home] = last_seen[away] = date
    x = np.array(result, dtype=float)
    if return_state:
        state = {team: dict(elo=ratings[team],
                            points=float(np.mean([v[0] for v in history[team]])),
                            goal_difference=float(np.mean([v[1] for v in history[team]])),
                            last_match=last_seen[team]) for team in sorted(last_seen)}
        return x, state
    return x


def leakage_audit(rows, x):
    # Poison all outcomes/goals at and after each cutoff. Earlier AND cutoff
    # features must remain identical, covering own-label and future leakage.
    for cutoff in ('2022-08-05', '2023-08-11', '2024-01-01'):
        poisoned = deepcopy(rows)
        for m in poisoned:
            if m['date'] >= cutoff:
                m.update(home_goals=9, away_goals=0, outcome='H')
        mask = np.array([m['date'] <= cutoff for m in rows])
        np.testing.assert_array_equal(features(poisoned)[mask], x[mask])
    # Removing the future entirely must not alter any earlier feature.
    prefix = [m for m in rows if m['date'] < '2023-08-11']
    np.testing.assert_array_equal(features(prefix), x[:len(prefix)])
    assert np.isfinite(x).all()


def probabilities(model, x):
    # sklearn sorts classes alphabetically. Explicitly restore H/D/A order.
    p = model.predict_proba(x)
    return p[:, [list(model.classes_).index(label) for label in LABELS]]


def evaluate(y, p):
    predicted = np.array(LABELS)[p.argmax(axis=1)]
    precision, recall, f1, support = precision_recall_fscore_support(y, predicted, labels=LABELS, zero_division=0)
    # log_loss internally uses sorted labels; reorder probability columns.
    return dict(accuracy=float(accuracy_score(y, predicted)),
                log_loss=float(log_loss(y, p[:, [2, 1, 0]], labels=['A', 'D', 'H'])),
                confusion_matrix=confusion_matrix(y, predicted, labels=LABELS).tolist(),
                per_class={label: dict(precision=float(precision[i]), recall=float(recall[i]),
                                      f1=float(f1[i]), support=int(support[i]),
                                      mean_probability=float(p[:, i].mean()),
                                      observed_frequency=float(np.mean(y == label)))
                           for i, label in enumerate(LABELS)})


def pipeline(c):
    return make_pipeline(StandardScaler(), LogisticRegression(C=c, solver='lbfgs', max_iter=2000, tol=1e-10, random_state=0))


def split_info(rows):
    return dict(start=rows[0]['date'], end=rows[-1]['date'], matches=len(rows),
                seasons=sorted({m['season'] for m in rows}))


def run():
    download()
    rows = load_matches()
    x = features(rows)
    leakage_audit(rows, x)
    y = np.array([m['outcome'] for m in rows])
    train = np.array([m['season'] < '2022-23' for m in rows])
    val = np.array([m['season'] == '2022-23' for m in rows])
    test = np.array([m['season'] == '2023-24' for m in rows])
    assert not np.any(train & val | train & test | val & test)
    assert np.all(train | val | test)
    assert max(m['date'] for m, keep in zip(rows, train) if keep) < min(m['date'] for m, keep in zip(rows, val) if keep)
    assert max(m['date'] for m, keep in zip(rows, val) if keep) < min(m['date'] for m, keep in zip(rows, test) if keep)
    tuning = []
    for c in C_GRID:
        model = pipeline(c).fit(x[train], y[train])
        np.testing.assert_allclose(model[0].mean_, x[train].mean(axis=0))
        tuning.append(dict(C=c, **evaluate(y[val], probabilities(model, x[val]))))
    selected = min(tuning, key=lambda r: (r['log_loss'], r['C']))['C']
    development = train | val
    model = pipeline(selected).fit(x[development], y[development])
    np.testing.assert_allclose(model[0].mean_, x[development].mean(axis=0))
    assert model[0].n_samples_seen_ == int(development.sum())
    p = probabilities(model, x[test])
    base = np.array([np.mean(y[development] == label) for label in LABELS])
    baseline_p = np.tile(base, (int(test.sum()), 1))
    assert np.all(p > 0) and np.allclose(p.sum(axis=1), 1)
    test_rows = [m for m in rows if m['season'] == '2023-24']
    predictions = []
    for m, xi, pi in zip(test_rows, x[test], p):
        predictions.append(dict(**m, model_version=VERSION, prediction=LABELS[int(pi.argmax())],
                                probabilities=dict(zip(LABELS, pi.tolist())),
                                baseline_probabilities=dict(zip(LABELS, base.tolist())),
                                features=dict(zip(FEATURES, xi.tolist()))))
    # Explicit failure-selection rule, not a hand-picked illustrative success.
    errors = [m for m in predictions if m['outcome'] == 'D' and m['prediction'] != 'D']
    failure = max(errors, key=lambda m: max(m['probabilities'].values())) if errors else None
    coef = model[1].coef_[[list(model.classes_).index(label) for label in LABELS]]
    intercept = model[1].intercept_[[list(model.classes_).index(label) for label in LABELS]]
    report = dict(model_version=VERSION, protocol='Frozen coefficients; daily walk-forward feature updates using earlier dates only.',
                  class_order=LABELS, feature_names=FEATURES,
                  source_revision=json.loads((ROOT / 'data/manifest.json').read_text())['revision'],
                  splits={name: split_info([m for m, keep in zip(rows, mask) if keep])
                          for name, mask in [('train', train), ('validation', val), ('test', test)]},
                  selected_C=selected, validation_candidates=tuning,
                  validation_baseline=evaluate(y[val], np.tile([np.mean(y[train] == label) for label in LABELS], (int(val.sum()), 1))),
                  test=dict(baseline=evaluate(y[test], baseline_p), model=evaluate(y[test], p)),
                  fitted_model=dict(scaler_mean=model[0].mean_.tolist(), scaler_scale=model[0].scale_.tolist(),
                                    coefficients=coef.tolist(), intercept=intercept.tolist(),
                                    fit_matches=int(development.sum())),
                  audits=dict(source_checksums='passed', season_completeness='passed', chronological_disjoint_splits='passed',
                              poisoned_future_and_own_labels='passed', prefix_invariance='passed',
                              preprocessing_fit_on_development_only='passed', probability_simplex='passed'),
                  failure_case=failure, predictions=predictions)
    # Fingerprint ties dashboard to exact source + implementation + dependencies.
    digest = hashlib.sha256()
    for path in ['experiment/train.py', 'experiment/download.py', 'requirements.txt', 'data/manifest.json']:
        digest.update((ROOT / path).read_bytes())
    report['experiment_fingerprint'] = digest.hexdigest()
    path = ROOT / 'reports/experiment.json'
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    print(json.dumps({k: report[k] for k in ['splits', 'selected_C', 'test', 'audits']}, indent=2))


if __name__ == '__main__':
    run()
