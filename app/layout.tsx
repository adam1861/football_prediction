import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Football Forecast Lab | Premier League backtest",
  description:
    "A reproducible three-outcome football experiment: historical frequencies versus Elo and form logistic regression, evaluated on a held-out season.",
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
