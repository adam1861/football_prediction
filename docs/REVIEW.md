# Initial local review and publication audit

This is the original pre-push/deployment verification record. The site has since been pushed and deployed. See [PIPELINE.md](PIPELINE.md) for the subsequent team selector, inference API and refresh pipeline.

Review branch: `portfolio/reproducible-backtest`. Nothing has been pushed, merged or deployed. Existing `main` and its two original commits remain intact.

## Experiment outcome

Test: 2023-08-11 through 2024-05-19, 380 Premier League matches. Historical frequencies: accuracy **0.4605263157894737**, multiclass log loss **1.053676128901194**. Elo/form logistic regression: accuracy **0.5921052631578947**, log loss **0.9299358743994501**. Both have zero draw recall; the model never chooses draw under argmax despite 82 actual draws. C=0.01 was selected using only the preceding validation season. The README and dashboard discuss this failure explicitly.

## Files changed

- Added `experiment/download.py`, `experiment/train.py`, `requirements.txt`, `data/manifest.json`, `data/README.md`, `data/LICENSE-CC0.txt`: pinned public-domain source, download integrity, pre-match feature engineering and time-split modeling.
- Added `reports/experiment.json`: full reproducible evidence, coefficients and all 380 test predictions, including baseline probabilities and observed results.
- Added `tests/test_experiment.py`: seven regression tests for chronology, rolling features, class ordering, preprocessing and export reconstruction.
- Rewrote `app/page.tsx`, `app/layout.tsx`, `app/globals.css`, `components/header.tsx`, `components/predictions-dashboard.tsx`; added `app/backtest.json/route.ts`: transparent model comparison, class diagnostics, failure example, searchable/paginated historical cards and downloadable export.
- Rewrote `README.md`; added this report and the three verification/audit scripts.
- Updated `package.json`, `next.config.mjs`, `tsconfig.json`, `.gitignore`; replaced the old pnpm lock with `package-lock.json`. Next.js is pinned at 16.5.1, React at 19.3.1. Removed type/build-error suppression and external font fetching. Runtime dependencies are now Next/React only, with local CSS and system fonts.
- Removed the betting slip, live odds, wallet, old theme scaffold, unused generated `components/ui/`, hooks, utilities, duplicate styles, Tailwind/PostCSS configuration, `components.json`, and all six public logo/placeholder assets. The useful match-card and probability-bar interface concept remains; every probability now comes from the experiment.

## Commands and verification

