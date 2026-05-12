import { GameState, ActionIntent } from "@/lib/types/game";
import { WorldEntity, LocationData, isLocationEntity, isItemEntity } from "@/lib/types/entity";
import { 
  checkCombatProbability, 
  shouldAutoTriggerCombat, 
  assessActionRisk,
  CombatCheckResult
} from "./combatLogic";
import { getEntities, getEntitiesByType, tickGameEngine } from "./entityHelpers";

/**
 * Validates if an action intent is mechanically possible
 */
export function validateIntent(
  state: GameState,
  intent: ActionIntent
): { valid: boolean; reason?: string } {
  // Resolve userId from characterId
  const character = state.entities[intent.characterId];
  const userId = (character?.data as any)?.userId || intent.characterId;

  // 1. Basic phase check
  if (state.phase !== "PLAYER_INPUT" && state.phase !== "INTENT_EVALUATION") {
    return { valid: false, reason: "Actions only allowed during PLAYER_INPUT or INTENT_EVALUATION phase." };
  }

  // 2. Control & PvP Checks
  const controllerId = (character?.data as any)?.controllerId;
  const isHumanActing = intent.characterId === userId; // Simplified: check if acting character matches owner
  
  // If controlled by someone else, reject if it's a "Free Choice" action
  if (controllerId && controllerId !== intent.characterId && isHumanActing) {
    return { valid: false, reason: "You are currently under a status effect (e.g. Charmed) and cannot act freely." };
  }

  // PvP Check
  if (intent.targetEntityId) {
    const target = state.entities[intent.targetEntityId];
    if (target && target.type === "player" && !state.campaignSeed.pvpEnabled) {
      if (["combat", "magic"].includes(intent.intent)) {
        return { valid: false, reason: "PvP is currently disabled in this campaign." };
      }
    }
  }

  // 3. Intent-specific validation
  switch (intent.intent) {
    case "movement":
      if (!intent.targetEntityId) return { valid: false, reason: "Movement requires a target location." };
      const currentLoc = getCurrentScene(state, userId);
      if (!currentLoc) return { valid: false, reason: "Current location unknown." };
      
      // Check if in combat - cannot move away easily if in combat
      const sceneId = currentLoc.id;
      if (state.activeCombats[sceneId]?.isActive) {
        return { valid: false, reason: "You cannot move to a new scene while in combat. Disengage or flee first." };
      }

      if (!currentLoc.data.connectedLocationIds.includes(intent.targetEntityId)) {
        return { valid: false, reason: "Target location is not connected to your current position." };
      }
      break;

    case "combat":
      const loc = getCurrentScene(state, userId);
      if (loc && state.activeCombats[loc.id]?.isActive) break; // Already in combat
      // Potential validation: Are there enemies nearby?
      break;

    case "exploration":
      // Always allowed in exploration scenes
      break;
  }

  return { valid: true };
}

/**
 * Result of a scene management operation
 */
export interface SceneOperationResult {
  newState: GameState;
  combatTriggered: boolean;
  combatCheckResult?: CombatCheckResult;
  saveRequired: boolean;
  narrationRequired: boolean;
  decision?: "ALLOW" | "ROLL_REQUIRED" | "DENY" | "PROPOSE_ENTITY" | "PROPOSE_SPELL" | "PROPOSE_ACTION"; // NEW: Engine decision
  isUncertain?: boolean; // NEW: Triggers UI approval popup
  message?: string;
  error?: string;
  payload?: any; // NEW: Mechanical calculation data for UI
}



/**
 * Helper to get the current location entity for a specific user
 */
export function getCurrentScene(state: GameState, userId: string): (WorldEntity & { data: LocationData }) | undefined {
  const sceneId = state.playerPositions[userId] || state.scene.location;
  const entity = state.entities[sceneId];
  
  if (entity && isLocationEntity(entity)) {
    return entity as WorldEntity & { data: LocationData };
  }
  
  return undefined;
}


/**
 * Transitions a specific player to a new scene
 */
