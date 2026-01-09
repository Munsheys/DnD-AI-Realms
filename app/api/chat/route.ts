import { GameState } from "@/lib/types/game";
import * as GameDB from "@/lib/db/games";
import * as CampaignDB from "@/lib/db/campaigns";
import { processPlayerAction, transitionToScene } from "@/lib/game/sceneManager";
import { createDefaultEnemy } from "@/lib/game/enemyGeneration";
import { startCombat, resolveCombat } from "@/lib/game/combatLogic";
import { applyAISignals, recordWorldEvent } from "@/lib/game/entityHelpers";
import { logSignalFailure } from "@/lib/db/logManager";
import { AIChatSignals, validateSignals, SUPPORTED_SCHEMA_VERSION } from "@/lib/types/ai";
import { generateValidatedNarration } from "@/lib/llm/narratorService";
import { EngineDirective } from "@/lib/game/promptEngine";

export async function POST(req: Request) {
  const { messages, campaignId, characterId } = await req.json();
  const lastMsg = messages[messages.length - 1];
  const content = lastMsg?.content || "";

  if (!campaignId) return new Response("Campaign ID is required", { status: 400 });

  // 1. Fetch State
  let gameState = await GameDB.getGame(campaignId);
  if (!gameState) return new Response("Game not found", { status: 404 });

  // Check if already paused
  if (gameState.phase === "PAUSED") {
    return new Response("Game is currently paused for manual resolution.", { status: 403 });
  }

  let engineDirective: EngineDirective | undefined;
  const effectiveActorId = characterId || lastMsg.characterId || gameState.turnOrder[0];
  const userId = (gameState.entities[effectiveActorId]?.data as any)?.userId || effectiveActorId;
  const currentSceneId = gameState.playerPositions[userId] || gameState.scene.location;

  // 1.5 SCENE CONCURRENCY GUARD (Hardening 4.6+)
  if (!gameState.sceneLocks) gameState.sceneLocks = {};
  if (!gameState.sceneLocks[currentSceneId]) {
    gameState.sceneLocks[currentSceneId] = { isLocked: false, queue: [] };
  }

  const lock = gameState.sceneLocks[currentSceneId];
  if (lock.isLocked && lastMsg.role === "user") {
    console.log(`[ENGINE] Scene ${currentSceneId} is LOCKED. Queuing action from ${userId}.`);
    lock.queue.push({ userId, action: content, timestamp: Date.now() });
    await GameDB.createGame(gameState);
    return new Response("Your action has been queued while other events resolve.", { status: 202 });
  }

  // Set Lock
  if (lastMsg.role === "user") {
    lock.isLocked = true;
    await GameDB.createGame(gameState);
  }

  // 2. Engine Logic Layer (Authoritative)
  if (lastMsg.role === "user") {
    // 4.6+ Formal Intent Evaluation Path
    // Step 1: Classify Intent
    const originalPhase = gameState.phase;
    gameState.phase = "INTENT_EVALUATION";
    const intentResult = await generateValidatedNarration(campaignId, gameState, effectiveActorId);
    
    if (intentResult.signals.intent) {
      const intent = intentResult.signals.intent;
      console.log(`[ENGINE] AI Classified Intent: ${intent.intent} for ${intent.actionText}`);
      
      // Step 2: Engine Decision
      const decisionResult = processPlayerAction(gameState, userId, content, false, intent);
      gameState = decisionResult.newState;
      
      if (decisionResult.decision === "ROLL_REQUIRED") {
        // Stop here and ask for roll
        const aiRollResult = {
          text: `[ACTION] You prepare to ${intent.actionText}. ${decisionResult.message}`,
          signals: { ...intentResult.signals, requestCombatCheck: false }
        };
        await GameDB.createGame(gameState);
        return sendAIResponse(aiRollResult, campaignId, gameState);
      }
      
      if (decisionResult.decision === "DENY") {
        engineDirective = { 
          type: "ACTION_REJECTED", 
          reason: "MECHANICAL_GATING",
          payload: { originalError: decisionResult.error }
        };
      } else {
        // ALLOWED -> Proceed to Resolution & Narration
        const finalResult = processPlayerAction(gameState, userId, content, !!intentResult.signals.requestCombatCheck);
        gameState = finalResult.newState;
        engineDirective = {
          type: "SYSTEM_NOTE",
          reason: "Action authorized and executed.",
          payload: { narrationRequired: finalResult.narrationRequired }
        };
        
        if (finalResult.combatTriggered) {
          engineDirective = { type: "COMBAT_TRIGGERED", reason: "Hostile presence detected." };
          const orc = createDefaultEnemy("Orc Raider", 3);
          const characterIds = gameState.turnOrder.filter(id => {
            const char = gameState!.entities[id];
            const charUserId = (char?.data as any)?.userId || id;
            return char.type === "player" && (gameState!.playerPositions[charUserId] === currentSceneId);
          });
          gameState = startCombat(gameState, currentSceneId, characterIds, [orc.id]);
        }
      }
    } else {
      // Fallback if AI failed to provide intent (should not happen with system notes)
      console.warn("[ENGINE] AI failed to provide intent. Falling back to legacy resolution.");
      gameState.phase = originalPhase;
      const result = processPlayerAction(gameState, userId, content, true);
      gameState = result.newState;
      engineDirective = { type: "SYSTEM_NOTE", reason: "Action processed (intent unknown).", payload: { narrationRequired: result.narrationRequired } };
    }

    // 3. AI Narration & Signal Generation (LLM Integration)
    // Phase is now RESOLUTION or STATE_UPDATE as set by engine above
    const aiResult = await generateValidatedNarration(campaignId, gameState, effectiveActorId, engineDirective);
    
    // 4. APPLY AI SIGNALS AUTHORITATIVELY
    gameState = applyAISignals(gameState!, aiResult.signals);

    // 5. CHECK FOR COMBAT RESOLUTION
    const combat = gameState.activeCombats[currentSceneId];
    if (combat?.isActive) {
      const activeEnemies = combat.enemyIds.filter(id => {
        const ent = gameState!.entities[id];
        return ent && ent.status !== "destroyed" && (ent.data as any).hp > 0;
      });
      
      if (activeEnemies.length === 0) {
        gameState = resolveCombat(gameState!, currentSceneId);
        gameState = recordWorldEvent(gameState, `The party triumphed over their foes in ${gameState.entities[currentSceneId]?.name}!`);
      }
    }

    // Save final state update (including valid AI signals)
    await GameDB.createGame(gameState!); 
    
    return sendAIResponse(aiResult, campaignId, gameState!);
  }

  // Handle case where it's not a user message (e.g. initial load)
  const aiResult = await generateValidatedNarration(campaignId, gameState, effectiveActorId);
  return sendAIResponse(aiResult, campaignId, gameState);
}

