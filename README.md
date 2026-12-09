# Can pre-match team strength beat historical home advantage?

**[Open the match predictor](https://football-forecast-lab.vercel.app/#predict)** — choose a home team, choose an away team, then press **Predict match** for home-win, draw and away-win probabilities. Swap the teams to change the venue. The model explanation shows each team's Elo and recent form; the backtest below provides evaluation evidence.

The site uses a reproducible OpenFootball data pipeline and checked-in model outputs. No separate model service or API key is needed. **The current public source is delayed:** results stop at **2026-09-20** in the **2026-12-09** snapshot, with 90 past-dated fixtures lacking results. The UI and prediction API flag this explicitly; its outputs are dated scenario estimates, not current match forecasts.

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
python -m experiment.predict
python -m unittest discover -s tests -v
npm ci
npm run build
npm run typecheck
npm start
```

Open `http://localhost:3000`. For local editing use `npm run dev`. `python -m experiment.train` also downloads missing inputs, so the explicit download step is optional. Downloads are cached under ignored `data/raw/` and verified against checked-in SHA-256 hashes; mismatches fail instead of silently changing the dataset. No raw inputs, virtual environment, or credentials are committed.

The experiment overwrites [reports/experiment.json](reports/experiment.json) deterministically, without timestamps. It contains all 380 probabilities, observed outcomes, pre-match features, validation results, fitted scaling and coefficients, metrics, audit outcomes, and a source/implementation fingerprint. The backtest dashboard imports that file at build time. Retrain **then rebuild** to update it; `/backtest.json` exposes the same complete export. No unverified pickle needs to be loaded.

## Refresh the team-selection pipeline

```bash
# Advance the inference source revision and UTC date; leaves the backtest fixed.
python -m experiment.predict --refresh
# Or reproduce the checked-in serving snapshot from immutable source URLs.
python -m experiment.predict
# Rebuild the website to publish a changed snapshot.
npm run build
```

The refresh resolves the newest OpenFootball revision, downloads 2024–25 onward, records URLs/checksums in `data/inference-manifest.json`, validates fixtures and both supported score formats, excludes unfinished/today/future matches, then rebuilds Elo and last-five recorded form from 2017 onward. Only the latest listed season's 20 clubs are selectable. It applies the **same frozen classifier fitted through 2023-05-28** to all 380 ordered club pairs and writes `reports/matchups.json`; no test labels are used for tuning or refitting. Failed input validation preserves the last usable serving export. The original experiment's metrics and predictions remain unchanged.

Source freshness is checked separately from download success. More than seven days between the latest result and snapshot date triggers a warning; past-dated fixtures without results are counted. The browser and API recheck age against today's UTC date so an old deployment cannot remain labeled fresh. This pipeline cannot recover unpublished results: a fresh download is not proof of current team form. Reliable current forecasts remain blocked by the provider's incomplete coverage; a fresher, suitably licensed provider would be needed to resolve that gap.

The form calls `GET /api/predict?home=Arsenal%20FC&away=Chelsea%20FC`. The endpoint validates both club names and rejects identical/unknown clubs with HTTP 400. It returns model-generated probabilities, source date, model version and freshness metadata. `/model-snapshot.json` exposes the reproducible serving artifact. All pairings are hypothetical; no scheduled fixture or predicted score is implied. Data refresh and deployment are **explicit commands**, not an unattended scheduled service.

## Data and reuse

One dataset: [OpenFootball `football.json`](https://github.com/openfootball/football.json), English Premier League results, **2017–18 through 2023–24**, 2,660 matches, 20 teams and 380 fixtures per season. The serving pipeline additionally ingests 2024–25, 2025–26 and the incomplete 2026–27 season from this same dataset, pinned separately in [data/inference-manifest.json](data/inference-manifest.json). Only date, home/away team and full-time goals are used; kickoff time, halftime scores, odds and other competitions are excluded.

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
- [experiment/predict.py](experiment/predict.py): inference refresh/replay, freshness checks and serving export.
- [components/match-predictor.tsx](components/match-predictor.tsx), [app/api/predict/route.ts](app/api/predict/route.ts): team selection and validated probability requests.
- [experiment/download.py](experiment/download.py), [data/manifest.json](data/manifest.json): checksum-pinned data acquisition.
- [reports/experiment.json](reports/experiment.json): generated evidence and portable model parameters.
- [app/page.tsx](app/page.tsx), [components/predictions-dashboard.tsx](components/predictions-dashboard.tsx): metrics, failure case, searchable/paginated backtest cards with actual probabilities.
- [docs/REVIEW.md](docs/REVIEW.md): verification, changed-file summary, publication audit and blockers.

The original dashboard was generated with **v0** and contained mock scores, confidence values, odds and a wallet. This revision retains the useful match-card/probability-bar concept, replaces the implementation with a small accessible interface, and adds an **AI-assisted** experiment and documentation.

**Owner confirmation required before presenting personal contribution:** confirm which problem-definition, modeling, implementation and interpretation work you personally performed; replace this paragraph with a truthful account. Do not claim sole/manual authorship of generated work. Also confirm repository code licensing, Git author identity exposure, and rights to the historical image assets before publishing the full history. No repository-wide code license is asserted on your behalf. See the review report for the remaining publication blockers.
