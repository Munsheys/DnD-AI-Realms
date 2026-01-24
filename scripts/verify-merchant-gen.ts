import { simulateCharacterGeneration } from "../lib/game/generationSim";
import { reconcileEntityInventories } from "../lib/game/entityHelpers";
import { GameState } from "../lib/types/game";

async function testMerchantGen() {
  console.log("--- Testing Merchant Generation ---");
  
  const options = {
    name: "Test Merchant Bob",
    type: "npc" as const,
    level: 1,
    theme: "Fantasy",
    manualOccupation: "Traveling Merchant"
  };

  const merchant = await simulateCharacterGeneration(options);
  console.log(`Generated Character: ${merchant.name} (${(merchant.data as any).occupation})`);
  
  const stockInventoryId = (merchant.data as any).stockInventoryId;
  console.log(`Stock Inventory ID: ${stockInventoryId}`);

  if (!stockInventoryId) {
    console.error("FAIL: Merchant generated without stockInventoryId");
    process.exit(1);
  }

  // Test Reconciliation
  const initialState: GameState = {
    campaignId: "test",
    campaignSeed: {} as any,
    phase: "INIT",
    scene: { location: "loc1", description: "test" },
    playerPositions: {},
    turnOrder: [],
    entities: {
      [merchant.id]: merchant
    },
    activeCharacterId: null,
    turnCount: 0,
    activeCombats: {},
    pendingRolls: [],
    memories: []
  };

  const reconciledState = reconcileEntityInventories(initialState, merchant);
  
  const stockInv = reconciledState.entities[stockInventoryId];
  if (stockInv && stockInv.type === "inventory") {
    console.log("SUCCESS: stockInventory entity exists in state after reconciliation.");
    console.log(`Inventory Name: ${stockInv.name}`);
    console.log(`Inventory Owner: ${(stockInv.data as any).ownerId}`);
  } else {
    console.error("FAIL: stockInventory entity missing after reconciliation.");
    process.exit(1);
  }

  const personalInvId = (merchant.data as any).inventoryId;
  const personalInv = reconciledState.entities[personalInvId];
  if (personalInv && personalInv.type === "inventory") {
    console.log("SUCCESS: Personal inventory entity also exists.");
  } else {
    console.error("FAIL: Personal inventory entity missing.");
    process.exit(1);
  }

  console.log("--- All Checks Passed ---");
}

testMerchantGen().catch(console.error);
