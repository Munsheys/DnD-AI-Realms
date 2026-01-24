"use client";

import { useState } from "react";
import { WorldEntity, NPCData, ItemData, isItemEntity } from "@/lib/types/entity";
import { X, Coins, ShoppingCart, TrendingUp } from "lucide-react";

interface MerchantTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  merchant: WorldEntity & { data: NPCData };
  merchantInventory: WorldEntity[];
  playerGold: number;
  onBuyItem: (itemId: string, itemName: string) => void;
  onSellItem: (itemId: string, itemName: string) => void;
}

export function MerchantTradeModal({
  isOpen,
  onClose,
  merchant,
  merchantInventory,
  playerGold,
  onBuyItem,
  onSellItem
}: MerchantTradeModalProps) {
  const [activeTab, setActiveTab] = useState<"buy" | "sell">("buy");

  if (!isOpen) return null;

  const merchantData = merchant.data as NPCData;
  const merchantName = merchant.name || "Merchant";
  const merchantOccupation = merchantData.occupation || "merchant";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-2xl shadow-2xl border border-slate-700/50 overflow-hidden">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-amber-900/30 to-orange-900/30 border-b border-amber-700/30 p-6">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 transition-colors"
          >
            <X className="w-5 h-5 text-slate-300" />
          </button>
          
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg">
              <ShoppingCart className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-amber-100">{merchantName}</h2>
              <p className="text-amber-200/70 capitalize">{merchantOccupation}</p>
            </div>
          </div>

          {/* Player Gold */}
          <div className="mt-4 flex items-center gap-2 px-4 py-2 bg-slate-800/50 rounded-lg w-fit">
            <Coins className="w-5 h-5 text-amber-400" />
            <span className="text-lg font-semibold text-amber-100">{playerGold}</span>
            <span className="text-sm text-amber-200/70">gold</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-700/50">
          <button
            onClick={() => setActiveTab("buy")}
            className={`flex-1 px-6 py-4 font-semibold transition-all ${
              activeTab === "buy"
                ? "bg-gradient-to-b from-amber-900/40 to-transparent text-amber-100 border-b-2 border-amber-500"
                : "text-slate-400 hover:text-slate-300 hover:bg-slate-800/30"
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <ShoppingCart className="w-5 h-5" />
              Buy Items
            </div>
          </button>
          <button
            onClick={() => setActiveTab("sell")}
            className={`flex-1 px-6 py-4 font-semibold transition-all ${
              activeTab === "sell"
                ? "bg-gradient-to-b from-green-900/40 to-transparent text-green-100 border-b-2 border-green-500"
                : "text-slate-400 hover:text-slate-300 hover:bg-slate-800/30"
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Sell Items
            </div>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {activeTab === "buy" ? (
            <div className="space-y-3">
              {merchantInventory.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <ShoppingCart className="w-16 h-16 mx-auto mb-4 opacity-30" />
                  <p>The {merchantOccupation} has nothing to sell right now.</p>
                </div>
              ) : (
                merchantInventory.map((item) => {
                  if (!isItemEntity(item)) return null;
                  const itemData = item.data as ItemData;
                  const price = itemData.cost || 50;
                  const canAfford = playerGold >= price;

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 bg-slate-800/40 rounded-lg border border-slate-700/30 hover:border-amber-500/30 transition-all group"
                    >
                      <div className="flex-1">
                        <h3 className="font-semibold text-slate-100 group-hover:text-amber-100 transition-colors">
                          {item.name}
                        </h3>
                        <p className="text-sm text-slate-400 mt-1">{item.description}</p>
                        <div className="flex items-center gap-4 mt-2">
                          <span className="text-xs px-2 py-1 bg-slate-700/50 rounded text-slate-300 capitalize">
                            {itemData.rarity}
                          </span>
                          {itemData.weight && (
                            <span className="text-xs text-slate-400">{itemData.weight} lbs</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="flex items-center gap-1 text-amber-400 font-bold">
                            <Coins className="w-4 h-4" />
                            {price}
                          </div>
                          {!canAfford && (
                            <span className="text-xs text-red-400">Not enough gold</span>
                          )}
                        </div>
                        <button
                          onClick={() => onBuyItem(item.id, item.name)}
                          disabled={!canAfford}
                          className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                            canAfford
                              ? "bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white shadow-lg hover:shadow-amber-500/50"
                              : "bg-slate-700/50 text-slate-500 cursor-not-allowed"
                          }`}
                        >
                          Buy
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400">
              <TrendingUp className="w-16 h-16 mx-auto mb-4 opacity-30" />
              <p>Selling items will be available soon.</p>
              <p className="text-sm mt-2">Use the chat to sell items: "I want to sell my longsword"</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-700/50 p-4 bg-slate-900/50">
          <p className="text-sm text-slate-400 text-center">
            💡 Tip: You can also trade by typing in chat: "I want to buy a healing potion"
          </p>
        </div>
      </div>
    </div>
  );
}
