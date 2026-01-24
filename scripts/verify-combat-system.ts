
import { GameState, ActionIntent } from "../lib/types/game";
import { processPlayerAction } from "../lib/game/sceneManager";
import { resolveCombatAction, applyDamage } from "../lib/game/combatResolver";
import { startCombat } from "../lib/game/combatLogic";
import { createDefaultEnemy } from "../lib/game/enemyGeneration";

// Mock Data
const SCENE_ID = "scene-test-combat";
const PLAYER_ID = "player-hero";
const USER_ID = "user-hero";
const ENEMY_ID = "orc-raider";

const mockState: GameState = {
  id: "test-campaign",
  campaignId: "test-campaign",
  phase: "PLAYER_INPUT",
  turnCount: 1,
  roundCount: 0,
  timeOfDay: "Morning",
  campaignSeed: { theme: "Dark Fantasy", difficulty: "Balanced", pvpEnabled: false, worldEvents: [] },
  entities: {
    [SCENE_ID]: {
      id: SCENE_ID,
      name: "Dangerous Alley",
      type: "location",
      status: "active",
      data: {
        description: "A dark alleyway.",
        difficultyRating: 2,
        dangerLevel: 0.1, // Low danger initially
        startingDangerLevel: 0.1,
        isDiscovered: true,
        connectedLocationIds: [],
        features: [],
        turnCounter: 0,
        sceneType: "MAIN_PATH",
        goal: { description: "Survive", status: "PENDING", requiredByEngine: false }
      }
    } as any,
    [PLAYER_ID]: {
        id: PLAYER_ID,
        name: "Valeros",
        type: "player",
        status: "active",
        data: { 
            userId: USER_ID, 
            hp: 20, 
            maxHp: 20,
            stats: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 12 },
            level: 1,
            conditions: [],
            locationId: SCENE_ID
        }
    } as any,
    [ENEMY_ID]: {
        id: ENEMY_ID,
        name: "Orc Raider",
        type: "enemy",
        status: "active",
        data: {
            hp: 15,
            maxHp: 15,
            ac: 13,
            stats: { str: 16, dex: 12, con: 16, int: 7, wis: 11, cha: 10 },
            level: 1,
            conditions: [],
            locationId: SCENE_ID
        }
    } as any
  },
  playerPositions: { [USER_ID]: SCENE_ID },
  activeCombats: {},
  memories: [],
  scene: { location: SCENE_ID, description: "A dark alley." },
  turnOrder: [PLAYER_ID],
  sceneLocks: {},
  activeCharacterId: PLAYER_ID
};

async function runTests() {
  console.log("=== Combat System Verification ===");

  // TEST 1: Peaceful Action (No Combat)
  console.log("\n--- TEST 1: Peaceful Interaction ---");
  const t1Result = processPlayerAction(mockState, USER_ID, "I wave at the orc.", false, { 
      intent: "social", 
      characterId: PLAYER_ID, 
      actionText: "waves at the orc",
      evaluation: "AUTO_ALLOW"
  });
  
  if (!t1Result.combatTriggered) {
      console.log("✅ PASS: Peaceful action did not trigger combat.");
  } else {
      console.error("❌ FAIL: Peaceful action triggered combat!");
  }

  // TEST 2: Hostile Action (Deterministic Combat)
  console.log("\n--- TEST 2: Hostile Action ---");
  const t2Result = processPlayerAction(mockState, USER_ID, "I attack the orc!", false, {
      intent: "combat",
      characterId: PLAYER_ID,
      actionText: "attacks the orc",
      evaluation: "AUTO_ALLOW"
  });

  if (t2Result.combatTriggered) {
      console.log("✅ PASS: Hostile intent triggered combat.");
  } else {
      console.error("❌ FAIL: Hostile intent failed to trigger combat.");
  }

  // TEST 3: Combat Execution (Attack Resolution)
  console.log("\n--- TEST 3: Combat Execution (Attack) ---");
  
  // Setup combat state manually (simulating what startCombat does)
  let combatState = startCombat(mockState, SCENE_ID, [PLAYER_ID], [ENEMY_ID]);
  
  // Force high roll for deterministic hit check if possible (mocking randomness is hard here without dependency injection, 
  // so we'll just run it and check for output structure).
  // Actually, let's just run it multiple times if needed, or rely on statistical likelihood (Str 16 vs AC 13 = needs 7+ to hit (65% chance))
  
  console.log(`Attacker STR: 16 (+3), Prof: +2 (+5 total). Target AC: 13.`);
  console.log(`Needs 8+ on d20 to hit.`);
  
  let hitCount = 0;
  let attempts = 0;
  
  // Try until we hit to verify damage application
  while (hitCount === 0 && attempts < 10) {
      attempts++;
      const actionResult = resolveCombatAction(combatState, PLAYER_ID, ENEMY_ID, {
          intent: "combat",
          characterId: PLAYER_ID,
          actionText: "swings his sword",
          evaluation: "AUTO_ALLOW"
      });
      
      combatState = actionResult.newState;
      const result = actionResult.result;
      
      console.log(`Attempt ${attempts}: ${result.message}`);
      
      if (result.success && result.damageResults && result.damageResults.length > 0) {
          hitCount++;
          const dmg = result.damageResults[0].amount;
          const target = combatState.entities[ENEMY_ID];
          const newHp = (target.data as any).hp;
          
          if (newHp === 15 - dmg) {
               console.log(`✅ PASS: Damage applied correctly. HP dropped from 15 to ${newHp}.`);
          } else {
               console.error(`❌ FAIL: HP mismatch. Expected ${15 - dmg}, got ${newHp}.`);
          }
      }
  }

  // TEST 4: Kill/Death Logic
  console.log("\n--- TEST 4: Death Logic ---");
  // Apply massive damage directly to test overkill
  const killResult = applyDamage(combatState, ENEMY_ID, 100, "force");
  const deadEnemy = killResult.newState.entities[ENEMY_ID];
  const deadData = deadEnemy.data as any;
  
  if (deadData.hp === 0 && deadData.conditions.includes("dead") && deadEnemy.status === "destroyed") {
      console.log("✅ PASS: Enemy successfully killed (HP: 0, Status: destroyed, Condition: dead).");
  } else {
      console.error("❌ FAIL: Death state not applied correctly.", deadData);
  }

}

runTests().catch(console.error);