Executed in the working repository:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m experiment.train
.venv/bin/python -m unittest discover -s tests -v
npm install --package-lock-only --ignore-scripts
npm ci
npm run build
npm run typecheck
npm audit --json
npm start -- --hostname 127.0.0.1 --port 3000
python3 scripts/check_dashboard.py
python3 scripts/audit_publication.py
git diff --check
bash scripts/verify_fresh_checkout.sh
```

Dashboard source was also formatted with `npm exec --yes --package=prettier@3.5.3 -- prettier --write --no-semi app components next.config.mjs package.json tsconfig.json`.

Results: seven tests passed; training leakage/integrity checks passed; Next.js production build and strict TypeScript passed, with static `/` and `/backtest.json` routes; npm audit reported zero known vulnerabilities at verification time. No API keys, databases, env files or live inference service are required.

The HTTP integration check confirmed homepage HTTP 200, actual server-rendered metrics/example probabilities/backtest labels, removal of betting/mock controls, seven successful static resource requests, and exact equality of `/backtest.json` with the checked-in export. The report is imported at build time; client filtering requires no API or external service. Server startup/build logs contained no application errors.

Fresh-checkout validation is run with `bash scripts/verify_fresh_checkout.sh`: it clones the local review branch into a new temporary directory with no raw data, node_modules or venv, installs both dependency sets, downloads all seven pinned inputs, retrains, compares the export byte-for-byte, runs all tests, builds, typechecks and checks for an unchanged tree. See the verification result below.

Browser visual/hydration/interaction verification remains **unperformed**: the computer-use browser tool returned “The browser access host is unavailable.” The static HTTP check does not prove responsive appearance, client filter/pagination behavior or absence of browser-console errors. Manual desktop/mobile review is still needed before a public launch. Source review found native labeled controls, meter accessible names, scoped table headers, focus indicators and no external browser requests; this is not an accessibility certification.

## Publication checks and blockers

Read-only audit scope: all reachable Git refs, the two original commits, every historical tracked blob, and current tracked/nonignored files. `scripts/audit_publication.py` reports only paths/object IDs, never secret values. It checks common private key, GitHub/AWS/Google/Stripe token, credential-in-URL and literal secret-assignment patterns. Initial scan: **82 historical blobs, zero credential-pattern matches**. Rerun after commits to include the new objects. Also reviewed the original tree and commit changes for env files, datasets, identity-bearing URLs and public assets. No private dataset or credential file was found. A follow-up scan after the implementation and formatting commits covered 112 historical blobs across four commits with zero matches. A heuristic scan cannot prove the absence of every possible secret.

The current data contains team names, fixture dates and football results, with no player/contact profiles or private data. The current app uses no external artwork, logos, custom fonts, authentication or tracking integration. The former README's public Vercel/v0 project links were removed from the current README; they and the original author/committer email remain in history. No credential embedded in those links was identified. The four historical PNG/JPEG files were also inspected with Pillow: no GPS EXIF tags were found (the 1×1 placeholder retains orientation/resolution metadata). This does not establish asset rights. Existing Git identity exposure requires owner review; it was not rewritten. New review commits use the explicit `Codex <codex@localhost>` identity rather than claiming the owner authored these changes.

**Unresolved publication decisions:**

1. **Full-history asset rights:** the original commits retain `public/logo.png`, `public/placeholder-logo.png`, `public/placeholder-logo.svg`, `public/placeholder-user.jpg`, `public/placeholder.jpg`, and `public/placeholder.svg`. No license/provenance for these six assets is recorded. They are deleted from the current tree and cannot be served by the new site, but deleting them does not remove them from Git history. Before publishing the full repository history, establish reuse rights or authorize a separate sanitized publication/history-cleanup procedure. No destructive rewrite was performed.
2. **Code license and identity:** the original repo has no code license. Owner must choose/confirm a license and the right to publish inherited v0-generated material, and approve existing Git identity/project-link exposure. CC0 applies to the dataset; it does not license all repository code.
3. **Personal contribution:** the README explicitly marks the contribution statement for owner confirmation and acknowledges v0 and AI assistance. Replace it with a verified account before using this project to claim personal experience.
4. **Launch QA:** complete desktop/mobile browser checks of search, outcome filter, paging and diagnostics. This is a verification gap due to unavailable browser tooling, not a build or experiment failure.

No deployment was attempted; old hosted copies, v0 synchronization and any automatic deployment settings were not changed. Publishing/merging this branch could interact with existing automation and should be reviewed separately.

## Fresh-checkout verification result

**PASS.** `bash scripts/verify_fresh_checkout.sh` verified implementation commit `25f7a8f0bdb95175962d736d24b842ab4f3e3812` in `/tmp/football-reproduce-9IDUA5/repo`, starting without raw inputs, node_modules or a venv. It installed the pinned environments, downloaded/verified all seven files, regenerated a **byte-identical** `reports/experiment.json`, passed all seven tests, completed the production build and typecheck, and returned an unchanged Git diff. No experiment parameters were changed after seeing the test results.

The same isolated checkout was subsequently advanced via Git to formatting commit `a687e73`, which changes only dashboard/TypeScript formatting; the model source and export are identical. Production build and typecheck were rerun for that final source. Subsequent review-report edits do not affect experiment or dashboard behavior.

Complete initial-run terminal log: `/tmp/football-fresh-verification.log` (local temporary evidence, not a required project input). Run the checked-in verification script again to create another independent checkout. Pinned dependencies and deterministic training reproduced identical bytes in this Linux/Python 3.12 environment; other CPU/BLAS platforms may produce tiny floating-point differences.
