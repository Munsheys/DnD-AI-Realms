
import { db } from "../lib/firebase";
import * as GameDB from "../lib/db/games";
import fetch from "node-fetch";

async function verifySceneLock() {
  const campaignId = "test-lock-" + Date.now();
  const sceneId = "loc-starting-area";
  const userId = "user-tester";
  const characterId = "char-tester";

  console.log(`[TEST] Creating test game: ${campaignId}`);

  // 1. Create Initial State (Minimal Hardcoded)
  const initialState: any = {
    campaignId,
    sessionId: "sess-1",
    phase: "INIT",
    phaseType: "SIMULTANEOUS",
    turnOrder: [characterId],
    activeCharacterId: characterId,
    turnCount: 0,
    scene: { 
        description: "Test Scene", 
        location: sceneId,
        imageUrl: "" 
    },
    playerPositions: { [userId]: sceneId },
    entities: {
      [characterId]: {
        id: characterId,
        type: "player",
        name: "Test Hero",
        status: "active",
        createdAt: Date.now(),
        lastModified: Date.now(),
        data: { 
            userId, 
            locationId: sceneId, 
            hp: 10, 
            maxHp: 10, 
            stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } 
        }
      },
      [sceneId]: {
        id: sceneId,
        type: "location",
        name: "Test Location",
        status: "active",
        createdAt: Date.now(),
        lastModified: Date.now(),
        data: { description: "A quiet test room." }
      }
    },
    activeCombats: {},
    pendingRolls: [],
    pendingActions: {},
    memories: [],
    narrativeAnchors: [],
    timeOfDay: "Morning",
    campaignSeed: {
        theme: "Test",
        worldTension: 0,
        majorNPCs: [],
        questFlags: {},
        worldEvents: [],
        pvpEnabled: false
    },
    sceneLocks: {
      [sceneId]: { isLocked: false, queue: [] }
    }
  };

  await GameDB.createGame(initialState);
  console.log("[TEST] Game created.");

  // 2. Call API to Trigger Lock & Processing
  console.log("[TEST] Sending action request...");
  
  try {
    const response = await fetch("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId,
        characterId,
        messages: [{ role: "user", content: "Look around.", characterId }]
      })
    });

    // Stream consumption (ignore content, just wait for finish)
    const text = await response.text();
    console.log("[TEST] API Response received (length: " + text.length + ")");

    // 3. Verify State
    const finalState = await GameDB.getGame(campaignId);
    
    if (!finalState) {
        throw new Error("Game state lost!");
    }

    console.log(`[TEST] Final Phase: ${finalState.phase}`);
    console.log(`[TEST] Scene Lock: ${JSON.stringify(finalState.sceneLocks[sceneId])}`);

    const isPhaseCorrect = finalState.phase === "PLAYER_INPUT";
    const isLockReleased = finalState.sceneLocks[sceneId]?.isLocked === false;

    if (isPhaseCorrect && isLockReleased) {
        console.log("✅ VERIFICATION SUCCESS: Phase is PLAYER_INPUT and Lock is RELEASED.");
    } else {
        console.error("❌ VERIFICATION FAILED:");
        if (!isPhaseCorrect) console.error(`  - Expected phase PLAYER_INPUT, got ${finalState.phase}`);
        if (!isLockReleased) console.error(`  - Expected lock released, got ${finalState.sceneLocks[sceneId]?.isLocked}`);
    }

  } catch (e) {
    console.error("[TEST] Request failed:", e);
  }
}

verifySceneLock().then(() => process.exit(0));
