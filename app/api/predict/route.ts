import snapshot from "@/reports/matchups.json"

export const dynamic = "force-dynamic"

export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const home = params.get("home")
  const away = params.get("away")
  const teams = Object.keys(snapshot.teams)
  if (
    !home ||
    !away ||
    home === away ||
    !teams.includes(home) ||
    !teams.includes(away)
  ) {
    return Response.json(
      {
        error:
          "Choose two different teams from the available Premier League clubs.",
      },
      { status: 400 },
    )
  }
  const prediction = snapshot.predictions.find(
    (m) => m.home === home && m.away === away,
  )
  if (!prediction) {
    return Response.json(
      {
        error:
          "The prediction snapshot is incomplete. Please refresh the data pipeline.",
      },
      { status: 503 },
    )
  }
  const today = new Date().toISOString().slice(0, 10)
  const age = Math.max(
    0,
    Math.floor(
      (Date.parse(today) - Date.parse(snapshot.data_through)) / 86400000,
    ),
  )
  return Response.json(
    {
      ...prediction,
      kind: "hypothetical-match",
      model_version: snapshot.model_version,
      model_fit_through: snapshot.model_fit_through,
      data_through: snapshot.data_through,
      snapshot_date: snapshot.snapshot_date,
      source_age_days: age,
      stale: age > snapshot.max_age_days,
      pipeline_fingerprint: snapshot.pipeline_fingerprint,
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
