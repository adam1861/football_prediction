"use client"

import { useState } from "react"
import { Trash2, Calculator } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

interface BettingSlipProps {
  isOpen: boolean
  onClose: () => void
  bets: any[]
  onRemoveBet: (betId: string) => void
}

export function BettingSlip({ isOpen, onClose, bets, onRemoveBet }: BettingSlipProps) {
  const [stakes, setStakes] = useState<Record<string, number>>({})

  const updateStake = (betId: string, stake: number) => {
    setStakes((prev) => ({ ...prev, [betId]: stake }))
  }

  const getTotalStake = () => {
    return Object.values(stakes).reduce((sum, stake) => sum + (stake || 0), 0)
  }

  const getTotalPayout = () => {
    return bets.reduce((total, bet) => {
      const stake = stakes[bet.id] || 0
      return total + stake * bet.odds
    }, 0)
  }

  const getBetTypeLabel = (betType: string) => {
    switch (betType) {
      case "home":
        return "1"
      case "draw":
        return "X"
      case "away":
        return "2"
      default:
        return betType
    }
  }

  const placeBets = () => {
    // Handle bet placement
    console.log(
      "Placing bets:",
      bets.map((bet) => ({
        ...bet,
        stake: stakes[bet.id] || 0,
      })),
    )
    onClose()
  }

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="w-full sm:w-96">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-[#0B3D0B] dark:text-white">
            <Calculator className="h-5 w-5" />
            Betting Slip
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-4">
          {bets.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Calculator className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No bets selected</p>
              <p className="text-sm">Add predictions to your betting slip</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {bets.map((bet) => (
                  <Card key={bet.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="text-sm font-medium">
                            {bet.homeTeam} vs {bet.awayTeam}
                          </div>
                          <div className="text-xs text-slate-500">
                            {getBetTypeLabel(bet.betType)} @ {bet.odds}
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => onRemoveBet(bet.id)} className="h-6 w-6">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>

                      <div className="space-y-2">
                        <Input
                          type="number"
                          placeholder="Stake ($)"
                          value={stakes[bet.id] || ""}
                          onChange={(e) => updateStake(bet.id, Number.parseFloat(e.target.value) || 0)}
                          className="text-sm"
                        />
                        {stakes[bet.id] && (
                          <div className="text-xs text-slate-500">
                            Potential payout: ${(stakes[bet.id] * bet.odds).toFixed(2)}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Card className="bg-[#0B3D0B] text-white">
                <CardContent className="p-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Total Stake:</span>
                      <span>${getTotalStake().toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Potential Payout:</span>
                      <span>${getTotalPayout().toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-green-300">
                      <span>Potential Profit:</span>
                      <span>${(getTotalPayout() - getTotalStake()).toFixed(2)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Button
                onClick={placeBets}
                disabled={getTotalStake() === 0}
                className="w-full bg-[#D4AF37] hover:bg-[#B8941F] text-white"
              >
                Place Bet${getTotalStake() > 0 ? ` ($${getTotalStake().toFixed(2)})` : ""}
              </Button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
