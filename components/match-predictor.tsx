"use client"

import { useEffect, useState } from "react"

type Outcome = "H" | "D" | "A"
type Matchup = {
  home: string
  away: string
  probabilities: Record<Outcome, number>
}
type Snapshot = {
  model_version: string
  snapshot_date: string
  data_through: string
  model_fit_through: string
  season: string
  source_age_days: number
  max_age_days: number
  warnings: string[]
  teams: Record<
    string,
    {
      elo: number
      points: number
      goal_difference: number
      last_match: string | null
    }
  >
}
const outcomes: { key: Outcome; label: string }[] = [
  { key: "H", label: "Home win" },
  { key: "D", label: "Draw" },
  { key: "A", label: "Away win" },
]

export function MatchPredictor({ snapshot }: { snapshot: Snapshot }) {
  const teams = Object.keys(snapshot.teams)
  const [selection, setSelection] = useState({ home: "", away: "" })
  const [result, setResult] = useState<Matchup | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [age, setAge] = useState(snapshot.source_age_days)
  useEffect(() => {
    // Recheck the date in the browser: an old deployment must not retain a
    // "fresh" badge merely because its build-time snapshot once was fresh.
    const today = new Date().toISOString().slice(0, 10)
    setAge(
      Math.max(
        0,
        Math.floor(
          (Date.parse(today) - Date.parse(snapshot.data_through)) / 86400000,
        ),
      ),
    )
  }, [snapshot.data_through])
  const stale = age > snapshot.max_age_days
  const favored = result
    ? outcomes.reduce((best, item) =>
        result.probabilities[item.key] > result.probabilities[best.key]
          ? item
          : best,
      )
    : null

  function change(home: string, away: string) {
    setSelection({ home, away })
    setResult(null)
    setError("")
  }

  return (
    <section
      id="predict"
      className="section predictor"
      aria-labelledby="predict-title"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">Try the model</p>
          <h2 id="predict-title">Choose your match</h2>
        </div>
        <span className="pill">Premier League · {snapshot.season} clubs</span>
      </div>
      <p className="muted">
        Choose a home and away team to calculate the three outcome probabilities
        from the model’s exported Elo and recent-form snapshot. Any pairing is a
        hypothetical match; no fixture date is assumed.
      </p>
      <div className={stale ? "data-notice stale" : "data-notice"} role="note">
        <strong>
          {stale ? "Source data is delayed" : "Dated model snapshot"}
        </strong>
        <p>
          Latest published result:{" "}
          <time dateTime={snapshot.data_through}>{snapshot.data_through}</time>{" "}
          · Snapshot refreshed:{" "}
          <time dateTime={snapshot.snapshot_date}>
            {snapshot.snapshot_date}
          </time>
        </p>
        {stale ? (
          <p>
            The latest result is {age} days old. These are dated scenario
            estimates, not current match forecasts. Refreshing the pipeline
            cannot fill results the source has not published.
          </p>
        ) : (
          <p>
            Uses published results strictly before the snapshot date, with no
            live lineup or injury data.
          </p>
        )}
        {snapshot.warnings.some((w) => w.includes("past-dated")) ? (
          <p>
            Some past-dated fixtures have no published result, so team form may
            be incomplete.
          </p>
        ) : null}
      </div>
      <form
        className="match-form"
        onSubmit={async (event) => {
          event.preventDefault()
          if (
            !selection.home ||
            !selection.away ||
            selection.home === selection.away
          ) {
            setError("Choose two different teams.")
            return
          }
          setError("")
          setResult(null)
          setLoading(true)
          try {
            const query = new URLSearchParams(selection)
            const response = await fetch(`/api/predict?${query}`)
            const prediction = await response.json()
            if (!response.ok)
              throw new Error(
                prediction.error || "Prediction unavailable. Please try again.",
              )
            setResult(prediction)
          } catch (reason) {
            setError(
              reason instanceof Error
                ? reason.message
                : "Could not load the prediction. Please try again.",
            )
          } finally {
            setLoading(false)
          }
        }}
      >
        <label>
          Home team
          <select
            required
            disabled={loading}
            value={selection.home}
            onChange={(event) =>
              change(
                event.target.value,
                selection.away === event.target.value ? "" : selection.away,
              )
            }
          >
            <option value="" disabled>
              Select home team
            </option>
            {teams.map((team) => (
              <option key={team} value={team}>
                {team}
              </option>
            ))}
          </select>
        </label>
        <button
          className="swap-teams"
          type="button"
          aria-label="Swap home and away teams"
          disabled={loading || !selection.home || !selection.away}
          onClick={() => change(selection.away, selection.home)}
        >
          ⇄
        </button>
        <label>
          Away team
          <select
            required
            disabled={loading}
            value={selection.away}
            onChange={(event) => change(selection.home, event.target.value)}
          >
            <option value="" disabled>
              Select away team
            </option>
            {teams.map((team) => (
              <option
                key={team}
                value={team}
                disabled={team === selection.home}
              >
                {team}
              </option>
            ))}
          </select>
        </label>
        <button className="predict-button" type="submit" disabled={loading}>
          {loading ? "Loading prediction…" : "Predict match →"}
        </button>
      </form>
      {error ? (
        <p role="alert" className="predict-error">
          {error}
        </p>
      ) : null}
      <div aria-live="polite" aria-atomic="true">
        {result && favored ? (
          <article className="prediction-result">
            <p className="eyebrow">
              {stale ? "Dated scenario estimate" : "Model prediction"}
            </p>
            <h3>
              {result.home} <span className="muted">vs</span> {result.away}
            </h3>
            <p className="favored-outcome">
              Most likely:{" "}
              <strong>
                {favored.key === "H"
                  ? result.home + " win"
                  : favored.key === "A"
                    ? result.away + " win"
                    : "Draw"}
              </strong>
            </p>
            <div className="outcome-grid">
              {outcomes.map((outcome) => (
                <div
                  className={
                    outcome.key === favored.key ? "outcome favored" : "outcome"
                  }
                  key={outcome.key}
                >
                  <span>{outcome.label}</span>
                  <strong>
                    {(100 * result.probabilities[outcome.key]).toFixed(1)}%
                  </strong>
                  <meter
                    min="0"
                    max="1"
                    value={result.probabilities[outcome.key]}
                    aria-label={`${outcome.label} model probability`}
                  />
                </div>
              ))}
            </div>
            <details className="prediction-explanation">
              <summary>What went into this prediction?</summary>
              <div className="table-wrap">
                <table>
                  <caption>
                    Team state after published results through{" "}
                    {snapshot.data_through}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Feature</th>
                      <th scope="col">{result.home}</th>
                      <th scope="col">{result.away}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Elo rating</th>
                      <td>{snapshot.teams[result.home].elo.toFixed(0)}</td>
                      <td>{snapshot.teams[result.away].elo.toFixed(0)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Last-five average points</th>
                      <td>{snapshot.teams[result.home].points.toFixed(2)}</td>
                      <td>{snapshot.teams[result.away].points.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Last-five average goal difference</th>
                      <td>
                        {snapshot.teams[result.home].goal_difference.toFixed(2)}
                      </td>
                      <td>
                        {snapshot.teams[result.away].goal_difference.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>
            <p className="small muted">
              Model {snapshot.model_version} · Coefficients fitted through{" "}
              {snapshot.model_fit_through} · Results through{" "}
              {snapshot.data_through}. Probabilities express uncertainty, not a
              predicted score or a guarantee. Display rounding may not sum to
              exactly 100%.
            </p>
          </article>
        ) : (
          <p className="predictor-empty">
            Select two teams and press “Predict match” to see home-win, draw,
            and away-win probabilities.
          </p>
        )}
      </div>
    </section>
  )
}