export function transitionToScene(
  state: GameState,
  userId: string,
  newSceneId: string,
  force: boolean = false
): SceneOperationResult {
  const sceneEntity = state.entities[newSceneId];
  
  if (!sceneEntity || !isLocationEntity(sceneEntity)) {
    throw new Error(`Invalid scene transition: Entity ${newSceneId} not found or is not a location.`);
  }

  const location = sceneEntity as WorldEntity & { data: LocationData };
  const currentScene = getCurrentScene(state, userId);
  
  // 1. Exit Validation (Gating)
  if (currentScene && !force) {
    // A. 3-Turn Minimum
    if (currentScene.data.turnCounter < 3) {
      return {
        newState: state,
        combatTriggered: false,
        saveRequired: false,
        narrationRequired: true,
        error: `[SYSTEM] You must spend at least 3 turns in ${currentScene.name} before leaving. (${currentScene.data.turnCounter}/3)`
      };
    }

    // B. Goal Completion
    if (currentScene.data.goal.requiredByEngine && currentScene.data.goal.status !== "COMPLETED") {
      return {
        newState: state,
        combatTriggered: false,
        saveRequired: false,
        narrationRequired: true,
        error: `[NARRATIVE] You cannot leave yet. ${currentScene.data.goal.description}`
      };
    }
  }

  // 2. Weighted Danger Propagation
  // Strongest to directly connected scenes, rapid decay with distance.
  const propagatedEntities = { ...state.entities };
  if (currentScene) {
    const propagationBase = currentScene.data.dangerLevel * 0.15; // Increased base for immediate neighbors
    
    // Level 1: Immediate neighbors
    currentScene.data.connectedLocationIds.forEach(id => {
      const adjacent = propagatedEntities[id];
      if (adjacent && isLocationEntity(adjacent)) {
        const adjLoc = adjacent as WorldEntity & { data: LocationData };
        let newDanger = Math.min(1.0, adjLoc.data.dangerLevel + propagationBase);

        // D. Soft Bias: Propagation and Global Hardening
        // Propagate danger from neighbors to this adjacent location
        const neighborsOfAdjacent = getEntities(state, adjLoc.data.connectedLocationIds).filter(isLocationEntity);
        const avgNeighborDanger = neighborsOfAdjacent.reduce((acc, n) => acc + n.data.dangerLevel, 0) / (neighborsOfAdjacent.length || 1);
        
        // Find global max difficulty reached to apply soft bias
        const allLocations = getEntitiesByType(state, "location").filter(isLocationEntity) as (WorldEntity & { data: LocationData })[];
        const globalMaxDifficulty = Math.max(...allLocations.map(l => l.data.maxDifficultyReached || 0));
        const biasModifier = globalMaxDifficulty * 0.05; // 5% of max diff becomes danger bias

        newDanger = Math.min(1.0, newDanger + (avgNeighborDanger * 0.2) + biasModifier);

        propagatedEntities[id] = {
          ...adjLoc,
          data: { ...adjLoc.data, dangerLevel: newDanger },
          lastModified: Date.now()
        } as WorldEntity;

        // Level 2: Neighbors of neighbors (Decay)
        const decayAmount = propagationBase * 0.3; // Rapid decay
        adjLoc.data.connectedLocationIds.forEach(subId => {
          if (subId === currentScene.id) return; // Don't propagate back
          const subAdjacent = propagatedEntities[subId];
          if (subAdjacent && isLocationEntity(subAdjacent)) {
            const subLoc = subAdjacent as WorldEntity & { data: LocationData };
            const subDanger = Math.min(1.0, subLoc.data.dangerLevel + decayAmount);
            propagatedEntities[subId] = {
              ...subLoc,
              data: { ...subLoc.data, dangerLevel: subDanger },
              lastModified: Date.now()
            } as WorldEntity;
          }
        });
      }
    });

    // Reset current scene danger level to starting level
    propagatedEntities[currentScene.id] = {
      ...currentScene,
      data: {
        ...currentScene.data,
        dangerLevel: currentScene.data.startingDangerLevel
      },
      lastModified: Date.now()
    } as WorldEntity;
  }
  
  // 3. Update the state
  const newState: GameState = {
    ...state,
    entities: propagatedEntities,
    playerPositions: {
      ...state.playerPositions,
      [userId]: newSceneId
    },
    memories: state.memories || []
  };

  // 4. Memory Lifecycle: Scene Eviction & Activation (Hardened 4.5)
  const oldSceneId = currentScene?.id;
  let updatedMemories = [...(state.memories || [])];

  if (oldSceneId && oldSceneId !== newSceneId) {
    // Check if any other player is still in the old scene
    const otherPlayersInOldScene = Object.entries(newState.playerPositions).some(([uid, pos]) => uid !== userId && pos === oldSceneId);
    if (!otherPlayersInOldScene) {
      // Last player left: deactivate scene memories
      updatedMemories = updatedMemories.map(m => 
        (m.scope === "scene" && m.targetId === oldSceneId) ? { ...m, active: false } : m
      );
    }
  }

  // Always activate target scene memories
  updatedMemories = updatedMemories.map(m => {
    const isTarget = m.scope === "scene" && 
      String(m.targetId).localeCompare(String(newSceneId), undefined, { sensitivity: 'base' }) === 0;
    
    if (isTarget) {
      return { ...m, active: true };
    }
    return m;
  });
  
  newState.memories = updatedMemories;

  // Sync global scene if it's the host or if no global scene set
  if (userId === state.campaignId) {
    newState.scene = {
      ...newState.scene,
      location: newSceneId,
      description: location.description
    };
  }

  // 4. JOIN COMBAT if already active in target scene
  const characterId = Object.keys(state.entities).find(id => {
    const ent = state.entities[id];
    return ent.type === "player" && (ent.data as any).userId === userId;
  }) || userId;

  const targetCombat = newState.activeCombats[newSceneId];
  if (targetCombat?.isActive) {
    if (!targetCombat.turnOrder.includes(characterId)) {
      newState.activeCombats[newSceneId] = {
        ...targetCombat,
        turnOrder: [...targetCombat.turnOrder, characterId],
      };
    }
  }

  // Mark as discovered
  const newLocation = newState.entities[newSceneId] as WorldEntity & { data: LocationData };
  if (!newLocation.data.isDiscovered) {
    newState.entities[newSceneId] = {
      ...newLocation,
      data: { ...newLocation.data, isDiscovered: true },
      lastModified: Date.now()
    } as WorldEntity;
  }

  console.log(`[ENGINE] User ${userId} transitioned to ${newLocation.name} (Danger: ${newLocation.data.dangerLevel.toFixed(2)})`);

  // 4. Combat Trigger Check
  const difficulty = (state.campaignSeed as any).difficulty || "Balanced"; 
  const autoTrigger = shouldAutoTriggerCombat(newLocation.data.dangerLevel, difficulty);

  if (autoTrigger) {
    console.log(`[ENGINE] Combat AUTO-TRIGGERED on entry to ${newLocation.name}!`);
  }

  return {
    newState,
    combatTriggered: autoTrigger,
    saveRequired: true,
    narrationRequired: true,
    message: autoTrigger ? "Combat triggered on entry!" : `Entered ${location.name}.`
  };
}

