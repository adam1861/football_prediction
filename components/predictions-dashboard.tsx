"use client"

import { useState } from "react"
import { Search, RefreshCw, TrendingUp, Target } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"

interface PredictionsDashboardProps {
  onAddBet: (bet: any) => void
}

export function PredictionsDashboard({ onAddBet }: PredictionsDashboardProps) {
  const [isGenerating, setIsGenerating] = useState(false)
  const [selectedLeague, setSelectedLeague] = useState("premier-league")

  const predictions = [
    {
      id: 1,
      homeTeam: "Manchester City",
      awayTeam: "Arsenal",
      homeScore: 2,
      awayScore: 1,
      homeWinProb: 65,
      drawProb: 20,
      awayWinProb: 15,
      confidence: 85,
      odds: { home: 1.8, draw: 3.2, away: 4.5 },
      league: "Premier League",
      date: "2024-01-20",
      time: "15:00",
    },
    {
      id: 2,
      homeTeam: "Liverpool",
      awayTeam: "Chelsea",
      homeScore: 1,
      awayScore: 1,
      homeWinProb: 45,
      drawProb: 35,
      awayWinProb: 20,
      confidence: 78,
      odds: { home: 2.1, draw: 2.8, away: 3.9 },
      league: "Premier League",
      date: "2024-01-20",
      time: "17:30",
    },
    {
      id: 3,
      homeTeam: "Barcelona",
      awayTeam: "Real Madrid",
      homeScore: 2,
      awayScore: 2,
      homeWinProb: 40,
      drawProb: 30,
      awayWinProb: 30,
      confidence: 72,
      odds: { home: 2.3, draw: 3.1, away: 2.9 },
      league: "La Liga",
      date: "2024-01-21",
      time: "20:00",
    },
  ]

  const generateNewPredictions = async () => {
    setIsGenerating(true)
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 2000))
    setIsGenerating(false)
  }

  const handleAddBet = (prediction, betType, odds) => {
    const bet = {
      id: `${prediction.id}-${betType}`,
      matchId: prediction.id,
      homeTeam: prediction.homeTeam,
      awayTeam: prediction.awayTeam,
      betType,
      odds,
      stake: 0,
    }
    onAddBet(bet)
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#0B3D0B] dark:text-white">
            <Target className="h-5 w-5" />
            AI Predictions Dashboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4">
            <Select value={selectedLeague} onValueChange={setSelectedLeague}>
              <SelectTrigger className="md:w-48">
                <SelectValue placeholder="Select League" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="premier-league">🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League</SelectItem>
                <SelectItem value="la-liga">🇪🇸 La Liga</SelectItem>
                <SelectItem value="bundesliga">🇩🇪 Bundesliga</SelectItem>
                <SelectItem value="serie-a">🇮🇹 Serie A</SelectItem>
                <SelectItem value="ligue-1">🇫🇷 Ligue 1</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Search teams..." className="pl-10" />
            </div>

            <Button
              onClick={generateNewPredictions}
              disabled={isGenerating}
              className="bg-[#D4AF37] hover:bg-[#B8941F] text-white"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Generate New
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Predictions Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {predictions.map((prediction) => (
          <Card key={prediction.id} className="hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-xs">
                  {prediction.league}
                </Badge>
                <div className="flex items-center gap-1 text-xs text-slate-500">
                  <Target className="h-3 w-3" />
                  {prediction.confidence}% confidence
                </div>
              </div>
              <div className="text-sm text-slate-500">
                {prediction.date} • {prediction.time}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Match Header */}
              <div className="text-center">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium">{prediction.homeTeam}</div>
                  <div className="text-2xl font-bold text-[#0B3D0B] dark:text-white">
                    {prediction.homeScore} - {prediction.awayScore}
                  </div>
                  <div className="text-sm font-medium">{prediction.awayTeam}</div>
                </div>
              </div>

              {/* Probability Bars */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span>Home Win</span>
                  <span>{prediction.homeWinProb}%</span>
                </div>
                <Progress value={prediction.homeWinProb} className="h-2" />

                <div className="flex justify-between text-xs">
                  <span>Draw</span>
                  <span>{prediction.drawProb}%</span>
                </div>
                <Progress value={prediction.drawProb} className="h-2" />

                <div className="flex justify-between text-xs">
                  <span>Away Win</span>
                  <span>{prediction.awayWinProb}%</span>
                </div>
                <Progress value={prediction.awayWinProb} className="h-2" />
              </div>

              {/* Betting Options */}
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddBet(prediction, "home", prediction.odds.home)}
                  className="text-xs hover:bg-[#0B3D0B] hover:text-white"
                >
                  1<br />
                  {prediction.odds.home}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddBet(prediction, "draw", prediction.odds.draw)}
                  className="text-xs hover:bg-[#0B3D0B] hover:text-white"
                >
                  X<br />
                  {prediction.odds.draw}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddBet(prediction, "away", prediction.odds.away)}
                  className="text-xs hover:bg-[#0B3D0B] hover:text-white"
                >
                  2<br />
                  {prediction.odds.away}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
