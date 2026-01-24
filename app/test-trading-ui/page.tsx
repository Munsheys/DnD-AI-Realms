"use client";

import { useState } from "react";
import { MerchantTradeModal } from "@/components/MerchantTradeModal";
import { WorldEntity, NPCData, ItemData } from "@/lib/types/entity";

export default function TestTradingUIPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [playerGold, setPlayerGold] = useState(100);

  // Mock merchant data
  const mockMerchant: WorldEntity & { data: NPCData } = {
    id: "npc-merchant-test",
    name: "Merchant Bob",
    type: "npc",
    description: "A friendly traveling merchant",
    createdAt: Date.now(),
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: Date.now(),
    data: {
      relationship: "neutral",
      isAlive: true,
      locationId: "scene-test",
      occupation: "merchant",
      race: "human",
      class: "fighter",
      level: 1,
      backstory: "A traveling merchant",
      background: { type: "guild artisan", name: "Merchant", narrative: "Test" },
      affinity: {},
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 14 },
      baseStats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 14 },
      hp: 8,
      maxHp: 8,
      hitDieType: 8,
      xp: 0,
      gold: 500,
      skills: ["persuasion"],
      spellSlots: {},
      restState: { 
        shortRestsAvailable: 2,
        lastLongRest: Date.now(),
        weaponActionCooldowns: {},
        spellSlots: {},
        hitDiceRemaining: 1
      },
      resourcesId: "res-merchant",
      inventoryId: "inv-merchant",
      equippedSlots: {},
      equippedIds: [],
      knownSpellIds: []
    }
  };

  // Mock merchant inventory items
  const mockInventory: WorldEntity[] = [
    {
      id: "item-healing-potion",
      name: "Healing Potion",
      type: "item",
      description: "Restores 2d4+2 HP when consumed",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        itemType: "consumable",
        rarity: "common",
        weight: 0.5,
        cost: 50,
        equipped: false,
        charges: 1,
        maxCharges: 1
      } as ItemData
    },
    {
      id: "item-longsword",
      name: "Longsword",
      type: "weapon",
      description: "A versatile martial weapon",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        itemType: "weapon",
        weaponType: "martial",
        weaponRange: "melee",
        damage: "1d8",
        damageType: "slashing",
        properties: ["versatile"],
        rarity: "common",
        weight: 3,
        cost: 15,
        equipped: false
      }
    },
    {
      id: "item-leather-armor",
      name: "Leather Armor",
      type: "armor",
      description: "Light armor made from tanned leather",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        itemType: "armor",
        armorType: "light",
        ac: 11,
        stealthDisadvantage: false,
        rarity: "common",
        weight: 10,
        cost: 10,
        equipped: false
      }
    },
    {
      id: "item-rope",
      name: "Rope (50 ft)",
      type: "item",
      description: "Hempen rope, useful for climbing",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        itemType: "tool",
        rarity: "common",
        weight: 10,
        cost: 1,
        equipped: false
      } as ItemData
    },
    {
      id: "item-greater-healing-potion",
      name: "Greater Healing Potion",
      type: "item",
      description: "Restores 4d4+4 HP when consumed",
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        itemType: "consumable",
        rarity: "uncommon",
        weight: 0.5,
        cost: 100,
        equipped: false,
        charges: 1,
        maxCharges: 1
      } as ItemData
    }
  ];

  const handleBuy = (itemId: string, itemName: string) => {
    const item = mockInventory.find(i => i.id === itemId);
    if (item) {
      const cost = (item.data as ItemData).cost || 0;
      setPlayerGold(prev => prev - cost);
      alert(`Purchased ${itemName} for ${cost} gold!\n\nIn the real game, this would:\n- Send a chat message\n- Execute the transaction\n- Update your inventory`);
    }
  };

  const handleSell = (itemId: string, itemName: string) => {
    alert(`Sell functionality coming soon!\n\nFor now, use chat: "I want to sell ${itemName}"`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-amber-100 mb-2">
            Trading System UI Test
          </h1>
          <p className="text-slate-400">
            Test the merchant trading modal with mock data
          </p>
        </div>

        {/* Player Info Card */}
        <div className="bg-slate-800/50 rounded-xl p-6 mb-6 border border-slate-700/50">
          <h2 className="text-xl font-semibold text-slate-100 mb-4">Player Info</h2>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-900/50 rounded-lg">
              <span className="text-amber-400 text-2xl">💰</span>
              <span className="text-2xl font-bold text-amber-100">{playerGold}</span>
              <span className="text-slate-400">gold</span>
            </div>
            <button
              onClick={() => setPlayerGold(100)}
              className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-200 transition-colors"
            >
              Reset Gold
            </button>
          </div>
        </div>

        {/* Merchant Card */}
        <div className="bg-gradient-to-br from-amber-900/20 to-orange-900/20 rounded-xl p-6 border border-amber-700/30">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-3xl">
              🛒
            </div>
            <div>
              <h2 className="text-2xl font-bold text-amber-100">{mockMerchant.name}</h2>
              <p className="text-amber-200/70 capitalize">{mockMerchant.data.occupation}</p>
            </div>
          </div>
          
          <p className="text-slate-300 mb-6">{mockMerchant.description}</p>

          <button
            onClick={() => setIsModalOpen(true)}
            className="w-full px-6 py-4 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 rounded-xl font-bold text-white text-lg shadow-lg hover:shadow-amber-500/50 transition-all"
          >
            Open Trading Modal
          </button>
        </div>

        {/* Instructions */}
        <div className="mt-8 bg-slate-800/30 rounded-xl p-6 border border-slate-700/30">
          <h3 className="text-lg font-semibold text-slate-100 mb-3">📋 Test Instructions</h3>
          <ul className="space-y-2 text-slate-300">
            <li>• Click "Open Trading Modal" to see the UI</li>
            <li>• Try buying items with different gold amounts</li>
            <li>• Notice how the "Buy" button disables when you can't afford an item</li>
            <li>• Check the premium design with glassmorphism effects</li>
            <li>• Test the Buy/Sell tab switching</li>
          </ul>
        </div>

        {/* Features List */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-green-900/20 rounded-lg p-4 border border-green-700/30">
            <h4 className="font-semibold text-green-100 mb-2">✅ Implemented</h4>
            <ul className="text-sm text-green-200/80 space-y-1">
              <li>• Buy tab with item listings</li>
              <li>• Gold validation</li>
              <li>• Rarity badges</li>
              <li>• Premium UI design</li>
              <li>• Responsive layout</li>
            </ul>
          </div>
          <div className="bg-blue-900/20 rounded-lg p-4 border border-blue-700/30">
            <h4 className="font-semibold text-blue-100 mb-2">🔄 In Real Game</h4>
            <ul className="text-sm text-blue-200/80 space-y-1">
              <li>• Actual transaction execution</li>
              <li>• Inventory updates</li>
              <li>• Persuasion roll integration</li>
              <li>• Sell tab functionality</li>
              <li>• Chat integration</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Trading Modal */}
      <MerchantTradeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        merchant={mockMerchant}
        merchantInventory={mockInventory}
        playerGold={playerGold}
        onBuyItem={handleBuy}
        onSellItem={handleSell}
      />
    </div>
  );
}
