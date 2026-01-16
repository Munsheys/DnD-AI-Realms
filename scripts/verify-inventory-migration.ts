
import { simulatePlayerGeneration, simulateItemGeneration } from "@/lib/game/generationSim";
import { createInventory, entityToCharacter } from "@/lib/game/entityHelpers";
import { WorldEntity, PlayerData } from "@/lib/types/entity";
import { GameState } from "@/lib/types/game";

async function verifyInventoryRefactor() {
  console.log("Starting Inventory Entity Verification...");

  // 1. Simulate Player Generation
  console.log("1. Generating Player...");
  const player = simulatePlayerGeneration({
    name: "Test Hero",
    race: "human",
    class: "fighter",
    level: 1
  });

  if (!player.data.inventoryId) {
    throw new Error("FAIL: Player generated without inventoryId");
  } else {
    console.log("PASS: Player has inventoryId:", player.data.inventoryId);
  }

  // 2. Create Inventory Entity
  console.log("2. Creating Inventory Entity...");
  const inventory = createInventory(player.id);
  // Manually link for this test (simulating route logic)
  (player.data as PlayerData).inventoryId = inventory.id;

  if (inventory.type !== "inventory" || inventory.data.ownerId !== player.id) {
    throw new Error("FAIL: Inventory creation malformed");
  } else {
    console.log("PASS: Inventory created for owner:", inventory.data.ownerId);
  }

  // 3. Add Item to Inventory
  console.log("3. Adding Item to Inventory...");
  const item = simulateItemGeneration({
    name: "Test Sword",
    theme: "test",
    rarity: "common",
    type: "weapon"
  });

  inventory.data.items.push(item.id);
  console.log("Item added:", item.name, item.id);

  // 4. Mock Game State
  const mockState: GameState = {
    entities: {
      [player.id]: player,
      [inventory.id]: inventory,
      [item.id]: item
    },
    // Mock minimal state required for types
    campaignId: "test-campaign",
    sessionId: "test-session",
    phase: "INIT",
    phaseType: "SIMULTANEOUS",
    turnOrder: [player.id],
    playerPositions: {},
    scene: { description: "Test Scene", location: "loc-1" },
    activeCombats: {},
    pendingRolls: [],
    pendingActions: {},
    memories: [],
    narrativeAnchors: [],
    campaignSeed: { 
        theme: "test", worldTension: 0, majorNPCs: [], questFlags: {}, worldEvents: [], pvpEnabled: false 
    },
    turnCount: 0,
    timeOfDay: "Morning",
    sceneLocks: {}
  } as any; // Cast as any because we might miss some new fields if GameState changed recently

  // 5. Verify Entity -> Character Conversion (UI Layer)
  console.log("5. Testing entityToCharacter conversion...");
  try {
    const character = entityToCharacter(player, mockState);
    
    // Check if inventoryIds are populated
    if (!character.inventoryIds || character.inventoryIds.length === 0) {
      console.error("Character inventoryIds:", character.inventoryIds);
      throw new Error("FAIL: entityToCharacter did not resolve inventory items");
    }

    if (character.inventoryIds[0] !== item.id) {
      throw new Error(`FAIL: Mismatch item ID. Expected ${item.id}, got ${character.inventoryIds[0]}`);
    }

    console.log("PASS: Character inventory resolved correctly:", character.inventoryIds);

  } catch (err) {
    console.error("Error during entityToCharacter:", err);
    throw err;
  }

  console.log("SUCCESS: All Inventory Verification checks passed.");
}

verifyInventoryRefactor().catch(console.error);
