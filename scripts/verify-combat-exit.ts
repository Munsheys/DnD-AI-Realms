
import { GameState } from "../lib/types/game";
import { resolveCombatAction } from "../lib/game/combatResolver";
import { startCombat } from "../lib/game/combatLogic";

// Mock Data
const SCENE_ID = "scene-test-exit";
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
      name: "Exit Test Scene",
      type: "location",
      status: "active",
      data: {
        description: "A dark alley way.",
        difficultyRating: 2,
        dangerLevel: 0.1,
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
            stats: { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 18 }, // High DEX/CHA for tests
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
  console.log("=== Combat Exit Scenarios Verification ===");

  // Setup Combat
  let combatState = startCombat(mockState, SCENE_ID, [PLAYER_ID], [ENEMY_ID]);

  // TEST 1: Fleeing (High DEX should succeed)
  console.log("\n--- TEST 1: Fleeing Combat ---");
  let escaped = false;
  let attempts = 0;
  
  // Try a few times to account for rng (though +4 mod on DC 15 is 50%)
  while (!escaped && attempts < 10) {
      attempts++;
      const res = resolveCombatAction(combatState, PLAYER_ID, null, {
          intent: "flee",
          characterId: PLAYER_ID,
          actionText: "runs away",
          evaluation: "AUTO_ALLOW"
      });
      console.log(`Attempt ${attempts}: ${res.result.message}`);
      if (res.result.success) {
          escaped = true;
          if (res.result.combatEnded && res.result.endReason === "FLED") {
             console.log("✅ PASS: Flee successful, combat ended with FLED reason.");
          } else if (res.result.actionType === "FLEE") {
              // Note: If other players remain, combat might not end, but here we only have 1 player
              // Wait, checkCombatTermination checks if players.length === 0.
              console.log("✅ PASS: Flee successful.");
          }
      }
  }
  
  if (!escaped) console.error("❌ FAIL: Failed to flee after 10 attempts (statistically unlikely with +4)");

  // TEST 2: Social Surrender (High CHA should succeed)
  console.log("\n--- TEST 2: Social Surrender ---");
  // Reset combat state
  combatState = startCombat(mockState, SCENE_ID, [PLAYER_ID], [ENEMY_ID]);
  
  let persuaded = false;
  attempts = 0;
  
  while (!persuaded && attempts < 10) {
      attempts++;
      const res = resolveCombatAction(combatState, PLAYER_ID, ENEMY_ID, {
          intent: "social",
          characterId: PLAYER_ID,
          actionText: "offers gold to stop",
          evaluation: "AUTO_ALLOW"
      });
      console.log(`Attempt ${attempts}: ${res.result.message}`);
      if (res.result.success) {
          persuaded = true;
          if (res.result.combatEnded && res.newState.activeCombats[SCENE_ID].isActive === false) {
             console.log("✅ PASS: Social success, combat ended.");
          } else {
             console.error("❌ FAIL: Social success did not end combat.");
          }
      }
  }
   if (!persuaded) console.error("❌ FAIL: Failed to persuade after 10 attempts (statistically unlikely with +4)");

}

runTests().catch(console.error);
