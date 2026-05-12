"use client";

import React, { useState } from "react";
import { Coins, X, Check, ArrowRight, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TradeNegotiationProps {
  npcName: string;
  itemName: string;
  basePrice: number;
  currentOffer: number;
  merchantCounter?: number;
  onAccept: () => void;
  onCounter: (amount: number) => void;
  onReject: () => void;
}

export function TradeNegotiation({
  npcName,
  itemName,
  basePrice,
  currentOffer,
  merchantCounter,
  onAccept,
  onCounter,
  onReject
}: TradeNegotiationProps) {
  const [newOffer, setNewOffer] = useState(merchantCounter || basePrice);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-slate-900 border border-indigo-500/30 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
        {/* Header */}
        <div className="bg-indigo-900/20 px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-slate-100 uppercase tracking-wider">Negotiation</h3>
          </div>
          <span className="text-[10px] text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded-full uppercase">
            Phase: Trading
          </span>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          <div className="text-center">
            <p className="text-sm text-slate-400 mb-1">Bargaining with</p>
            <h4 className="text-xl font-bold text-slate-100">{npcName}</h4>
          </div>

          <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4 flex flex-col items-center gap-3">
            <span className="text-xs text-indigo-400 uppercase font-bold tracking-tighter">Current Item</span>
            <div className="text-lg font-medium text-slate-200">{itemName}</div>
            
            <div className="flex items-center gap-8 mt-2">
              <div className="text-center">
                <span className="text-[10px] text-slate-500 uppercase">Your Offer</span>
                <div className="text-xl font-bold text-amber-400">{currentOffer}g</div>
              </div>
              <ArrowRight className="w-5 h-5 text-slate-600" />
              <div className="text-center">
                <span className="text-[10px] text-slate-500 uppercase">Merchant Asks</span>
                <div className="text-xl font-bold text-rose-400">{merchantCounter || basePrice}g</div>
              </div>
            </div>
          </div>

          {/* Interactive Counter */}
          <div className="space-y-3">
            <label className="text-[10px] text-slate-500 uppercase font-bold px-1">Your Counter-Offer</label>
            <div className="relative group">
              <input 
                type="number" 
                value={newOffer}
                onChange={(e) => setNewOffer(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 text-slate-100 rounded-lg py-3 px-4 focus:outline-none focus:border-indigo-500 text-xl font-bold transition-colors"
                placeholder="Enter amount..."
              />
              <Coins className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-amber-500/50 group-focus-within:text-amber-500 transition-colors" />
            </div>
            <p className="text-[10px] text-slate-600 text-center italic">High charisma increases chance of acceptance.</p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-950/50 flex items-center gap-3 border-t border-slate-800">
          <Button 
            variant="ghost" 
            onClick={onReject}
            className="flex-1 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border-transparent hover:border-rose-500/20"
          >
            <X className="w-4 h-4 mr-2" />
            Reject
          </Button>
          
          <Button 
            variant="outline"
            onClick={() => onCounter(newOffer)}
            className="flex-1 bg-slate-900 border-indigo-500/50 text-indigo-400 hover:bg-indigo-500 hover:text-white"
          >
            Counter
          </Button>

          <Button 
            disabled={!merchantCounter && currentOffer < basePrice}
            onClick={onAccept}
            className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20"
          >
            <Check className="w-4 h-4 mr-2" />
            Accept Deal
          </Button>
        </div>
      </div>
    </div>
  );
}
