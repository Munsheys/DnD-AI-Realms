import { GameState, ActionIntent } from "@/lib/types/game";
import * as GameDB from "@/lib/db/games";
import * as CampaignDB from "@/lib/db/campaigns";
import { processPlayerAction } from "@/lib/game/sceneManager";
import { createDefaultEnemy } from "@/lib/game/enemyGeneration";
import { startCombat, resolveCombat, nextCombatTurn } from "@/lib/game/combatLogic";
import { applyAISignals, recordWorldEvent } from "@/lib/game/entityHelpers";
import { AIChatSignals, SUPPORTED_SCHEMA_VERSION } from "@/lib/types/ai";
import { generateValidatedNarration } from "@/lib/llm/narratorService";
import { classifyIntent, mapToEngineIntents } from "@/lib/llm/intentClassifierService";
import { evaluateActionEconomy } from "@/lib/game/actionGatekeeper";
import { EngineDirective } from "@/lib/game/promptEngine";
import { createAIFlowTrace, addAIFlowStep, estimateTokens } from "@/lib/types/aiTelemetry";
import { db } from "@/lib/firebase";
import { isNPCEntity } from "@/lib/types/entity";
import { resolveCombatAction, checkCombatTermination } from "@/lib/game/combatResolver";
import { generateNPCCombatDecision } from "@/lib/llm/npcCombatService";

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

/**
 * Execute NPC turns until it's a player's turn again
 */
async function executeNPCTurns(
  state: GameState,
  sceneId: string,
  turnId: string
): Promise<{ state: GameState; executedCount: number }> {
  let current = state;
  const combat = current.activeCombats[sceneId];
  if (!combat?.isActive) return { state: current, executedCount: 0 };

  let executedCount = 0;
  const maxIterations = 20;

  for (let i = 0; i < maxIterations; i++) {
    const activeChar = current.entities[combat.activeCharacterId];
    if (!activeChar) break;
    if (activeChar.type === "player") break;
    if (activeChar.type !== "enemy") break;

    const npcData = activeChar.data as any;
    const alivePlayers = combat.playerIds
      .map(id => current.entities[id])
      .filter((e): e is any => e?.type === "player" && e?.status !== "destroyed")
      .map(p => ({
        id: p.id,
        name: p.name,
        hp: (p.data as any).hp || 0,
        maxHp: (p.data as any).maxHp || 1
      }));

    if (alivePlayers.length === 0) break;

    const decision = await generateNPCCombatDecision({
      npcId: activeChar.id,
      npcStats: npcData,
      npcName: activeChar.name,
      alivePlayers,
      allies: combat.enemyIds
        .map(id => current.entities[id])
        .filter((e): e is any => e?.type === "enemy" && e.id !== activeChar.id)
        .map(a => ({
          id: a.id,
          name: a.name,
          hp: (a.data as any).hp || 0
        })),
      sceneId,
      turnNumber: current.turnCount || 0
    });

    if (decision.decision?.intent === "combat" && decision.decision.targetId) {
      const combatResult = resolveCombatAction(
        current,
        activeChar.id,
        decision.decision.targetId,
        {
          characterId: activeChar.id,
          intent: "combat",
          actionText: decision.decision.actionText,
          targetEntityId: decision.decision.targetId
        } as ActionIntent
      );
      current = combatResult.newState;

      const termination = checkCombatTermination(current, sceneId);
      if (termination.combatEnded) {
        current = resolveCombat(current, sceneId);
        break;
      }
    }

    current = nextCombatTurn(current, sceneId);
    executedCount++;
  }

  return { state: current, executedCount };
}

/**
 * Process queued actions from concurrent submissions
 */