/**
 * Processes a player action, assessing risk and potentially triggering combat
 */
export function processPlayerAction(
  state: GameState,
  userId: string,
  actionText: string,
  aiRequestedCombatCheck: boolean = false,
  intent?: ActionIntent
): SceneOperationResult {
  const currentScene = getCurrentScene(state, userId);
  if (!currentScene) {
    return { newState: state, combatTriggered: false, saveRequired: false, narrationRequired: false };
  }

  // 0. Formal Intent Evaluation (Hardening 4.6+)
  if (state.phase === "INTENT_EVALUATION" && intent) {
    const validation = validateIntent(state, intent);
    if (!validation.valid || intent.evaluation === "DENY") {
      return { 
        newState: { ...state, phase: "PLAYER_INPUT" }, 
        combatTriggered: false, 
        saveRequired: false, 
        narrationRequired: true, 
        decision: "DENY",
        error: validation.reason || intent.reason || "Action denied by engine."
      };
    }

    // Handle Proposals (Entity/Spell/Action) or Uncertainty
    if (intent.evaluation === "PROPOSE_ENTITY" || intent.evaluation === "PROPOSE_SPELL" || intent.evaluation === "PROPOSE_ACTION" || intent.isUncertain) {
       // Transition to PENDING_APPROVAL if uncertain or if it's a discovery that requires confirmation
       const needsApproval = intent.isUncertain || intent.evaluation === "PROPOSE_ACTION";
       
       return {
         newState: { ...state, phase: needsApproval ? "PENDING_APPROVAL" : "RESOLUTION" },
         combatTriggered: false,
         saveRequired: false,
         narrationRequired: false,
         decision: intent.evaluation as any,
         isUncertain: intent.isUncertain
       };
    }

    // Determine if a roll is required based on AI evaluation VS Engine risk
    const engineeringRisk = assessActionRisk(intent.actionText);
    const requiresRoll = intent.evaluation === "REQUIRES_ROLL" || engineeringRisk > 0.3 || ["combat", "magic", "stealth"].includes(intent.intent);
    
    if (requiresRoll) {
       return {
         newState: { ...state, phase: "PLAYER_INPUT" }, // Back to input for the roll
         combatTriggered: false,
         saveRequired: false,
         narrationRequired: false,
         decision: "ROLL_REQUIRED",
         message: intent.reason || `A roll is required for ${intent.intent}.`
       };
    }

    return {
      newState: { ...state, phase: "RESOLUTION" },
      combatTriggered: false,
      saveRequired: false,
      narrationRequired: false,
      decision: "ALLOW"
    };
  }

  // 2. Assess action risk and increment turn counter FOR THIS SCENE
  const textToAnalyze = intent?.actionText || actionText;
  const riskFactor = assessActionRisk(textToAnalyze);
  let combatTriggered = false;
  let checkResult: CombatCheckResult | undefined;

  const newDangerLevel = Math.min(1.0, currentScene.data.dangerLevel + riskFactor);
  const newTurnCounter = currentScene.data.turnCounter + 1;
  
  if (riskFactor > 0) {
    console.log(`[ENGINE] Danger Accumulation in ${currentScene.name}: ${currentScene.data.dangerLevel.toFixed(2)} -> ${newDangerLevel.toFixed(2)} (Risk: ${riskFactor})`);
  }

  const newState: GameState = {
    ...state,
    turnCount: (state.turnCount || 0) + 1,
    entities: {
      ...state.entities,
      [currentScene.id]: {
        ...currentScene,
        data: {
          ...currentScene.data,
          dangerLevel: newDangerLevel,
          turnCounter: newTurnCounter
        },
        lastModified: Date.now()
      } as WorldEntity    
    }
  };

  // 3. Combat Trigger Logic (Hybrid Deterministic/Probabilistic)
  const isExplicitHostility = intent?.intent === "combat" && !intent.isFlavor;

  if (isExplicitHostility) {
    // A. DETERMINISTIC TRIGGER: Overt physical/magical hostility
    combatTriggered = true;
    checkResult = {
        combatTriggered: true,
        currentDangerLevel: newDangerLevel,
        reason: "Active Hostility (Attack/Combat Action)"
    };
    console.log(`[ENGINE] Combat FORCED by Hostile Intent in ${currentScene.name}!`);
  } 
  else if (aiRequestedCombatCheck || riskFactor > 0) {
    // B. PROBABILISTIC TRIGGER: Social aggression, failed stealth, or rising tension
    checkResult = checkCombatProbability(newDangerLevel);
    combatTriggered = checkResult.combatTriggered;
    
    if (combatTriggered) {
      console.log(`[ENGINE] Combat Triggered (Probability) in ${currentScene.name}! (Danger: ${newDangerLevel.toFixed(2)})`);
    }
  }

  if (combatTriggered) {
      const characterId = Object.keys(state.entities).find(id => {
        const ent = state.entities[id];
        return ent.type === "player" && (ent.data as any).userId === userId;
      }) || userId;

      // Mark combat as scene-local in the NEW structure
      newState.activeCombats[currentScene.id] = {
        isActive: true,
        round: 1,
        enemyIds: [], // To be populated by orchestration
        turnOrder: [characterId], // Initial turn order (simple)
        activeCharacterId: characterId,
        turnCount: 1,
      };
  }

  // 5. Finalize turn and perform maintenance
  const finalizeState = tickGameEngine(newState);

  // Determine if narration is required
  const isSilentAction = actionText.toLowerCase().trim() === "wait" || actionText.toLowerCase().trim() === ".";
  const narrationRequired = !isSilentAction || combatTriggered;

  return {
    newState: finalizeState,
    combatTriggered,
    combatCheckResult: checkResult,
    saveRequired: combatTriggered,
    narrationRequired,
    message: combatTriggered ? "Conflict arises!" : undefined
  };
}

