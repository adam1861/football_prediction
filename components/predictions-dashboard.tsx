"use client"

import { useState } from "react"

type Prediction = {
  date: string
  home: string
  away: string
  outcome: string
  prediction: string
  home_goals: number
  away_goals: number
  model_version: string
  probabilities: Record<string, number>
  baseline_probabilities: Record<string, number>
}
const outcomes = [
  { key: "H", label: "Home win" },
  { key: "D", label: "Draw" },
  { key: "A", label: "Away win" },
]
const PAGE_SIZE = 12

export function PredictionsDashboard({
  predictions,
}: {
  predictions: Prediction[]
}) {
  const [query, setQuery] = useState("")
  const [outcome, setOutcome] = useState("")
  const [page, setPage] = useState(0)
  const filtered = predictions.filter(
    (m) =>
      `${m.home} ${m.away}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (!outcome || m.outcome === outcome),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const visible = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <section id="backtest" aria-labelledby="explorer-title" className="section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Inspect the evidence</p>
          <h2 id="explorer-title">Historical backtest explorer</h2>
        </div>
        <span className="pill">2023–24 · {predictions.length} matches</span>
      </div>
      <p className="muted">
        Probabilities were reconstructed from information on earlier dates.
        Final scores below are observed results, revealed here for evaluation.
        These are historical backtest predictions.
      </p>
      <div className="controls">
        <label>
          Search a team
          <input
            type="search"
            value={query}
            placeholder="e.g. Arsenal"
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(0)
            }}
          />
        </label>
        <label>
          Observed outcome
          <select
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value)
              setPage(0)
            }}
          >
            <option value="">All outcomes</option>
            {outcomes.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <p className="muted" role="status">
          {filtered.length} matches found
        </p>
      </div>
      <div className="prediction-grid">
        {visible.map((m) => (
          <article className="match-card" key={`${m.date}-${m.home}-${m.away}`}>
            <div className="match-meta">
              <span className="backtest-label">BACKTEST</span>
              <time dateTime={m.date}>{m.date}</time>
            </div>
            <h3>
              {m.home}
              <span className="versus">vs</span>
              {m.away}
            </h3>
            <div className="probabilities">
              {outcomes.map((o) => (
                <div key={o.key} className="probability">
                  <div>
                    <span>{o.label}</span>
                    <strong>
                      {(m.probabilities[o.key] * 100).toFixed(1)}%
                    </strong>
                  </div>
                  <meter
                    min="0"
                    max="1"
                    value={m.probabilities[o.key]}
                    aria-label={`${o.label} probability`}
                  />
                </div>
              ))}
            </div>
            <p className="match-result">
              Observed:{" "}
              <strong>
                {m.home_goals}–{m.away_goals}
              </strong>{" "}
              · {outcomes.find((o) => o.key === m.outcome)?.label}
            </p>
            <details>
              <summary>Compare with baseline</summary>
              <p className="muted">
                Historical frequencies, fixed before the test season.
              </p>
              {outcomes.map((o) => (
                <p className="baseline-line" key={o.key}>
                  {o.label}
                  <span>
                    {(m.baseline_probabilities[o.key] * 100).toFixed(1)}%
                  </span>
                </p>
              ))}
            </details>
            <p className="version">{m.model_version}</p>
          </article>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="empty">No matches match these filters.</p>
      ) : null}
      <div className="pagination">
        <button disabled={current === 0} onClick={() => setPage(current - 1)}>
          ← Previous
        </button>
        <span>
          Page {current + 1} of {pages}
        </span>
        <button
          disabled={current + 1 >= pages}
          onClick={() => setPage(current + 1)}
        >
          Next →
        </button>
      </div>
    </section>
  )
}
