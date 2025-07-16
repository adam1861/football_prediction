"use client"

import { useState, useEffect } from "react"
import { TrendingUp, TrendingDown, Activity } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export function LiveOdds() {
  const [lastUpdate, setLastUpdate] = useState(new Date())

  const liveMatches = [
    {
      id: 1,
      homeTeam: "Tottenham",
      awayTeam: "Newcastle",
      score: "1-0",
      minute: 67,
      odds: { home: 1.45, draw: 4.2, away: 6.8 },
      trend: { home: "down", draw: "up", away: "up" },
    },
    {
      id: 2,
      homeTeam: "Brighton",
      awayTeam: "West Ham",
      score: "2-2",
      minute: 89,
      odds: { home: 2.8, draw: 3.1, away: 2.6 },
      trend: { home: "up", draw: "down", away: "down" },
    },
  ]

  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdate(new Date())
    }, 30000) // Update every 30 seconds

    return () => clearInterval(interval)
  }, [])

  const getTrendIcon = (trend) => {
    if (trend === "up") return <TrendingUp className="h-3 w-3 text-green-500" />
    if (trend === "down") return <TrendingDown className="h-3 w-3 text-red-500" />
    return null
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#0B3D0B] dark:text-white">
            <Activity className="h-5 w-5" />
            Live Odds Ticker
          </div>
          <Badge variant="outline" className="text-xs">
            Updated {lastUpdate.toLocaleTimeString()}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {liveMatches.map((match) => (
            <div
              key={match.id}
              className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700 rounded-lg"
            >
              <div className="flex items-center gap-4">
                <div className="text-sm">
                  <div className="font-medium">
                    {match.homeTeam} vs {match.awayTeam}
                  </div>
                  <div className="text-slate-500 text-xs">
                    {match.score} • {match.minute}'
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-sm">
                  <span>{match.odds.home}</span>
                  {getTrendIcon(match.trend.home)}
                </div>
                <div className="flex items-center gap-1 text-sm">
                  <span>{match.odds.draw}</span>
                  {getTrendIcon(match.trend.draw)}
                </div>
                <div className="flex items-center gap-1 text-sm">
                  <span>{match.odds.away}</span>
                  {getTrendIcon(match.trend.away)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
