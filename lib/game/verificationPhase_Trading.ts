/**
 * Trading System Verification Tests
 * Tests buy/sell transactions, inventory management, and price calculations
 */

import { GameState } from "@/lib/types/game";
import { WorldEntity, NPCData, PlayerData, InventoryData, ItemData } from "@/lib/types/entity";
import {
  initiateTrade,
  validateTransaction,
  executeTransaction,
  calculateItemPrice,
  applyPersuasionDiscount,
  getMerchantInventory
} from "./tradingSystem";

export function verifyTradingSystem(): { success: boolean; results: string[] } {
  const results: string[] = [];
  let allPassed = true;

  // Helper to create test game state
  function createTestState(): GameState {
    const healingPotionId = "item-healing-potion";
    const longswordId = "item-longsword";
    const playerInventoryId = "inv-player";
    const merchantInventoryId = "inv-merchant-stock";
    const playerId = "player-1";
    const merchantId = "npc-merchant";

    const state: any = {
      campaignId: "test-campaign",
      sessionId: "test-session",
      phase: "PLAYER_INPUT",
      entities: {
        [playerId]: {
          id: playerId,
          name: "Test Hero",
          type: "player",
          description: "A brave adventurer",
          createdAt: Date.now(),
          createdBy: "system",
          status: "active",
          persistence: "persistent",
          lastModified: Date.now(),
          data: {
            userId: "user-1",
            race: "human",
            class: "fighter",
            level: 1,
            backstory: "Test",
            background: { type: "soldier", name: "Soldier", narrative: "Test" },
            affinity: {},
            stats: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
            baseStats: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
            hp: 12,
            maxHp: 12,
            hitDieType: 10,
            xp: 0,
            gold: 100,
            skills: ["athletics"],
            spellSlots: {},
            restState: { lastRest: Date.now(), resourcesAvailable: true },
            resourcesId: "res-player",
            inventoryId: playerInventoryId,
            equippedSlots: {},
            equippedIds: [],
            knownSpellIds: []
          } as PlayerData
        },
        [merchantId]: {
          id: merchantId,
          name: "Merchant Bob",
          type: "npc",
          description: "A friendly merchant",
          createdAt: Date.now(),
          createdBy: "system",
          status: "active",
          persistence: "persistent",
          lastModified: Date.now(),
          data: {
            relationship: "neutral",
            isAlive: true,
            locationId: "scene-town",
            occupation: "merchant",
            stockInventoryId: merchantInventoryId,
            race: "human",
            class: "fighter",
            level: 1,
            backstory: "Merchant",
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
            restState: { lastRest: Date.now(), resourcesAvailable: true },
            resourcesId: "res-merchant",
            inventoryId: "inv-merchant-personal",
            equippedSlots: {},
            equippedIds: [],
            knownSpellIds: []
          } as NPCData
        },
        [playerInventoryId]: {
          id: playerInventoryId,
          name: "Player Inventory",
          type: "inventory",
          description: "Player's backpack",
          createdAt: Date.now(),
          createdBy: "system",
          status: "active",
          persistence: "persistent",
          lastModified: Date.now(),
          data: {
            ownerId: playerId,
            items: [longswordId],
            capacity: 100,
            currentWeight: 3
          } as InventoryData
        },
        [merchantInventoryId]: {
          id: merchantInventoryId,
          name: "Merchant Stock",
          type: "inventory",
          description: "Merchant's wares",
          createdAt: Date.now(),
          createdBy: "system",
          status: "active",
          persistence: "persistent",
          lastModified: Date.now(),
          data: {
            ownerId: merchantId,
            items: [healingPotionId],
            capacity: 200,
            currentWeight: 1
          } as InventoryData
        },
        [healingPotionId]: {
          id: healingPotionId,
          name: "Healing Potion",
          type: "item",
          description: "Restores 2d4+2 HP",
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
        [longswordId]: {
          id: longswordId,
          name: "Longsword",
          type: "weapon",
          description: "A versatile blade",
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
        }
      }
    };

    return state as GameState;
  }

  // Test 1: Basic Buy Transaction
  try {
    const state = createTestState();
    const playerId = "player-1";
    const merchantId = "npc-merchant";
    const healingPotionId = "item-healing-potion";

    // Initiate trade
    const tradeInit = initiateTrade(state, playerId, merchantId);
    if (!tradeInit.valid) {
      throw new Error(`Trade initiation failed: ${tradeInit.error}`);
    }

    // Validate transaction
    const validation = validateTransaction(state, playerId, merchantId, healingPotionId, 1, "buy", 50);
    if (!validation.valid) {
      throw new Error(`Transaction validation failed: ${validation.error}`);
    }

    // Execute transaction
    const transaction = executeTransaction(state, playerId, merchantId, healingPotionId, 1, "buy", 50);
    if (!transaction.success || !transaction.newState) {
      throw new Error(`Transaction execution failed: ${transaction.message}`);
    }

    // Verify results
    const newState = transaction.newState;
    const player = newState.entities[playerId].data as PlayerData;
    const playerInv = newState.entities[player.inventoryId].data as InventoryData;

    if (player.gold !== 50) {
      throw new Error(`Expected player gold to be 50, got ${player.gold}`);
    }

    if (!playerInv.items.includes(healingPotionId)) {
      throw new Error("Healing potion not in player inventory");
    }

    results.push("✅ Test 1: Basic Buy Transaction - PASSED");
  } catch (error: any) {
    results.push(`❌ Test 1: Basic Buy Transaction - FAILED: ${error.message}`);
    allPassed = false;
  }

  // Test 2: Insufficient Gold
  try {
    const state = createTestState();
    const playerId = "player-1";
    const merchantId = "npc-merchant";
    const healingPotionId = "item-healing-potion";

    // Set player gold to 10
    (state.entities[playerId].data as PlayerData).gold = 10;

    const validation = validateTransaction(state, playerId, merchantId, healingPotionId, 1, "buy", 50);
    if (validation.valid) {
      throw new Error("Transaction should have been rejected due to insufficient gold");
    }

    if (!validation.error?.includes("enough gold")) {
      throw new Error(`Expected 'not enough gold' error, got: ${validation.error}`);
    }

    results.push("✅ Test 2: Insufficient Gold - PASSED");
  } catch (error: any) {
    results.push(`❌ Test 2: Insufficient Gold - FAILED: ${error.message}`);
    allPassed = false;
  }

  // Test 3: Sell Transaction
  try {
    const state = createTestState();
    const playerId = "player-1";
    const merchantId = "npc-merchant";
    const longswordId = "item-longsword";

    const sellPrice = calculateItemPrice(state.entities[longswordId], "sell");
    
    const validation = validateTransaction(state, playerId, merchantId, longswordId, 1, "sell", sellPrice);
    if (!validation.valid) {
      throw new Error(`Sell validation failed: ${validation.error}`);
    }

    const transaction = executeTransaction(state, playerId, merchantId, longswordId, 1, "sell", sellPrice);
    if (!transaction.success || !transaction.newState) {
      throw new Error(`Sell transaction failed: ${transaction.message}`);
    }

    const newState = transaction.newState;
    const player = newState.entities[playerId].data as PlayerData;
    const playerInv = newState.entities[player.inventoryId].data as InventoryData;

    if (player.gold <= 100) {
      throw new Error(`Expected player gold to increase, got ${player.gold}`);
    }

    if (playerInv.items.includes(longswordId)) {
      throw new Error("Longsword should not be in player inventory after selling");
    }

    results.push("✅ Test 3: Sell Transaction - PASSED");
  } catch (error: any) {
    results.push(`❌ Test 3: Sell Transaction - FAILED: ${error.message}`);
    allPassed = false;
  }

  // Test 4: Persuasion Discount
  try {
    const basePrice = 100;
    
    // DC 15 - 10% discount
    const result1 = applyPersuasionDiscount(basePrice, 15);
    if (result1.finalPrice !== 90 || result1.discountPercent !== 10) {
      throw new Error(`DC 15 failed: expected 90 gold (10% off), got ${result1.finalPrice}`);
    }

    // DC 20 - 15% discount
    const result2 = applyPersuasionDiscount(basePrice, 20);
    if (result2.finalPrice !== 85 || result2.discountPercent !== 15) {
      throw new Error(`DC 20 failed: expected 85 gold (15% off), got ${result2.finalPrice}`);
    }

    // DC 25 - 20% discount
    const result3 = applyPersuasionDiscount(basePrice, 25);
    if (result3.finalPrice !== 80 || result3.discountPercent !== 20) {
      throw new Error(`DC 25 failed: expected 80 gold (20% off), got ${result3.finalPrice}`);
    }

    // Below DC 15 - no discount
    const result4 = applyPersuasionDiscount(basePrice, 10);
    if (result4.finalPrice !== 100 || result4.discountPercent !== 0) {
      throw new Error(`Below DC 15 failed: expected 100 gold (no discount), got ${result4.finalPrice}`);
    }

    results.push("✅ Test 4: Persuasion Discount - PASSED");
  } catch (error: any) {
    results.push(`❌ Test 4: Persuasion Discount - FAILED: ${error.message}`);
    allPassed = false;
  }

  // Test 5: Stock Inventory Priority
  try {
    const state = createTestState();
    const merchantId = "npc-merchant";

    const merchantInv = getMerchantInventory(state, merchantId);
    if (!merchantInv) {
      throw new Error("Failed to get merchant inventory");
    }

    if (!merchantInv.isStockInventory) {
      throw new Error("Should have returned stock inventory, not regular inventory");
    }

    if (merchantInv.inventoryId !== "inv-merchant-stock") {
      throw new Error(`Expected stock inventory ID, got ${merchantInv.inventoryId}`);
    }

    results.push("✅ Test 5: Stock Inventory Priority - PASSED");
  } catch (error: any) {
    results.push(`❌ Test 5: Stock Inventory Priority - FAILED: ${error.message}`);
    allPassed = false;
  }

  return {
    success: allPassed,
    results
  };
}

// Run verification if this file is executed directly
if (require.main === module) {
  console.log("\n=== Trading System Verification ===\n");
  const { success, results } = verifyTradingSystem();
  
  results.forEach(result => console.log(result));
  
  console.log(`\n${success ? "✅ ALL TESTS PASSED" : "❌ SOME TESTS FAILED"}\n`);
  process.exit(success ? 0 : 1);
}