/**
 * Processes a direct system command (bypassing LLM intent classification)
 */
export function processSystemCommand(
  state: GameState,
  userId: string,
  command: string,
  payload?: any
): SceneOperationResult {
  const currentScene = getCurrentScene(state, userId);
  const characterId = Object.keys(state.entities).find(id => {
    const ent = state.entities[id];
    return ent.type === "player" && (ent.data as any).userId === userId;
  }) || userId;
  const character = state.entities[characterId];

  if (!currentScene || !character) {
    return { newState: state, combatTriggered: false, saveRequired: false, narrationRequired: false };
  }

  const { takeShortRest, takeLongRest } = require("./restSystem");
  const { performRoll, getStatModifier } = require("./diceEngine");

  let message = "";
  let newState = { ...state };
  let calculationData: any = {};

  switch (command) {
    case "REST_SHORT":
      const hitDiceToUse = payload?.hitDice || 1;
      const updatedPlayerShort = takeShortRest(character.data, hitDiceToUse);
      newState.entities[characterId] = { ...character, data: updatedPlayerShort, lastModified: Date.now() };
      message = `[REST_SHORT] You take a moment to bind your wounds and catch your breath.`;
      calculationData = { hitDiceUsed: hitDiceToUse, hpRecovered: updatedPlayerShort.hp - (character.data as any).hp };
      break;

    case "REST_LONG":
      const { getInventoryItems, entityToCharacter: e2c } = require("./entityHelpers");
      const inventory = getInventoryItems(e2c(character, state), state).map((i: any) => ({ ref: { id: i.id, quantity: (i.data as any).quantity || 1 }, entity: i }));
      const level = (character.data as any).level || 1;
      const longRestResult = takeLongRest(character.data, level, inventory);
      
      if (longRestResult.success) {
        newState.entities[characterId] = { ...character, data: longRestResult.playerData, lastModified: Date.now() };
        message = `[REST_LONG] ${longRestResult.message}`;
        calculationData = { consumed: longRestResult.consumedItems };
      } else {
        return { newState: state, combatTriggered: false, saveRequired: false, narrationRequired: true, error: longRestResult.message };
      }
      break;

    case "SEARCH":
      const mod = getStatModifier((character.data as any).stats.wis || 10);
      const roll = performRoll({
        characterId,
        type: "d20",
        reason: "Perception Check",
        modifier: mod,
        difficultyClass: 12 // Standard DC for simple search
      });
      message = `[SEARCH] You narrow your eyes, scanning the area for anything out of place.`;
      calculationData = { roll };
      break;

    default:
      return { newState: state, combatTriggered: false, saveRequired: false, narrationRequired: false, error: "Unknown system command." };
  }

  return {
    newState,
    combatTriggered: false,
    saveRequired: true,
    narrationRequired: true,
    message,
    decision: "ALLOW",
    payload: calculationData
  };
}
