import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Football Forecast Lab | Match Predictor",
  description:
    "Choose home and away teams for model-generated football probabilities, with dated team form, source freshness checks and honest backtest results.",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
