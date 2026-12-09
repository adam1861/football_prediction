import report from "@/reports/experiment.json"
import snapshot from "@/reports/matchups.json"
import { MatchPredictor } from "@/components/match-predictor"
import { Header } from "@/components/header"
import { PredictionsDashboard } from "@/components/predictions-dashboard"

const percent = (n: number) => `${(100 * n).toFixed(1)}%`
const labels = ["H", "D", "A"] as const
const names = { H: "Home win", D: "Draw", A: "Away win" }

export default function HomePage() {
  const { test, splits, failure_case: failure } = report
  const { predictions: _precomputedPairs, ...predictorSnapshot } = snapshot
  const metrics = [
    { name: "Historical frequencies", value: test.baseline },
    { name: "Elo + form logistic regression", value: test.model },
  ]
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <section className="hero">
          <div>
            <p className="eyebrow">Choose two teams. Explore the outcome.</p>
            <h1>
              Your match.
              <br />
              Three possible outcomes.
            </h1>
            <p className="hero-description">
              Select a home and away team and get model-generated win, draw, and
              loss probabilities. Then inspect how the model performed against a
              simple baseline on a held-out season.
            </p>
            <div className="hero-links">
              <a className="primary-link" href="#predict">
                Choose your teams ↓
              </a>
              <a href="/backtest.json">Download experiment JSON ↗</a>
            </div>
          </div>
          <aside className="hero-note">
            <span className="status-dot" /> COMPLETED EXPERIMENT
            <h2>
              Premier League
              <br />
              2023–24 backtest
            </h2>
            <p>
              {splits.test.start} → {splits.test.end}
            </p>
            <div className="note-stats">
              <div>
                <strong>{splits.test.matches}</strong>
                <span>test matches</span>
              </div>
              <div>
                <strong>3</strong>
                <span>possible outcomes</span>
              </div>
            </div>
            <p className="small">
              Model: {report.model_version}
              <br />
              Reconstructed historical predictions; no live forecasts.
            </p>
          </aside>
        </section>

        <MatchPredictor snapshot={predictorSnapshot} />

        <section
          id="results"
          className="section"
          aria-labelledby="results-title"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">The held-out result</p>
              <h2 id="results-title">
                Better probabilities. Draws remain difficult.
              </h2>
            </div>
            <span className="pill">Later season · untouched by tuning</span>
          </div>
          <div className="table-wrap">
            <table>
              <caption className="sr-only">
                Test accuracy and multiclass log loss on {splits.test.matches}{" "}
                matches
              </caption>
              <thead>
                <tr>
                  <th scope="col">Approach</th>
                  <th scope="col">Accuracy ↑</th>
                  <th scope="col">Log loss ↓</th>
                  <th scope="col">Draw recall ↑</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.name}>
                    <th scope="row">{m.name}</th>
                    <td>{percent(m.value.accuracy)}</td>
                    <td>{m.value.log_loss.toFixed(4)}</td>
                    <td>{percent(m.value.per_class.D.recall)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">
            Accuracy uses the most probable class. Log loss evaluates all three
            probabilities and penalizes confident mistakes; lower is better.
            Both approaches use the same test fixtures.
          </p>
          <div className="insight-grid">
            <article className="insight">
              <span className="insight-number">01 / Reference point</span>
              <h3>A strong home bias</h3>
              <p>
                The baseline always assigns the pre-test outcome frequencies.
                Choosing its largest probability means predicting a home win
                every time.
              </p>
            </article>
            <article className="insight">
              <span className="insight-number">02 / The blind spot</span>
              <h3>Draws are under-recognized</h3>
              <p>
                There were {test.model.per_class.D.support} test draws. The
                model’s draw recall is {percent(test.model.per_class.D.recall)},
                despite assigning draws an average probability of{" "}
                {percent(test.model.per_class.D.mean_probability)}.
              </p>
            </article>
            <article className="insight">
              <span className="insight-number">03 / Scope of evidence</span>
              <h3>One season is one estimate</h3>
              <p>
                This is a single-league, single-season holdout. It does not
                establish performance across leagues, future seasons, or changes
                in team personnel.
              </p>
            </article>
          </div>
          <details className="diagnostics">
            <summary>Inspect class performance and confusion matrix</summary>
            <div className="table-wrap">
              <table>
                <caption>Model diagnostics by actual outcome</caption>
                <thead>
                  <tr>
                    <th scope="col">Outcome</th>
                    <th scope="col">Matches</th>
                    <th scope="col">Precision</th>
                    <th scope="col">Recall</th>
                    <th scope="col">Mean probability</th>
                    <th scope="col">Observed rate</th>
                  </tr>
                </thead>
                <tbody>
                  {labels.map((l) => {
                    const v = test.model.per_class[l]
                    return (
                      <tr key={l}>
                        <th scope="row">{names[l]}</th>
                        <td>{v.support}</td>
                        <td>{percent(v.precision)}</td>
                        <td>{percent(v.recall)}</td>
                        <td>{percent(v.mean_probability)}</td>
                        <td>{percent(v.observed_frequency)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-wrap">
              <table>
                <caption>
                  Model confusion matrix: rows = actual, columns = predicted
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Actual / predicted</th>
                    {labels.map((l) => (
                      <th scope="col" key={l}>
                        {names[l]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {labels.map((l, i) => (
                    <tr key={l}>
                      <th scope="row">{names[l]}</th>
                      {test.model.confusion_matrix[i].map((n, j) => (
                        <td key={j}>{n}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small">
              Precision is shown as zero when a class is never predicted.
              Average probabilities versus observed rates are aggregate
              diagnostics, not a full calibration study.
            </p>
          </details>
        </section>

        {failure ? (
          <section className="failure" aria-labelledby="failure-title">
            <div>
              <p className="eyebrow">A confident mistake</p>
              <h2 id="failure-title">
                {failure.home} vs {failure.away}
              </h2>
              <p>
                {failure.date} · Observed {failure.home_goals}–
                {failure.away_goals} draw
              </p>
            </div>
            <div>
              <p>
                The model assigned{" "}
                <strong>
                  {percent(Math.max(...Object.values(failure.probabilities)))}
                </strong>{" "}
                to its favored outcome, but the match ended level.
              </p>
              <p className="small">
                H {percent(failure.probabilities.H)} / D{" "}
                {percent(failure.probabilities.D)} / A{" "}
                {percent(failure.probabilities.A)}
              </p>
              <p className="small muted">
                Selection rule: the most confident incorrect prediction among
                actual test draws. Strength and recent form cannot capture every
                match’s uncertainty.
              </p>
            </div>
          </section>
        ) : null}

        <PredictionsDashboard predictions={report.predictions} />

        <section
          id="method"
          className="section method"
          aria-labelledby="method-title"
        >
          <div>
            <p className="eyebrow">Designed to be inspected</p>
            <h2 id="method-title">A small, reproducible experiment</h2>
            <p className="muted">
              OpenFootball match results, an explicit temporal split, and a
              linear classifier. No opaque confidence score.
            </p>
            <a href="https://github.com/openfootball/football.json">
              Data source & CC0 reuse terms ↗
            </a>
          </div>
          <div className="method-steps">
            <article>
              <span>01</span>
              <div>
                <h3>Separate development from evaluation</h3>
                <p>
                  Train: 2017–18 to 2021–22 ({splits.train.matches} matches).
                  Validate: 2022–23 ({splits.validation.matches}). Choose C by
                  validation log loss; refit on both periods. Test: 2023–24 (
                  {splits.test.matches}), with coefficients and scaler frozen.
                </p>
              </div>
            </article>
            <article>
              <span>02</span>
              <div>
                <h3>Use only earlier results</h3>
                <p>
                  Features: home-minus-away Elo, last-five average points, and
                  last-five average goal difference. All matches on a date are
                  featurized before any result that day updates ratings or form.
                  No current-match scores, odds, or final standings enter the
                  features.
                </p>
              </div>
            </article>
            <article>
              <span>03</span>
              <div>
                <h3>Make limitations visible</h3>
                <p>
                  Ratings persist across seasons; unseen teams start at 1500. No
                  injuries, lineups, transfers, or lower-division history.
                  COVID-era seasons can distort home advantage. Probabilities
                  have not been separately calibrated.
                </p>
              </div>
            </article>
            <article>
              <span>04</span>
              <div>
                <h3>Reproduce and audit</h3>
                <p>
                  Run <code>python -m experiment.train</code> after installing
                  the pinned requirements. Checks cover source hashes, complete
                  seasons, time splits, future-label poisoning, and
                  preprocessing fitted only before the test.
                </p>
                <p className="version">
                  Source {report.source_revision.slice(0, 12)} · Experiment{" "}
                  {report.experiment_fingerprint.slice(0, 12)}
                </p>
              </div>
            </article>
          </div>
        </section>
      </main>
      <footer>
        Football Forecast Lab{" "}
        <span>
          Historical evaluation · {report.model_version} · Data: OpenFootball /
          CC0
        </span>
      </footer>
    </>
  )
}
