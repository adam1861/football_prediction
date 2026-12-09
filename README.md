# Can pre-match team strength beat historical home advantage?

A reproducible data science experiment predicting **home win / draw / away win** in the English Premier League. A Next.js dashboard lets a reviewer inspect the complete held-out season. It serves a checked-in experiment export; no model service or API key is needed.

**Example backtest prediction:** Burnley FC vs Manchester City FC, **2023-08-11**. Model `elo-form-logit-v1`: home **11.6%**, draw **19.0%**, away **69.5%**. Observed result: Burnley 0–3 Manchester City. Probabilities are reconstructed using earlier results, not forecasts published at the time. Display rounding can sum to 100.1%.

| Approach | Test accuracy ↑ | Multiclass log loss ↓ | Draw recall ↑ |
| --- | ---: | ---: | ---: |
| Historical outcome frequencies | 46.05% | 1.0537 | 0.00% |
| Multinomial logistic regression: Elo + form | 59.21% | 0.9299 | 0.00% |

**Test:** 2023-08-11 through 2024-05-19, all **380** matches of 2023–24. The model improves accuracy by 13.16 percentage points and log loss by 0.1237 on this season. It **never chooses draw as its highest-probability outcome**, missing all 82 actual draws under argmax classification. This is a real limitation, even though it assigns draws nonzero probability.

## Reproduce from a fresh checkout

Prerequisites: **Python 3.12**, its `venv` module, **Node.js ≥20.9**, npm, and internet access to PyPI, npm and raw.githubusercontent.com. Verified with Python 3.12.3 and Node 24.22.3 on Linux. Use Python 3.12 for the pinned scientific stack; arbitrary future Python versions are not promised compatible.

```bash
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m experiment.download
python -m experiment.train
python -m unittest discover -s tests -v
npm ci
npm run build
npm run typecheck
npm start
```

Open `http://localhost:3000`. For local editing use `npm run dev`. `python -m experiment.train` also downloads missing inputs, so the explicit download step is optional. Downloads are cached under ignored `data/raw/` and verified against checked-in SHA-256 hashes; mismatches fail instead of silently changing the dataset. No raw inputs, virtual environment, or credentials are committed.

The experiment overwrites [reports/experiment.json](reports/experiment.json) deterministically, without timestamps. It contains all 380 probabilities, observed outcomes, pre-match features, validation results, fitted scaling and coefficients, metrics, audit outcomes, and a source/implementation fingerprint. The dashboard imports that file at build time. Retrain **then rebuild** to update it; `/backtest.json` exposes the same complete export. No unverified pickle needs to be loaded.

## Data and reuse

