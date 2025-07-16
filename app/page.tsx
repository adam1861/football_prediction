"use client"

import { useState } from "react"
import { Header } from "@/components/header"
import { PredictionsDashboard } from "@/components/predictions-dashboard"
import { LiveOdds } from "@/components/live-odds"
import { BettingSlip } from "@/components/betting-slip"
import { WalletWidget } from "@/components/wallet-widget"

export default function HomePage() {
  const [activeTab, setActiveTab] = useState("predictions")
  const [bettingSlipOpen, setBettingSlipOpen] = useState(false)
  const [selectedBets, setSelectedBets] = useState([])

  const addToBettingSlip = (bet) => {
    setSelectedBets((prev) => [...prev, bet])
    setBettingSlipOpen(true)
  }

  const removeBet = (betId) => {
    setSelectedBets((prev) => prev.filter((bet) => bet.id !== betId))
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="container mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 space-y-6">
            <LiveOdds />

            {activeTab === "predictions" && <PredictionsDashboard onAddBet={addToBettingSlip} />}

            {activeTab === "live-odds" && (
              <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-lg">
                <h2 className="text-2xl font-bold text-[#0B3D0B] dark:text-white mb-4">Live Betting Markets</h2>
                <p className="text-slate-600 dark:text-slate-300">Live betting interface coming soon...</p>
              </div>
            )}

            {activeTab === "my-bets" && (
              <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-lg">
                <h2 className="text-2xl font-bold text-[#0B3D0B] dark:text-white mb-4">My Betting History</h2>
                <p className="text-slate-600 dark:text-slate-300">Betting history interface coming soon...</p>
              </div>
            )}
          </div>

          <div className="lg:w-80 space-y-6">
            <WalletWidget />
          </div>
        </div>
      </main>

      <BettingSlip
        isOpen={bettingSlipOpen}
        onClose={() => setBettingSlipOpen(false)}
        bets={selectedBets}
        onRemoveBet={removeBet}
      />
    </div>
  )
}
