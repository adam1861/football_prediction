"""Inference schema, time filtering, stale-data detection and model parity."""
from copy import deepcopy
from datetime import date
import hashlib
import json
import unittest

import numpy as np

from experiment.download import ROOT
from experiment.predict import full_time, parse_season
from experiment.train import FEATURES, LABELS, features, load_matches


class IngestionTests(unittest.TestCase):
    def test_supported_full_time_formats_and_rejection(self):
        self.assertEqual(full_time({'score': {'ft': [2, 1], 'ht': [0, 0]}}), [2, 1])
        self.assertEqual(full_time({'score': [0, 0]}), [0, 0])
        self.assertIsNone(full_time({}))
        self.assertIsNone(full_time({'score': {'ht': [1, 0]}}))
        for invalid in [[True, 0], [-1, 0], [1], '1-0', [1.0, 0]]:
            with self.assertRaises(ValueError):
                full_time({'score': invalid})

    def fixtures(self):
        return {'matches': [dict(date='2027-01-01', team1=f'T{i}', team2=f'T{(i + 1) % 20}') for i in range(20)]}

    def test_excludes_today_future_and_unfinished_results(self):
        source = self.fixtures()
        source['matches'][0].update(date='2026-12-08', score=[1, 0])
        source['matches'][1].update(date='2026-12-09', score=[9, 0])
        source['matches'][2].update(date='2026-12-10', score=[9, 0])
        source['matches'][3].update(date='2026-12-07')
        rows, teams, pending = parse_season(source, '2026-27', date(2026, 12, 9))
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['date'], '2026-12-08')
        self.assertEqual(len(teams), 20)
        self.assertEqual(pending, 1)
        poisoned = deepcopy(source)
        poisoned['matches'][1]['score'] = [0, 20]
        poisoned['matches'][2]['score'] = [0, 30]
        self.assertEqual(parse_season(poisoned, '2026-27', date(2026, 12, 9))[0], rows)

    def test_rejects_duplicates_self_matches_and_wrong_dates(self):
        for mutate in [lambda ms: ms.append(ms[0]),
                       lambda ms: ms[0].update(team2=ms[0]['team1']),
                       lambda ms: ms[0].update(date='2024-01-01')]:
            source = self.fixtures()
            mutate(source['matches'])
            with self.assertRaises(ValueError):
                parse_season(source, '2026-27', date(2026, 12, 9))


class ServingExportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.snapshot = json.loads((ROOT / 'reports/matchups.json').read_text())
        cls.report = json.loads((ROOT / 'reports/experiment.json').read_text())
        cls.manifest = json.loads((ROOT / 'data/inference-manifest.json').read_text())
        cls.rows = load_matches()
        for item in cls.manifest['files']:
            content = (ROOT / item['path']).read_bytes()
            assert hashlib.sha256(content).hexdigest() == item['sha256']
            parsed, _, _ = parse_season(json.loads(content), item['season'], date.fromisoformat(cls.manifest['as_of']))
            cls.rows.extend(parsed)
        cls.rows.sort(key=lambda m: (m['date'], m['home'], m['away']))

    def test_full_pair_grid_no_self_predictions_and_valid_probabilities(self):
        s = self.snapshot
        teams = set(s['teams'])
        self.assertEqual(len(teams), 20)
        expected = {(h, a) for h in teams for a in teams if h != a}
        self.assertEqual({(m['home'], m['away']) for m in s['predictions']}, expected)
        self.assertEqual(len(s['predictions']), 380)
        p = np.array([[m['probabilities'][k] for k in LABELS] for m in s['predictions']])
        self.assertTrue(np.isfinite(p).all() and (p > 0).all())
        np.testing.assert_allclose(p.sum(axis=1), 1)

    def test_inference_matches_pre_match_feature_engine_and_exported_classifier(self):
        # Append unobserved probes at the snapshot date. Their own labels cannot
        # enter their pre-match features: all 380 probes share a date batch.
        probes = [dict(date=self.snapshot['snapshot_date'], home=m['home'], away=m['away'],
                       home_goals=0, away_goals=0, outcome='D') for m in self.snapshot['predictions']]
        x = features(self.rows + probes)[-len(probes):]
        exported = np.array([[m['features'][k] for k in FEATURES] for m in self.snapshot['predictions']])
        np.testing.assert_allclose(x, exported, atol=1e-12)
        fitted = self.report['fitted_model']
        logits = ((x - fitted['scaler_mean']) / fitted['scaler_scale']) @ np.array(fitted['coefficients']).T + fitted['intercept']
        for logits_row, m in zip(logits, self.snapshot['predictions']):
            exp = np.exp(logits_row - logits_row.max())
            np.testing.assert_allclose(exp / exp.sum(), [m['probabilities'][k] for k in LABELS], atol=1e-12)

    def test_cutoff_freshness_and_frozen_model_metadata(self):
        s = self.snapshot
        self.assertEqual(s['history_matches'], len(self.rows))
        self.assertEqual(s['data_through'], self.rows[-1]['date'])
        self.assertLess(s['data_through'], s['snapshot_date'])
        age = (date.fromisoformat(s['snapshot_date']) - date.fromisoformat(s['data_through'])).days
        self.assertEqual(s['source_age_days'], age)
        self.assertEqual(s['stale'], age > s['max_age_days'])
        if s['stale']:
            self.assertTrue(any('not current forecasts' in w for w in s['warnings']))
        self.assertEqual(s['model_fit_through'], self.report['splits']['validation']['end'])
        self.assertEqual(s['experiment_fingerprint'], self.report['experiment_fingerprint'])
        self.assertTrue(all(t['last_match'] is None or t['last_match'] <= s['data_through'] for t in s['teams'].values()))

    def test_pipeline_fingerprint_matches_sources_and_manifest(self):
        digest = hashlib.sha256()
        digest.update(json.dumps(self.manifest, sort_keys=True).encode())
        for path in ['experiment/predict.py', 'experiment/train.py', 'reports/experiment.json']:
            digest.update((ROOT / path).read_bytes())
        self.assertEqual(digest.hexdigest(), self.snapshot['pipeline_fingerprint'])


if __name__ == '__main__':
    unittest.main()
