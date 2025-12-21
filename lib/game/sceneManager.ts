import { GameState, ActionIntent } from "@/lib/types/game";
import { WorldEntity, LocationData, isLocationEntity, isItemEntity } from "@/lib/types/entity";
import { 
  checkCombatProbability, 
  shouldAutoTriggerCombat, 
  assessActionRisk,
  CombatCheckResult
} from "./combatLogic";

/**
 * Validates if an action intent is mechanically possible
 */
export function validateIntent(
  state: GameState,
  intent: ActionIntent
): { valid: boolean; reason?: string } {
  // 1. Basic phase check
  if (state.phase !== "PLAYER_INPUT") {
    return { valid: false, reason: "Actions only allowed during PLAYER_INPUT phase." };
  }

  // 2. Intent-specific validation
  switch (intent.intent) {
    case "movement":
      if (!intent.targetEntityId) return { valid: false, reason: "Movement requires a target location." };
      const currentLoc = getCurrentScene(state);
      if (!currentLoc) return { valid: false, reason: "Current location unknown." };
      if (!currentLoc.data.connectedLocationIds.includes(intent.targetEntityId)) {
        return { valid: false, reason: "Target location is not connected to your current position." };
      }
      break;

    case "combat":
      if (state.combat.isActive) break; // Already in combat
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
  message?: string;
  error?: string;
}



/**
 * Helper to get the current location entity from the game state
 */
export function getCurrentScene(state: GameState): (WorldEntity & { data: LocationData }) | undefined {
  const sceneId = state.scene.location;
  const entity = state.entities[sceneId];
  
  if (entity && isLocationEntity(entity)) {
    return entity as WorldEntity & { data: LocationData };
  }
  
  return undefined;
}

/**
 * Transitions the game state to a new scene
 * Performs automatic combat check based on difficulty thresholds
 */
export function transitionToScene(
  state: GameState,
  newSceneId: string
): SceneOperationResult {
  const sceneEntity = state.entities[newSceneId];
  
  if (!sceneEntity || !isLocationEntity(sceneEntity)) {
    throw new Error(`Invalid scene transition: Entity ${newSceneId} not found or is not a location.`);
  }

  const location = sceneEntity as WorldEntity & { data: LocationData };
  const currentScene = getCurrentScene(state);
  
  console.log(`[transitionToScene] Attempting transition to ${newSceneId}`);
  if (currentScene) {
    console.log(`[transitionToScene] Current scene: ${currentScene.id}, Name: ${currentScene.name}, turnCounter: ${currentScene.data.turnCounter}`);
  } else {
    console.log(`[transitionToScene] No current scene found in state`);
  }

  // 1. Check if we can leave the current scene
  if (currentScene && currentScene.data.turnCounter < 3) {
    console.log(`[transitionToScene] BLOCKED: turnCounter ${currentScene.data.turnCounter} < 3`);
    return {
      newState: state,
      combatTriggered: false,
      saveRequired: false,
      error: `You must spend at least 3 turns in ${currentScene.name} before leaving. (${currentScene.data.turnCounter}/3)`,
      message: `Exit blocked: Insufficient turns.`
    };
  }

  // 2. Propagate danger level to adjacent scenes before leaving
  const propagatedEntities = { ...state.entities };
  if (currentScene) {
    const propagationAmount = currentScene.data.dangerLevel * 0.1;
    currentScene.data.connectedLocationIds.forEach(id => {
      const adjacent = propagatedEntities[id];
      if (adjacent && isLocationEntity(adjacent)) {
        const adjLoc = adjacent as WorldEntity & { data: LocationData };
        propagatedEntities[id] = {
          ...adjLoc,
          data: {
            ...adjLoc.data,
            dangerLevel: Math.min(1.0, adjLoc.data.dangerLevel + propagationAmount)
          },
          lastModified: Date.now()
        };
      }
    });

    // Reset current scene danger level to starting level (as if combat/tension resolved)
    propagatedEntities[currentScene.id] = {
      ...currentScene,
      data: {
        ...currentScene.data,
        dangerLevel: currentScene.data.startingDangerLevel
      },
      lastModified: Date.now()
    };
  }
  
  // 3. Update the state with the new scene
  const newState: GameState = {
    ...state,
    entities: propagatedEntities,
    scene: {
      ...state.scene,
      location: newSceneId,
      description: location.description,
    }
  };

  // Mark as discovered if it wasn't
  const newLocation = newState.entities[newSceneId] as WorldEntity & { data: LocationData };
  if (!newLocation.data.isDiscovered) {
    newState.entities[newSceneId] = {
      ...newLocation,
      data: {
        ...newLocation.data,
        isDiscovered: true
      },
      lastModified: Date.now()
    };
  }

  // 4. Check for automatic combat trigger (high danger on entry)
  const difficulty = (state.campaignSeed as any).difficulty || "Balanced"; 
  const autoTrigger = shouldAutoTriggerCombat(newLocation.data.dangerLevel, difficulty);

  if (autoTrigger) {
    return {
      newState,
      combatTriggered: true,
      saveRequired: true,
      message: "Combat triggered automatically due to high danger at scene entry."
    };
  }

  return {
    newState,
    combatTriggered: false,
    saveRequired: true,
    message: `Entered ${location.name}.`
  };
}

/**
 * Processes a player action, assessing risk and potentially triggering combat
 */
export function processPlayerAction(
  state: GameState,
  actionText: string,
  aiRequestedCombatCheck: boolean = false,
  intent?: ActionIntent
): SceneOperationResult {
  const currentScene = getCurrentScene(state);
  if (!currentScene) {
    return { newState: state, combatTriggered: false, saveRequired: false };
  }

  // 1. Validation
  if (intent) {
    const validation = validateIntent(state, intent);
    if (!validation.valid) {
      return { 
        newState: state, 
        combatTriggered: false, 
        saveRequired: false, 
        error: validation.reason 
      };
    }
  }

  // 2. Assess action risk and increment turn counter
  const textToAnalyze = intent?.actionText || actionText;
  const riskFactor = assessActionRisk(textToAnalyze);
  let combatTriggered = false;
  let checkResult: CombatCheckResult | undefined;

  // 2. Update danger level and turn counter
  const newDangerLevel = Math.min(1.0, currentScene.data.dangerLevel + riskFactor);
  const newTurnCounter = currentScene.data.turnCounter + 1;
  
  const newState: GameState = {
    ...state,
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
      }
    }
  };

  // 3. Roll for combat if AI requested it or if risk was taken
  // The system says: "random using the formula everytime the risky actions are made. and AI requests combat check via signal"
  if (aiRequestedCombatCheck || riskFactor > 0) {
    checkResult = checkCombatProbability(newDangerLevel);
    combatTriggered = checkResult.combatTriggered;
  }

  return {
    newState,
    combatTriggered,
    combatCheckResult: checkResult,
    saveRequired: combatTriggered, // Always save if combat initiates
    message: combatTriggered ? "A hostile encounter has begun!" : undefined
  };
}
