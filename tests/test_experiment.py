"""Regression tests for temporal validity, class order and export integrity."""
from copy import deepcopy
import hashlib
import json
import unittest

import numpy as np

from experiment.download import ROOT
from experiment.train import FEATURES, LABELS, evaluate, features, load_matches


def match(date, home, away, h, a):
    return dict(date=date, home=home, away=away, home_goals=h, away_goals=a,
                outcome='H' if h > a else 'A' if a > h else 'D')


class TemporalTests(unittest.TestCase):
    def test_same_day_does_not_use_results(self):
        rows = [match('2020-01-01', 'A', 'B', 4, 0), match('2020-01-01', 'C', 'D', 1, 1),
                match('2020-01-02', 'A', 'C', 0, 0)]
        x = features(rows)
        np.testing.assert_array_equal(x[:2], np.zeros((2, 3)))
        np.testing.assert_allclose(x[2, 1:], [2, 4])
        reversed_day = [rows[1], rows[0], rows[2]]
        np.testing.assert_array_equal(features(reversed_day)[2], x[2])

    def test_own_and_future_goals_cannot_change_current_features(self):
        rows = [match(f'2020-01-{d:02}', 'A', 'B', d % 3, 1) for d in range(1, 12)]
        original = features(rows)
        for cutoff in range(len(rows)):
            poisoned = deepcopy(rows)
            for m in poisoned[cutoff:]:
                m.update(home_goals=99, away_goals=0, outcome='H')
            np.testing.assert_array_equal(features(poisoned)[:cutoff + 1], original[:cutoff + 1])
            np.testing.assert_array_equal(features(rows[:cutoff + 1]), original[:cutoff + 1])

    def test_form_is_last_five_not_full_season_or_current_result(self):
        rows = [match(f'2020-01-{d:02}', 'A', 'B', 1 if d == 1 else 0, 0 if d == 1 else 2) for d in range(1, 8)]
        np.testing.assert_allclose(features(rows)[6, 1:], [-3, -4])


class ExportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.r = json.loads((ROOT / 'reports/experiment.json').read_text())

    def test_source_rows_and_preprocessing_match_export(self):
        rows = load_matches()
        x = features(rows)
        development = np.array([m['season'] < '2023-24' for m in rows])
        fitted = self.r['fitted_model']
        np.testing.assert_allclose(x[development].mean(axis=0), fitted['scaler_mean'])
        np.testing.assert_allclose(x[development].std(axis=0), fitted['scaler_scale'])
        self.assertEqual(int(development.sum()), fitted['fit_matches'])
        test_rows = [m for m in rows if m['season'] == '2023-24']
        for original, exported, xi in zip(test_rows, self.r['predictions'], x[~development]):
            for key, value in original.items():
                self.assertEqual(value, exported[key])
            np.testing.assert_array_equal(xi, [exported['features'][f] for f in FEATURES])

    def test_coefficients_reconstruct_probabilities_in_documented_class_order(self):
        fitted = self.r['fitted_model']
        x = np.array([[p['features'][f] for f in FEATURES] for p in self.r['predictions']])
        logits = ((x - fitted['scaler_mean']) / fitted['scaler_scale']) @ np.array(fitted['coefficients']).T + fitted['intercept']
        p = np.exp(logits - logits.max(axis=1, keepdims=True))
        p /= p.sum(axis=1, keepdims=True)
        exported = np.array([[m['probabilities'][label] for label in LABELS] for m in self.r['predictions']])
        np.testing.assert_allclose(p, exported, atol=1e-12)
        np.testing.assert_allclose(p.sum(axis=1), 1)
        y = np.array([m['outcome'] for m in self.r['predictions']])
        self.assertEqual(evaluate(y, p)['accuracy'], self.r['test']['model']['accuracy'])
        nll = -np.log(p[np.arange(len(y)), [LABELS.index(label) for label in y]]).mean()
        self.assertAlmostEqual(nll, self.r['test']['model']['log_loss'], places=12)

    def test_baseline_and_selection_use_only_development(self):
        rows = load_matches()
        y_dev = [m['outcome'] for m in rows if m['season'] < '2023-24']
        frequencies = np.array([y_dev.count(label) / len(y_dev) for label in LABELS])
        p = np.array([[m['baseline_probabilities'][label] for label in LABELS] for m in self.r['predictions']])
        np.testing.assert_allclose(p, np.tile(frequencies, (380, 1)))
        y = np.array([m['outcome'] for m in self.r['predictions']])
        self.assertEqual(evaluate(y, p), self.r['test']['baseline'])
        selected = min(self.r['validation_candidates'], key=lambda r: (r['log_loss'], r['C']))['C']
        self.assertEqual(selected, self.r['selected_C'])

    def test_export_matches_experiment_source(self):
        digest = hashlib.sha256()
        for name in ['experiment/train.py', 'experiment/download.py', 'requirements.txt', 'data/manifest.json']:
            digest.update((ROOT / name).read_bytes())
        self.assertEqual(digest.hexdigest(), self.r['experiment_fingerprint'])
        self.assertEqual(len(self.r['predictions']), self.r['splits']['test']['matches'])


if __name__ == '__main__':
    unittest.main()