/**
 * Helper to format and send AI response stream
 */
async function sendAIResponse(aiResult: { text: string; signals: AIChatSignals; error?: string }, campaignId: string, gameState: GameState) {
  if (aiResult.error === "SIGNAL_RETRY_EXHAUSTED") {
    // 4. Critical Failure Handling (Pause & Notify)
    gameState.phase = "PAUSED";
    await GameDB.createGame(gameState);
    await CampaignDB.updateCampaignStatus(campaignId, "PAUSED");

    const encoder = new TextEncoder();
    return new Response(new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode(`**[SYSTEM ALERT]**\n\nA critical synchronization error occurred between the AI Narration and the Game Engine. The game has been paused to prevent state corruption.\n\n**Host:** Please review the signal logs and manually resolve the conflict.`));
        controller.enqueue(encoder.encode("\n__SIGNALS__\n" + JSON.stringify({ schemaVersion: SUPPORTED_SCHEMA_VERSION, error: "CRITICAL_SYNC_FAILURE" })));
        controller.close();
      }
    }), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  // Final Delivery: Segmented Streaming [ACTION] vs [RESOLUTION]
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      // Split into segments [ACTION] and [RESOLUTION]
      const actionText = aiResult.text.includes("[ACTION]") 
        ? aiResult.text.split(/\[ACTION\]|\[RESOLUTION\]/)[1]?.trim() 
        : "";
      const resolutionText = aiResult.text.includes("[RESOLUTION]")
        ? aiResult.text.split("[RESOLUTION]")[1]?.trim()
        : (aiResult.text.includes("[ACTION]") ? "" : aiResult.text);

      // Stream ACTION
      if (actionText) {
        controller.enqueue(encoder.encode("**Action:** "));
        const chunks = actionText.split(" ");
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk + " "));
          await new Promise((r) => setTimeout(r, 25));
        }
        controller.enqueue(encoder.encode("\n\n"));
        
        // Suspense Beat (Confirmation Moment)
        await new Promise((r) => setTimeout(r, 800)); 
      }

      // Stream RESOLUTION
      if (resolutionText) {
        controller.enqueue(encoder.encode("**Resolution:** "));
        const chunks = resolutionText.split(" ");
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk + " "));
          await new Promise((r) => setTimeout(r, 25));
        }
      }

      controller.enqueue(encoder.encode("\n__SIGNALS__\n" + JSON.stringify(aiResult.signals)));
      
      // 4.6.3 RELEASE LOCK
      const userId = (gameState.entities[gameState.activeCharacterId || gameState.turnOrder[0]]?.data as any)?.userId || (gameState.activeCharacterId || gameState.turnOrder[0]);
      const sceneId = gameState.playerPositions[userId] || gameState.scene.location;
      if (gameState.sceneLocks?.[sceneId]) {
        gameState.sceneLocks[sceneId].isLocked = false;
        console.log(`[ENGINE] Scene ${sceneId} UNLOCKED after narration.`);
        // Note: In a real DB, this would be an atomic update. 
        // For our local GameDB, we'll save the final state again.
        await GameDB.createGame(gameState);
      }
      
      controller.close();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
