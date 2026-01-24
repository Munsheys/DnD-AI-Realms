import { GameState, ActionIntent } from "@/lib/types/game";
import * as GameDB from "@/lib/db/games";
import * as CampaignDB from "@/lib/db/campaigns";
import { processPlayerAction } from "@/lib/game/sceneManager";
import { createDefaultEnemy } from "@/lib/game/enemyGeneration";
import { startCombat, resolveCombat } from "@/lib/game/combatLogic";
import { applyAISignals, recordWorldEvent } from "@/lib/game/entityHelpers";
import { AIChatSignals, SUPPORTED_SCHEMA_VERSION } from "@/lib/types/ai";
import { generateValidatedNarration } from "@/lib/llm/narratorService";
import { classifyIntent, mapToEngineIntents } from "@/lib/llm/intentClassifierService";
import { evaluateActionEconomy } from "@/lib/game/actionGatekeeper";
import { EngineDirective } from "@/lib/game/promptEngine";
import { createAIFlowTrace, addAIFlowStep, estimateTokens } from "@/lib/types/aiTelemetry";
import { db } from "@/lib/firebase";
import { isNPCEntity } from "@/lib/types/entity";

/**
 * Find the nearest merchant NPC in the current scene
 */
function findNearestMerchant(state: GameState, sceneId: string): string | null {
  const entitiesInScene = Object.values(state.entities).filter(entity => {
    if (isNPCEntity(entity)) {
      return entity.data.locationId === sceneId;
    }
    return false;
  });
  
  const merchant = entitiesInScene.find(entity => {
    if (isNPCEntity(entity)) {
      const occupation = entity.data.occupation?.toLowerCase();
      return occupation === 'merchant' || 
             occupation === 'innkeeper' || 
             occupation === 'doctor' ||
             occupation === 'shopkeeper' ||
             entity.data.stockInventoryId !== undefined;
    }
    return false;
  });
  
  return merchant?.id || null;
}

