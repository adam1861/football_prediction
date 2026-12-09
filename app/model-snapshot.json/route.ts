import snapshot from "@/reports/matchups.json"

export const dynamic = "force-static"

export function GET() {
  return Response.json(snapshot)
}