One dataset: [OpenFootball `football.json`](https://github.com/openfootball/football.json), English Premier League results, **2017–18 through 2023–24**, 2,660 matches, 20 teams and 380 fixtures per season. Only date, home/away team and full-time goals are used; kickoff time, halftime scores, odds and other competitions are excluded.

The source is pinned to revision `e0819dc1af0f2e38c95e7c402529725d16316b71`. [data/manifest.json](data/manifest.json) records each immutable URL and checksum. OpenFootball publishes these data under [CC0 1.0 Universal](https://github.com/openfootball/football.json/blob/e0819dc1af0f2e38c95e7c402529725d16316b71/LICENSE.md), permitting reuse and redistribution, including commercial reuse, subject to CC0's terms and limitations. A copy is retained at [data/LICENSE-CC0.txt](data/LICENSE-CC0.txt). Credit: OpenFootball and its contributors. Team names are text; no club logos, player photographs or third-party artwork are used in the current site.

The loader fails on missing results, negative/noninteger goals, invalid dates, duplicate home/away fixtures, or incomplete seasons. There is no silent row dropping or missing-value imputation. This is a community-maintained retrospective snapshot, not an audited live feed; historical corrections and the exact time at which results became available are not modeled.

## Experimental design

| Period | Dates | Matches | Purpose |
| --- | --- | ---: | --- |
| Training: 2017–18 to 2021–22 | 2017-08-11 → 2022-05-22 | 1,900 | Initial fitting |
| Validation: 2022–23 | 2022-08-05 → 2023-05-28 | 380 | Choose regularization by log loss |
| Test: 2023–24 | 2023-08-11 → 2024-05-19 | 380 | Final held-out evaluation |

The baseline assigns fixed home/draw/away frequencies from the fitting period. For the final test these are **44.61% / 22.81% / 32.59%**, from training plus validation. Its argmax is always home win.

The model is scikit-learn multinomial logistic regression (L2, lbfgs) with an intercept and three standardized home-minus-away features:

- **Elo rating difference:** initial rating 1500, K=20, 400-point scale, fixed 60-point home advantage in the rating update. Draws score 0.5. Ratings carry across seasons; returning teams retain their old rating.
- **Recent points difference:** mean league points (3/1/0) across each team's last five available matches, at either venue. Unseen teams use 1 point; shorter histories use all available matches.
- **Recent goal-difference difference:** the same five-match window, with zero for unseen teams.

Elo settings and the feature set were fixed before inspecting test metrics. Validation selects C from `[0.01, 0.1, 1, 10]`, using lowest multiclass log loss (ties favor smaller C). Validation losses were 0.9836, 0.9911, 0.9937 and 0.9940 respectively; **C=0.01** was selected. The scaler and classifier are then refitted on the 2,280 training-plus-validation fixtures and frozen for the test. There is no class weighting or post-hoc calibration and no feature/model search on the test season.

This is a **daily walk-forward backtest with a frozen classifier**, not a forecast of every fixture at the season's start: Elo and form may incorporate earlier test-season results, as they would be known before subsequent matches. All fixtures on a calendar date receive features **before any result that date updates state**. This conservative rule avoids relying on incomplete or ambiguous kickoff times. It also sorts by actual dates rather than round numbers, so postponements retain their temporal position.

Leakage checks run in training and in [tests/test_experiment.py](tests/test_experiment.py): chronological disjoint splits; poisoning current and future goals/outcomes without changing earlier or same-date features; prefix invariance; same-date order invariance; last-five window boundaries; scaler moments computed only on the fitting period; H/D/A probability column ordering; and independent reconstruction of exported probabilities and log loss. Current-match goals are used only as targets and after-date updates, never as features.

## Interpretation and limitations

Accuracy uses argmax; multiclass log loss uses natural logarithms and all three probabilities. The complete confusion matrices and class precision/recall/F1 are in the export; undefined precision is reported as zero. For the model, home-win recall is 81.7%, away-win recall 66.7%, and draw recall 0%. Its mean draw probability is 22.1%, versus a 21.6% observed rate. Aggregate agreement does not establish individual-match calibration.

The fitted coefficients are exported in H/D/A order, per standardized feature. For example, a one-standard-deviation increase in Elo difference raises the home-versus-away log odds by approximately **0.737**, holding form fixed (odds multiplier ≈2.09). This is predictive association, not a causal claim. Correlated Elo and form features make individual coefficients less stable.

**Failure case:** Aston Villa FC vs Sheffield United FC on **2023-12-22**. The model assigned **80.4% home / 13.4% draw / 6.2% away**; the actual result was **1–1**. Selection rule: the most confident wrong prediction among actual test draws. It demonstrates how a strong favorite can still draw, and why accuracy alone hides an outcome class the model never selects.

Only one held-out season and one league were evaluated; no confidence intervals or repeated temporal holdouts establish generalization. COVID-era seasons affect home advantage. Ratings for promoted/returning teams can be neutral or stale because lower-division matches are absent. There are no injury, lineup, transfer, coaching, or travel features. A linear softmax with strength differences has limited ability to express when a draw should be most likely. Future work should test draw-specific features and calibration using new development periods, then evaluate on a **new** holdout; 2023–24 is now spent for future model selection.

## Project map and contribution

- [experiment/train.py](experiment/train.py): features, temporal experiment, model fitting, evaluation, and export.
- [experiment/download.py](experiment/download.py), [data/manifest.json](data/manifest.json): checksum-pinned data acquisition.
- [reports/experiment.json](reports/experiment.json): generated evidence and portable model parameters.
- [app/page.tsx](app/page.tsx), [components/predictions-dashboard.tsx](components/predictions-dashboard.tsx): metrics, failure case, searchable/paginated backtest cards with actual probabilities.
- [docs/REVIEW.md](docs/REVIEW.md): verification, changed-file summary, publication audit and blockers.

The original dashboard was generated with **v0** and contained mock scores, confidence values, odds and a wallet. This revision retains the useful match-card/probability-bar concept, replaces the implementation with a small accessible interface, and adds an **AI-assisted** experiment and documentation.

**Owner confirmation required before presenting personal contribution:** confirm which problem-definition, modeling, implementation and interpretation work you personally performed; replace this paragraph with a truthful account. Do not claim sole/manual authorship of generated work. Also confirm repository code licensing, Git author identity exposure, and rights to the historical image assets before publishing the full history. No repository-wide code license is asserted on your behalf. See the review report for the remaining publication blockers.
