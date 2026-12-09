import report from "@/reports/experiment.json"

export const dynamic = "force-static"

export function GET() {
  return Response.json(report)
}
