
import { GameState } from "../lib/types/game";
import { applyEffect, processEffects } from "../lib/game/effectSystem";
import { resolveCombatAction } from "../lib/game/combatResolver";
import { startCombat, nextCombatTurn } from "../lib/game/combatLogic";

// Mock Data
const SCENE_ID = "scene-test-effects";
const PLAYER_ID = "player-hero";
const ENEMY_ID = "orc-bleeder";

const mockState: GameState = {
  id: "test-campaign",
  campaignId: "test-campaign",
  phase: "PLAYER_INPUT",
  turnCount: 1,
  campaignSeed: { theme: "Dark Fantasy", difficulty: "Balanced", pvpEnabled: false, worldEvents: [] },
  entities: {
    [SCENE_ID]: {
      id: SCENE_ID,
      type: "location",
      status: "active",
      data: {
        dangerLevel: 0.1,
        startingDangerLevel: 0.1,
        connectedLocationIds: []
      }
    } as any,
    [PLAYER_ID]: {
        id: PLAYER_ID,
        type: "player",
        status: "active",
        data: { 
            userId: "user-1", 
            hp: 20, maxHp: 20,
            stats: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 12 },
            level: 1,
            conditions: [],
            locationId: SCENE_ID
        }
    } as any,
    [ENEMY_ID]: {
        id: ENEMY_ID,
        type: "enemy",
        status: "active",
        data: {
            hp: 50, // High HP to survive bleed
            maxHp: 50,
            ac: 10, // Low AC to ensure hits
            stats: { str: 16, dex: 12, con: 16 },
            level: 1,
            conditions: [],
            locationId: SCENE_ID
        }
    } as any
  },
  playerPositions: { "user-1": SCENE_ID },
  activeCombats: {},
  memories: [],
  scene: { location: SCENE_ID, description: "" },
  turnOrder: [PLAYER_ID],
  sceneLocks: {}
};

async function runTests() {
  console.log("=== Effect System Verification ===");

  // 1. Test Standard Attack (Instant Damage only) via Combat Resolver
  console.log("\n--- TEST 1: Standard Attack (Refactored) ---");
  let combatState = startCombat(mockState, SCENE_ID, [PLAYER_ID], [ENEMY_ID]);
  
  // Force a hit
  const atkRes = resolveCombatAction(combatState, PLAYER_ID, ENEMY_ID, {
      intent: "combat",
      characterId: PLAYER_ID,
      actionText: "Basic Attack",
      evaluation: "AUTO_ALLOW"
  });
  
  combatState = atkRes.newState;
  const enemyAfterHit = combatState.entities[ENEMY_ID];
  const hpLost = 50 - (enemyAfterHit.data as any).hp;
  
  if (atkRes.result.success && hpLost > 0) {
      console.log(`✅ PASS: Standard attack resolved via EffectSystem. Damage: ${hpLost}`);
  } else {
      console.error("❌ FAIL: Standard attack failed.", atkRes.result);
  }

  // 2. Test Complex Effect: "Rupturing Strike" (10 Instant + 5 Bleed for 2 turns)
  console.log("\n--- TEST 2: Complex Effect (Instant + DoT) ---");
  
  const rupturingEffect = {
      name: "Rupturing Strike",
      sourceId: PLAYER_ID,
      targetId: ENEMY_ID,
      components: [
          {
              effectType: "damage",
              subtype: "slashing",
              amount: 10,
              isInstant: true,
              isOverTime: false 
          } as any,
          {
              effectType: "damage",
              subtype: "bleed",
              amount: 5,
              isInstant: false, // Wait for tick
              isOverTime: true,
              duration: 2
          } as any
      ]
  };
  
  // ... (Test Logic)
  
  // Verify Effect Entity Creation
  console.log("Checking for effect entity...");
  const effects = Object.values(combatState.entities).filter(e => e.type === "effect" && (e.data as any).targetId === ENEMY_ID);
  if (effects.length === 1) {
      console.log(`✅ PASS: Persistent bleed effect created. ID: ${effects[0].id}`);
      console.log("Initial Duration:", (effects[0].data as any).components[0].duration);
  } else {
      console.error(`❌ FAIL: Effect entity not found or duplicated. Count: ${effects.length}`);
  }

  // 3. Test DoT Tick (Next Round)
  console.log("\n--- TEST 3: Process Effects (Round Increment) ---");
  
  // Advance Turns
  const turnRes = nextCombatTurn(combatState, SCENE_ID);
  combatState = turnRes;
  
  // Check tick
  const tickHp = (combatState.entities[ENEMY_ID].data as any).hp;
  if (tickHp === hpAfterInstant - 5) {
      console.log(`✅ PASS: Bleed ticked correctly (-5 HP). Current HP: ${tickHp}`);
  } else {
      console.error(`❌ FAIL: Bleed tick failed. Exp: ${hpAfterInstant - 5}, Got: ${tickHp}`);
  }
  
  // Check Duration Decrement
  const activeEffect = Object.values(combatState.entities).find(e => e.type === "effect" && (e.data as any).targetId === ENEMY_ID);
  const durationRemaining = (activeEffect?.data as any).components.find((c: any) => c.subtype === "bleed").duration;
  
  console.log("Duration after tick:", durationRemaining);
  
  if (durationRemaining === 1) {
       console.log(`✅ PASS: Duration decremented to 1.`);
  } else {
       console.error(`❌ FAIL: Duration mismatch. Got: ${durationRemaining}`);
  }

}

runTests().catch(console.error);