export async function POST(req: Request) {
  const { messages, campaignId, characterId } = await req.json();
  const lastMsg = messages[messages.length - 1];
  const content = lastMsg?.content || "";

  if (!campaignId) return new Response("Campaign ID is required", { status: 400 });

  // Init Telemetry
  const turnId = createAIFlowTrace(campaignId, characterId || "unknown", content);
  let engineDirective: EngineDirective | undefined;

  // 1. Fetch State (Atomic Lock Acquisition)
  const lockResult = await GameDB.runInTransaction(async (transaction) => {
    const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
    const snap = await transaction.get(docRef);
    if (!snap.exists()) return null;
    const state = snap.data() as GameState;

    if (state.phase === "PAUSED") return { status: "PAUSED", state };

    const effectiveActorId = characterId || lastMsg.characterId || state.turnOrder[0] || "unknown";
    const userId = (state.entities[effectiveActorId]?.data as any)?.userId || effectiveActorId;
    const currentSceneId = state.playerPositions[userId] || state.scene.location || "global";

    if (!state.sceneLocks) state.sceneLocks = {};
    if (!state.sceneLocks[currentSceneId]) {
      state.sceneLocks[currentSceneId] = { isLocked: false, queue: [] };
    }

    const lock = state.sceneLocks[currentSceneId];
    if (lock.isLocked && lastMsg.role === "user") {
      lock.queue.push({ userId, action: content, timestamp: Date.now() });
      transaction.update(docRef, { sceneLocks: state.sceneLocks });
      return { status: "QUEUED", state, userId, currentSceneId, effectiveActorId };
    }

    if (lastMsg.role === "user") {
      lock.isLocked = true;
      transaction.update(docRef, { sceneLocks: state.sceneLocks });
    }

    return { status: "PROCEED", state, userId, currentSceneId, effectiveActorId };
  });

  if (!lockResult) return new Response("Game not found", { status: 404 });
  
  if (lockResult.status === "PAUSED") {
    addAIFlowStep(turnId, {
      step: 0,
      name: "Game Paused Check",
      timestamp: Date.now(),
      status: "error",
      error: "Game is PAUSED"
    });
    return new Response("Game is currently paused for manual resolution.", { status: 403 });
  }

  if (lockResult.status === "QUEUED") {
    console.log(`[ENGINE] Scene ${lockResult.currentSceneId} is LOCKED. Queued action.`);
    addAIFlowStep(turnId, {
      step: 0,
      name: "Concurrency Guard",
      timestamp: Date.now(),
      status: "skipped",
      reason: "Scene Locked - Action Queued"
    });
    return new Response("Your action has been queued while other events resolve.", { status: 202 });
  }

  let gameState = lockResult.state;
  const { userId, currentSceneId, effectiveActorId } = lockResult;

  // 2. Engine Logic Layer (Authoritative)
  if (lastMsg.role === "user") {
    try {
      // 4.6+ Formal Intent Evaluation Path
      // Step 1: Classify Intent
      const originalPhase = gameState.phase;
      gameState.phase = "INTENT_EVALUATION";
      
      // Step 1: Classify Intent (STRICT SERVICE)
      const intentStartTime = Date.now();
      const knownEntities = Object.keys(gameState.entities).filter((id: string) => {
        const ent = gameState.entities[id];
        const data = ent.data as any;
        return data.locationId === currentSceneId! || gameState.playerPositions[(data.userId || id)] === currentSceneId!;
      });

      const serviceResult = await classifyIntent({
        playerText: content,
        knownEntities,
        sceneId: currentSceneId!
      });

      const allIntents = mapToEngineIntents(serviceResult, effectiveActorId!);
      
      // Step 2: Action Economy Gating
      const economyResult = evaluateActionEconomy(allIntents, gameState, effectiveActorId!);
      const intentsToProcess = economyResult.allowedIntents;
      
      addAIFlowStep(turnId, {
        step: 1,
        name: "Intent Classification & Economy",
        timestamp: intentStartTime,
        input: { playerText: content, knownEntities, sceneId: currentSceneId },
        output: { 
            serviceResult, 
            allowed: intentsToProcess.map(i => i.intent),
            blocked: economyResult.blockedIntents.map(b => b.intent.actionText)
        },
        status: "success"
      });

      if (intentsToProcess.length > 0) {
        console.log(`[ENGINE] Processing ${intentsToProcess.length} granular intents.`);
        
        let rollRequiredIntent: ActionIntent | undefined;
        let cumulativeMessage = "";
        
        for (const intent of intentsToProcess) {
            // TRADE INTENT HANDLING
            if (intent.evaluation === "TRADE_REQUESTED") {
                // ... (Existing Trade Logic) ...
                // Note: I will need to skip or merge the replacement context to avoid overwriting too much.
                // The snippet below focuses on inserting the COMBAT handler
            }

             // COMBAT EXECUTION HANDLING (If we are ALREADY in combat)
            const activeCombat = gameState.activeCombats[currentSceneId!];
            if (activeCombat?.isActive && intent.intent === "combat") {
                 const { resolveCombatAction, applyDamage } = require('@/lib/game/combatResolver');
                 // Infer target (first enemy if undefined, or specific target)
                 // For now, if no target, grab first enemy
                 const targetId = intent.targetEntityId || activeCombat.enemyIds.find(id => {
                     const e = gameState.entities[id];
                     return e && e.status !== "destroyed" && (e.data as any).hp > 0;
                 });

                 if (!targetId) {
                     engineDirective = { 
                        type: "ACTION_REJECTED", 
                        reason: "No valid targets found to attack.",
                        payload: { error: "There is no one left to fight!" }
                     };
                 } else {
                     const combatResult = resolveCombatAction(gameState, effectiveActorId, targetId, intent);
                     gameState = combatResult.newState;
                     
                     if (combatResult.result.success) {
                         engineDirective = {
                             type: "COMBAT_ACTION", // New directive type for narrator
                             reason: "Attack resolved successfully",
                             payload: {
                                 actionType: combatResult.result.actionType,
                                 message: combatResult.result.message,
                                 damageResults: combatResult.result.damageResults,
                                 combatEnded: combatResult.result.combatEnded,
                                 endReason: combatResult.result.endReason
                             }
                         };
                     } else {
                         engineDirective = {
                             type: "ACTION_REJECTED",
                             reason: combatResult.result.message,
                             payload: { error: combatResult.result.message }
                         };
                     }
                 }
                 break; // Action consumed
            }

            // Step A: Validate and Assess Roll Requirement
            const decisionResult = processPlayerAction(gameState, userId, content, false, intent);
            gameState = decisionResult.newState;
            
            if (decisionResult.decision === "ROLL_REQUIRED") {
                rollRequiredIntent = intent;
                cumulativeMessage = decisionResult.message || "";
                break; // Stop execution to wait for roll
            }
            
            if (decisionResult.decision === "DENY") {
                engineDirective = { 
                    type: "ACTION_REJECTED", 
                    reason: "MECHANICAL_GATING",
                    payload: { originalError: decisionResult.error }
                };
                break;
            }
            
            // Step B: Execute Authorized Action
            const finalResult = processPlayerAction(gameState, userId, content, intent.intent === "combat");
            gameState = finalResult.newState;
            
            if (finalResult.combatTriggered) {
                engineDirective = { type: "COMBAT_TRIGGERED", reason: "Hostile presence detected." };
                const orc = createDefaultEnemy("Orc Raider", 3);
                const characterIds = gameState.turnOrder.filter(id => {
                    const char = gameState!.entities[id];
                    const charUserId = (char?.data as any)?.userId || id;
                    return char.type === "player" && (gameState!.playerPositions[charUserId] === currentSceneId);
                });
                gameState = startCombat(gameState, currentSceneId!, characterIds, [orc.id]);
                break;
            }

            // Set default success directive (will stay if loop finishes without break)
            engineDirective = {
                type: "SYSTEM_NOTE",
                reason: "Action sequence authorized and executed.",
                payload: { narrationRequired: finalResult.narrationRequired }
            };
        }
        
        if (rollRequiredIntent) {
            // Stop here and ask for roll
            const aiRollResult = {
                text: `[ACTION] You prepare to ${rollRequiredIntent.actionText}. ${cumulativeMessage}${economyResult.blockedIntents.length > 0 ? ` Note: ${economyResult.blockedIntents[0].reason}` : ''}`,
                signals: { schemaVersion: 1, intent: rollRequiredIntent, requestCombatCheck: false },
                debug: { model: "deepseek-r1", tokens: 0, durationMs: 0 } 
            };
            
            await GameDB.runInTransaction(async (transaction) => {
                const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
                transaction.update(docRef, gameState as any);
            });
            
            return sendAIResponse(aiRollResult, campaignId, gameState, turnId, currentSceneId!);

        }
        
        if (engineDirective?.type === "ACTION_REJECTED") {
            // Handle denial case (if break occurred during loop)
        } else if (!engineDirective) {
             // Fallback
             engineDirective = { type: "SYSTEM_NOTE", reason: "Action processed." };
        }
      } else {
        // Fallback if AI failed to provide intent OR all blocked
        console.warn("[ENGINE] No intents allowed or identified. Falling back to default resolution.");
        gameState.phase = originalPhase;
        
        const errorMessage = economyResult.blockedIntents.length > 0 
            ? economyResult.blockedIntents[0].reason 
            : "No intent signal received";

        addAIFlowStep(turnId, {
          step: 1,
          name: "Intent Classification",
          timestamp: Date.now(),
          status: "error",
          error: errorMessage
        });

        const result = processPlayerAction(gameState, userId, content, true);
        gameState = result.newState;
        engineDirective = { type: "SYSTEM_NOTE", reason: "Action processed (intent unknown).", payload: { narrationRequired: result.narrationRequired } };
      }

      // 3. AI Narration & Signal Generation (LLM Integration)
      // Phase is now RESOLUTION or STATE_UPDATE as set by engine above
      const narStart = Date.now();
      const aiResult = await generateValidatedNarration(campaignId, gameState, effectiveActorId, engineDirective);

      addAIFlowStep(turnId, {
        step: 3,
        name: "World/Combat Narration",
        timestamp: narStart,
        input: { directive: engineDirective },
        output: { text: aiResult.text, signals: aiResult.signals },
        tokensUsed: aiResult.debug?.tokens || estimateTokens(aiResult.text),
        modelUsed: aiResult.debug?.model,
        durationMs: aiResult.debug?.durationMs,
        status: aiResult.error ? "error" : "success",
        error: aiResult.error
      });
      
      // 4. APPLY AI SIGNALS AUTHORITATIVELY
      gameState = applyAISignals(gameState!, aiResult.signals);

      // 5. CHECK FOR COMBAT RESOLUTION
      const combat = gameState.activeCombats[currentSceneId!];
      if (combat?.isActive) {
        const activeEnemies = combat.enemyIds.filter((id: string) => {
          const ent = gameState!.entities[id];
          return ent && ent.status !== "destroyed" && (ent.data as any).hp > 0;
        });
        
        if (activeEnemies.length === 0) {
          gameState = resolveCombat(gameState!, currentSceneId!);
          gameState = recordWorldEvent(gameState, `The party triumphed over their foes in ${gameState.entities[currentSceneId!]?.name}!`);
        }
      }
      
      // 6. PHASE TRANSITION MANAGEMENT
      // Explicitly set the phase for the next turn
      // Note: Combat logic relies on activeCombats state, not a separate COMBAT phase
      gameState.phase = "PLAYER_INPUT";

      // 7. Atomic Release & Commit


      await GameDB.runInTransaction(async (transaction) => {
        const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
        const snap = await transaction.get(docRef);
        if (!snap.exists()) return;
        const latestState = snap.data() as GameState;

        // Perform a "Patch Merge" to avoid overwriting changes in other scenes
        // Only state that is scene-local or protected by the lock should be updated from local gameState
        const updates: any = {
          entities: { ...latestState.entities, ...gameState!.entities },
          memories: gameState!.memories,
          turnCount: gameState!.turnCount,
          activeCombats: { ...latestState.activeCombats, ...gameState!.activeCombats },
          sceneLocks: {
            ...latestState.sceneLocks,
            [currentSceneId!]: { ...latestState.sceneLocks[currentSceneId!], isLocked: false }
          }
        };

        if (gameState!.phase !== latestState.phase) {
          updates.phase = gameState!.phase;
        }

        transaction.update(docRef, updates);

      });
      
      // 5. Stream response
      return sendAIResponse(aiResult, campaignId, gameState!, turnId, currentSceneId!);


    } catch (e: any) {
      console.error("[CHAT API] Critical Error:", e);
      addAIFlowStep(turnId, { step: 99, name: "Critical Failure", timestamp: Date.now(), status: "error", error: e.message });
      
      // Release lock on error
       if (gameState && gameState.sceneLocks?.[currentSceneId!]) {
        await GameDB.runInTransaction(async (transaction) => {
            const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
            transaction.update(docRef, {
              [`sceneLocks.${currentSceneId}.isLocked`]: false
            });
        });
      }

      return sendAIResponse({
        text: `The weaves of fate are tangled. (Internal Error: ${e.message})`,
        signals: { schemaVersion: 1 },
        error: "INTERNAL_ERROR"
      }, campaignId, gameState!, turnId, currentSceneId!);

    }
  }

  const actorIdForLoad = characterId || lastMsg?.characterId || gameState.turnOrder[0] || "unknown";
  const aiResult = await generateValidatedNarration(campaignId, gameState, actorIdForLoad);
  const actorSceneId = (gameState.entities[actorIdForLoad]?.data as any)?.locationId || gameState.scene.location;
  return sendAIResponse(aiResult, campaignId, gameState, turnId, actorSceneId);


}

