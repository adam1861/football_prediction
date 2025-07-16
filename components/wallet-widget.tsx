"use client"

import { useState } from "react"
import { Wallet, Plus, Minus, TrendingUp, History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function WalletWidget() {
  const [balance] = useState(1250.0)
  const [recentTransactions] = useState([
    { id: 1, type: "win", amount: 45.5, description: "Man City vs Arsenal", date: "2024-01-19" },
    { id: 2, type: "bet", amount: -20.0, description: "Liverpool vs Chelsea", date: "2024-01-19" },
    { id: 3, type: "deposit", amount: 100.0, description: "Card deposit", date: "2024-01-18" },
  ])

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "win":
        return <TrendingUp className="h-4 w-4 text-green-500" />
      case "bet":
        return <Minus className="h-4 w-4 text-red-500" />
      case "deposit":
        return <Plus className="h-4 w-4 text-blue-500" />
      default:
        return <History className="h-4 w-4" />
    }
  }

  return (
    <div className="space-y-4">
      {/* Balance Card */}
      <Card className="bg-gradient-to-br from-[#0B3D0B] to-[#0F4A0F] text-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5" />
            Wallet Balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold mb-4">${balance.toFixed(2)}</div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="sm" className="bg-[#D4AF37] hover:bg-[#B8941F] text-white">
              <Plus className="h-4 w-4 mr-1" />
              Deposit
            </Button>
            <Button variant="outline" size="sm" className="border-white text-white hover:bg-white hover:text-[#0B3D0B]">
              <Minus className="h-4 w-4 mr-1" />
              Withdraw
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[#0B3D0B] dark:text-white">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentTransactions.map((transaction) => (
              <div
                key={transaction.id}
                className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-700"
              >
                <div className="flex items-center gap-3">
                  {getTransactionIcon(transaction.type)}
                  <div>
                    <div className="text-sm font-medium">{transaction.description}</div>
                    <div className="text-xs text-slate-500">{transaction.date}</div>
                  </div>
                </div>
                <div className={`text-sm font-medium ${transaction.amount > 0 ? "text-green-600" : "text-red-600"}`}>
                  {transaction.amount > 0 ? "+" : ""}${Math.abs(transaction.amount).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
          <Button variant="outline" size="sm" className="w-full mt-4">
            <History className="h-4 w-4 mr-2" />
            View All Transactions
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
