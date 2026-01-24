import { simulateCharacterGeneration } from "../lib/game/generationSim";
import { reconcileEntityInventories } from "../lib/game/entityHelpers";
import { GameState } from "../lib/types/game";
import { restockAllMerchants } from "../lib/game/shopInventory";
import { NPCData } from "../lib/types/entity";

async function verifyShopLogic() {
  console.log("--- Verifying Shop Archetypes & Restock Logic ---");

  // 1. Generate a Blacksmith
  console.log("\n[1] Generating Blacksmith NPC...");
  const blacksmith = await simulateCharacterGeneration({
    name: "Ironhand Grognak",
    type: "npc",
    level: 5,
    theme: "Dwarven",
    manualShopType: "blacksmith"
  });

  const npcData = blacksmith.data as NPCData;
  console.log(`Generated NPC: ${blacksmith.name}`);
  console.log(`Shop Type: ${npcData.shopType}`);
  console.log(`Stock ID: ${npcData.stockInventoryId}`);

  // 2. Reconcile (Should trigger seedShopInventory automatically)
  console.log("\n[2] Reconciling inventories (Initial Seeding)...");
  let state: GameState = {
    campaignId: "test-campaign",
    campaignSeed: { worldEvents: [], questFlags: {} } as any,
    phase: "INIT",
    scene: { location: "village", description: "A quiet village" },
    playerPositions: {},
    turnOrder: [],
    entities: {
      [blacksmith.id]: blacksmith
    },
    activeCharacterId: null,
    turnCount: 0,
    activeCombats: {},
    pendingRolls: [],
    memories: []
  };

  state = reconcileEntityInventories(state, blacksmith);

  const stockInv = state.entities[npcData.stockInventoryId!];
  if (stockInv && stockInv.type === "inventory") {
    const items = (stockInv.data as any).items || [];
    console.log(`✅ Stock Inventory created. Item count: ${items.length}`);
    console.log(`Items in stock: ${items.join(", ")}`);
    
    if (items.length === 0) {
        console.error("FAIL: Stock is empty after reconciliation!");
        process.exit(1);
    }
  } else {
    console.error("FAIL: Stock inventory entity missing!");
    process.exit(1);
  }

  // 3. Test Restock
  console.log("\n[3] Testing World-wide Restock...");
  const oldItems = [...((state.entities[npcData.stockInventoryId!] as any).data.items)];
  
  // Call restock
  state = restockAllMerchants(state);
  
  const newItems = (state.entities[npcData.stockInventoryId!] as any).data.items;
  console.log(`✅ Restock complete. New item count: ${newItems.length}`);
  console.log(`New items: ${newItems.join(", ")}`);

  console.log("\n--- Verification Complete ---");
}

verifyShopLogic().catch(console.error);