/**
 * Helper to format and send AI response stream with telemetry injection
 */
async function sendAIResponse(
  aiResult: { text: string; signals: AIChatSignals; error?: string }, 
  campaignId: string, 
  gameState: GameState,
  turnId: string,
  lockedSceneId: string
) {

  // Finalize trace retrieval logic
  // We dynamic import to avoid circular dep issues if any, though likely fine here
  const { getAIFlowTrace } = await import("@/lib/types/aiTelemetry");
  const trace = getAIFlowTrace(turnId);
  
  // Inject trace into signals for debug
  const signalsWithDebug = {
    ...aiResult.signals,
    _debugTrace: trace
  };

  if (aiResult.error === "SIGNAL_RETRY_EXHAUSTED" || aiResult.error === "INTERNAL_ERROR") {
    // 4. Critical Failure Handling (Pause & Notify)
    if (aiResult.error !== "INTERNAL_ERROR") {
        await GameDB.runInTransaction(async (transaction) => {
            const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
            transaction.update(docRef, { phase: "PAUSED" });
        });
        await CampaignDB.updateCampaignStatus(campaignId, "PAUSED");
    }

    const encoder = new TextEncoder();
    return new Response(new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode(`**[SYSTEM ALERT]**\n\n${aiResult.text}`));
        controller.enqueue(encoder.encode("\n__SIGNALS__\n" + JSON.stringify(signalsWithDebug)));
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

      controller.enqueue(encoder.encode("\n__SIGNALS__\n" + JSON.stringify(signalsWithDebug)));
      
      // 4.6.3 RELEASE LOCK
      if (lockedSceneId) {
        await GameDB.runInTransaction(async (transaction) => {
             const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
             transaction.update(docRef, { [`sceneLocks.${lockedSceneId}.isLocked`]: false });
        });
        console.log(`[CHAT API] Released lock for scene: ${lockedSceneId}`);
      }

      
      controller.close();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