async function processQueuedActions(
  state: GameState,
  sceneId: string,
  turnId: string
): Promise<{ state: GameState; processedCount: number }> {
  let current = state;
  const lock = current.sceneLocks?.[sceneId];
  if (!lock?.queue?.length) return { state: current, processedCount: 0 };

  const queue = [...lock.queue];
  let processedCount = 0;

  current = {
    ...current,
    sceneLocks: {
      ...current.sceneLocks,
      [sceneId]: { ...lock, queue: [] }
    }
  };

  const combat = current.activeCombats[sceneId];
  if (!combat?.isActive) return { state: current, processedCount: 0 };

  for (const queuedAction of queue) {
    const characterId = Object.keys(current.entities).find(id => {
      const e = current.entities[id];
      return e.type === "player" && (e.data as any).userId === queuedAction.userId;
    });

    if (!characterId) continue;

    if (combat.activeCharacterId !== characterId) continue;

    const targetId = combat.enemyIds.find(id => {
      const e = current.entities[id];
      return e && e.status !== "destroyed" && (e.data as any).hp > 0;
    });

    if (!targetId) break;

    const combatResult = resolveCombatAction(current, characterId, targetId, {
      characterId,
      intent: "combat",
      actionText: queuedAction.action,
      targetEntityId: targetId
    } as ActionIntent);
    current = combatResult.newState;

    const termination = checkCombatTermination(current, sceneId);
    if (termination.combatEnded) {
      current = resolveCombat(current, sceneId);
      break;
    }

    current = nextCombatTurn(current, sceneId);
    const npcResult = await executeNPCTurns(current, sceneId, turnId);
    current = npcResult.state;

    processedCount++;
  }

  return { state: current, processedCount };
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
      // 2.1: Handle Discovery Approval System Signals
      if (content.startsWith("[SYSTEM_ACCEPT]")) {
          console.log(`[ENGINE] Discovery ACCEPTED: ${content}`);
          
          // Get the pending intent/discovery from state if needed, or parse from message
          // For now, we resume and the narrator will finalize the impact
          gameState.phase = "RESOLUTION";
          
          // Formalize the discovery into the player's learned list
          const p = gameState.entities[effectiveActorId];
          if (p && p.type === "player") {
              const discoveryName = content.replace("[SYSTEM_ACCEPT]", "").trim();
              const discoveryId = `discovered-${discoveryName.toLowerCase().replace(/\s+/g, '-')}`;
              
              // Add reference to character
              if (!p.data.learnedActionIds) p.data.learnedActionIds = [];
              if (!p.data.learnedActionIds.includes(discoveryId)) {
                  p.data.learnedActionIds.push(discoveryId);
              }

              // The actual ACTION entity usually exists or is proposed. 
              // RuleInterpreter proposed it, here we ensure it's in the global registry.
              // Note: In a real system, we'd store the full proposedAction object in GameState.entities
          }
      }

      if (content.startsWith("[SYSTEM_DECLINE]")) {
          console.log(`[ENGINE] Discovery DECLINED`);
          gameState.phase = "RESOLUTION";
          // Narrator will handle the 'failure' to discover/execute
      }

      // 2.2: Handle Interactive Trading Signals
      if (content.startsWith("[SYSTEM_TRADE_ACCEPT]")) {
          gameState.phase = "RESOLUTION";
          // TODO: Actually execute the transaction in the next block once we have the deal details
          engineDirective = { type: "SYSTEM_NOTE", reason: "Trade accepted by player." };
      }

      if (content.startsWith("[SYSTEM_TRADE_COUNTER]")) {
          const newOffer = parseInt(content.replace("[SYSTEM_TRADE_COUNTER]", "").trim());
          const { evaluateCounterOffer } = require("@/lib/game/tradingSystem");
          // Needs merchantId, itemId from state - for now mock
          gameState.phase = "TRADING";
          engineDirective = { type: "SYSTEM_NOTE", reason: `Player countered with ${newOffer}g.` };
      }

      if (content.startsWith("[SYSTEM_TRADE_REJECT]")) {
          gameState.phase = "PLAYER_INPUT";
          console.log("[ENGINE] Trade rejected by player.");
          return sendAIResponse({ text: "The deal is off.", signals: { schemaVersion: 1 } } as any, campaignId, gameState, turnId, currentSceneId!);
      }

      // 2.3: Handle Group Sync Signals
      if (content.startsWith("[SYSTEM_SYNC_ACCEPT]")) {
          const responderId = content.replace("[SYSTEM_SYNC_ACCEPT]", "").trim();
          const { resolveSyncResponse } = require("@/lib/game/syncSystem");
          const syncResult = resolveSyncResponse(gameState, responderId, true);
          gameState = syncResult.newState;
          
          if (syncResult.resolved) {
              engineDirective = { type: "SYSTEM_NOTE", reason: syncResult.success ? "Group action APPROVED." : "Group action DECLINED." };
          } else {
              // Still waiting for others, return early to avoid narration
              await GameDB.runInTransaction(async (transaction) => {
                  const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
                  transaction.update(docRef, gameState as any);
              });
              return new Response(JSON.stringify({ status: "WAITING_FOR_PARTY" }), { status: 200 });
          }
      }

      if (content.startsWith("[SYSTEM_SYNC_REJECT]")) {
          const responderId = content.replace("[SYSTEM_SYNC_REJECT]", "").trim();
          const { resolveSyncResponse } = require("@/lib/game/syncSystem");
          const syncResult = resolveSyncResponse(gameState, responderId, false);
          gameState = syncResult.newState;
          engineDirective = { type: "SYSTEM_NOTE", reason: "Group action REJECTED." };
      }

      // 2.4: Handle Direct System Actions (Bypass Intent Classification)
      if (content.startsWith("[SYSTEM_ACTION_")) {
          const command = content.replace("[SYSTEM_ACTION_", "").replace("]", "").trim();
          const { processSystemCommand } = require("@/lib/game/sceneManager");
          const systemResult = processSystemCommand(gameState, userId, command);
          gameState = systemResult.newState;
          
          if (systemResult.error) {
              return sendAIResponse({ text: `**[SYSTEM ERROR]**\n\n${systemResult.error}`, signals: { schemaVersion: 1 } } as any, campaignId, gameState, turnId, currentSceneId!);
          }

          engineDirective = { 
              type: "SYSTEM_NOTE", 
              reason: `Direct engine command: ${command}`,
              payload: { ...systemResult.payload, narrationRequired: systemResult.narrationRequired }
          };

          // Generate calculation text early if available
          let calculationText = "";
          if (systemResult.payload) {
              if (command === "SEARCH" && systemResult.payload.roll) {
                  const roll = systemResult.payload.roll;
                  calculationText = `[CALCULATION]\n**Perception:** ${roll.naturalResult} + ${roll.modifier} = **${roll.result}** (DC ${roll.difficultyClass}) -> ${roll.success ? "Success" : "Failure"}`;
              } else if (command === "REST_SHORT") {
                  calculationText = `[CALCULATION]\nUsed **${systemResult.payload.hitDiceUsed}** Hit Dice. Recovered **${systemResult.payload.hpRecovered}** HP.`;
              } else if (command === "REST_LONG") {
                   calculationText = `[CALCULATION]\nRest successful. Consumed: ${systemResult.payload.consumed.map((c:any) => `${c.quantity}x ${c.name}`).join(", ") || "None"}.`;
              }
          }

          // Proceed to narration with the mechanical result
          const aiResult = await generateValidatedNarration(campaignId, gameState, effectiveActorId, engineDirective);
          
          // Prepend calculation if exist
          if (calculationText) {
              aiResult.text = `${calculationText}\n\n${aiResult.text}`;
          }

          // Commit & Return
          await GameDB.runInTransaction(async (transaction) => {
              const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
              transaction.update(docRef, { ...gameState, sceneLocks: { ...gameState.sceneLocks, [currentSceneId!]: { ...gameState.sceneLocks[currentSceneId!], isLocked: false } } } as any);
          });

          return sendAIResponse(aiResult, campaignId, gameState, turnId, currentSceneId!);
      }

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
                const merchantId = findNearestMerchant(gameState, currentSceneId!) || "unknown-merchant";
                const { evaluateCounterOffer } = require("@/lib/game/tradingSystem");
                
                // For now, if price not specified, assume base price
                const playerOffer = intent.metadata?.itemName ? 50 : 0; 
                const evaluation = evaluateCounterOffer(gameState, effectiveActorId, merchantId, "potion-healing-basic", playerOffer); // Mock item for now

                gameState.phase = "TRADING";
                const tradeSignal = {
                    text: `[TRADE] You open negotiations with the merchant.`,
                    signals: {
                        schemaVersion: 1,
                        tradeDeal: {
                            npcName: gameState.entities[merchantId]?.name || "The Merchant",
                            itemName: intent.metadata?.itemName || "Item",
                            basePrice: 100,
                            currentOffer: playerOffer,
                            merchantCounter: evaluation.counterPrice
                        }
                    }
                };

                await GameDB.runInTransaction(async (transaction) => {
                    const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
                    transaction.update(docRef, gameState as any);
                });

                return sendAIResponse(tradeSignal as any, campaignId, gameState, turnId, currentSceneId!);
            }

             // COMBAT EXECUTION HANDLING (If we are ALREADY in combat)
            const activeCombat = gameState.activeCombats[currentSceneId!];
            if (activeCombat?.isActive && intent.intent === "combat") {
                 // TURN-ORDER GUARD: Block out-of-turn actions (Bug Fix #2)
                 if (activeCombat.activeCharacterId !== effectiveActorId) {
                     await GameDB.runInTransaction(async (transaction) => {
                         const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
                         transaction.update(docRef, {
                             sceneLocks: {
                                 ...gameState.sceneLocks,
                                 [currentSceneId!]: { ...gameState.sceneLocks[currentSceneId!], isLocked: false }
                             }
                         });
                     });
                     return new Response("It's not your turn yet.", { status: 403 });
                 }

                 const { resolveCombatAction: resolveCombatActionImport, applyDamage } = require('@/lib/game/combatResolver');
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

                     // Advance turn and execute NPC actions (Bug Fix #3)
                     gameState = nextCombatTurn(gameState, currentSceneId!);
                     const npcResult = await executeNPCTurns(gameState, currentSceneId!, turnId);
                     gameState = npcResult.state;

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
            // CHECK FOR GROUP SYNC (Ready Check)
            // Triggered by GROUP_ACTION intent or manual detection
            if (intent.evaluation === "PROPOSE_ACTION") {
                const { validateSyncEligibility, createGroupActionRequest } = require("@/lib/game/syncSystem");
                
                // Get all other players in the party
                const otherPlayers = Object.values(gameState.entities)
                    .filter(e => e.type === "player" && e.id !== effectiveActorId);
                
                const targets = otherPlayers.map(e => e.id);
                
                if (targets.length === 0) {
                    console.log("[ENGINE] No other players to sync with. Proceeding as single action.");
                    // Let the loop continue to process as a normal action
                } else {
                    const eligibility = validateSyncEligibility(gameState, effectiveActorId, targets);
                    if (eligibility.eligible) {
                        gameState = createGroupActionRequest(gameState, effectiveActorId, targets, content);
                        
                        const syncSignal = {
                            text: `[SYNC] You propose a synchronized action: "${content}". Waiting for the party to confirm.`,
                            signals: {
                                schemaVersion: 1,
                                groupAction: gameState.groupAction
                            }
                        };

                        await GameDB.runInTransaction(async (transaction) => {
                            const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
                            transaction.update(docRef, gameState as any);
                        });

                        return sendAIResponse(syncSignal as any, campaignId, gameState, turnId, currentSceneId!);
                    } else {
                        console.warn(`[ENGINE] Sync DECLINED: ${eligibility.reason}`);
                    }
                }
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

      // 2.5: Gating for PENDING_APPROVAL (Dynamic Discovery / Uncertainty)
      if (gameState.phase === "PENDING_APPROVAL") {
          console.log(`[ENGINE] Transitioned to PENDING_APPROVAL. Halting for user input.`);
          
          // Construct a specialized response that doesn't narrare resolution yet
          const approvalSignal = {
              text: `[ACTION] You prepare to ${intentsToProcess[0]?.actionText || content}. I need a bit more clarity.`,
              signals: { 
                  schemaVersion: 1, 
                  intent: intentsToProcess[0],
                  requestCombatCheck: false,
                  requiresApproval: true,
                  isUncertain: intentsToProcess[0]?.isUncertain
              }
          };

          await GameDB.runInTransaction(async (transaction) => {
              const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
              transaction.update(docRef, gameState as any);
          });

          return sendAIResponse(approvalSignal as any, campaignId, gameState, turnId, currentSceneId!);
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

      // 5.5 PROCESS QUEUED ACTIONS (Bug Fix #1)
      const queueResult = await processQueuedActions(gameState, currentSceneId!, turnId);
      gameState = queueResult.state;
      if (queueResult.processedCount > 0) {
        console.log(`[ENGINE] Processed ${queueResult.processedCount} queued actions from queue.`);
      }

      // 6. PHASE TRANSITION MANAGEMENT
      // Explicitly set the phase for the next turn
      // Note: Combat logic relies on activeCombats state, not a separate COMBAT phase
      gameState.phase = "PLAYER_INPUT";

      // 7. Atomic Release & Commit


      // 7. Atomic Release & Commit
      await GameDB.runInTransaction(async (transaction) => {
        const docRef = GameDB.gamesDeps.doc(db, "games", campaignId);
        const snap = await transaction.get(docRef);
        if (!snap.exists()) return;
        const latestState = snap.data() as GameState;

        // Perform a "Patch Merge" to avoid overwriting changes in other scenes
        // Only state that is scene-local or protected by the lock should be updated from local gameState
        const updates: any = {
          entities: { ...(latestState.entities || {}), ...(gameState!.entities || {}) },
          memories: gameState!.memories || [],
          turnCount: gameState!.turnCount || 0,
          activeCombats: { ...(latestState.activeCombats || {}), ...(gameState!.activeCombats || {}) },
          sceneLocks: {
            ...(latestState.sceneLocks || {}),
            [currentSceneId!]: { ...(latestState.sceneLocks?.[currentSceneId!] || { isLocked: false, queue: [] }), isLocked: false }
          }
        };

        if (gameState!.phase && gameState!.phase !== latestState.phase) {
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

  // Final Delivery: Segmented Streaming [ACTION] vs [CALCULATION] vs [RESOLUTION]
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      // Split into segments
      const segments = aiResult.text.split(/(\[NARRATION\]|\[ACTION\]|\[CALCULATION\]|\[RESOLUTION\])/);
      let currentType = "";

      for (const segment of segments) {
          const s = segment.trim();
          if (!s) continue;

          if (s === "[NARRATION]") { currentType = "NARRATION"; continue; }
          if (s === "[ACTION]") { currentType = "ACTION"; continue; }
          if (s === "[CALCULATION]") { currentType = "CALCULATION"; continue; }
          if (s === "[RESOLUTION]") { currentType = "RESOLUTION"; continue; }

          if (currentType === "NARRATION") {
              controller.enqueue(encoder.encode("**Situation:** "));
          } else if (currentType === "ACTION") {
              controller.enqueue(encoder.encode("\n\n**Action:** "));
          } else if (currentType === "CALCULATION") {
              controller.enqueue(encoder.encode("\n> **Engine calculation:** "));
          } else if (currentType === "RESOLUTION") {
              controller.enqueue(encoder.encode("\n\n**Resolution:** "));
          }

          const chunks = s.split(" ");
          for (const chunk of chunks) {
              controller.enqueue(encoder.encode(chunk + " "));
              // Faster streaming for mechanical parts, slightly slower for narrative
              await new Promise((r) => setTimeout(r, currentType === "CALCULATION" ? 5 : 20));
          }

          if (currentType === "ACTION" || currentType === "NARRATION") {
              await new Promise((r) => setTimeout(r, 600)); // Suspense beat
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
