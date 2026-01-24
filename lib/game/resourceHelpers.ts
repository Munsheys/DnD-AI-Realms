import { WorldEntity, ResourcesData, Class, isResourcesEntity, ResourceRechargeType } from "@/lib/types/entity";
import { GameState } from "@/lib/types/game";
import { updateEntity } from "./entityHelpers";
import { getHitDieValue } from "./characterSimUtils";

/**
 * Create a Resources entity for a character
 */
export function createResourcesEntity(
  ownerId: string,
  characterClass: Class,
  level: number,
  charismaModifier: number = 0
): WorldEntity & { type: "resources"; data: ResourcesData } {
  const timestamp = Date.now();
  const id = `resources-${ownerId}-${timestamp}`;

  // Calculate spell slots based on class and level
  const spellSlots: Record<number, { current: number; max: number }> = {};
  const casterClasses: Class[] = ["wizard", "sorcerer", "cleric", "druid", "bard", "paladin", "ranger"];
  
  if (casterClasses.includes(characterClass)) {
    // Simplified spell slot progression (full casters)
    for (let slotLevel = 1; slotLevel <= 6; slotLevel++) {
      const requiredLevel = (slotLevel * 2) - 1;
      if (level >= requiredLevel) {
        const maxSlots = slotLevel === 1 ? 4 : slotLevel === 2 ? 3 : 2;
        spellSlots[slotLevel] = { current: maxSlots, max: maxSlots };
      }
    }
  }

  // Warlock spell slots (if warlock)
  const warlockSpellSlots = characterClass === "warlock" ? {
    level: Math.min(5, Math.ceil(level / 2)),
    current: Math.min(4, Math.floor(level / 2) + 1),
    max: Math.min(4, Math.floor(level / 2) + 1)
  } : null;

  // Class feature resources
  const classFeatureResources: Record<string, {
    resourceId: string;
    current: number;
    max: number;
    rechargeType: ResourceRechargeType;
  }> = {};

  // Add class-specific resources
  if (characterClass === "wizard" && level >= 2) {
    classFeatureResources["arcane_recovery"] = {
      resourceId: "arcane_recovery",
      current: Math.floor(level / 2),
      max: Math.floor(level / 2),
      rechargeType: "long_rest"
    };
  }

  if (characterClass === "bard" && level >= 1) {
    classFeatureResources["bardic_inspiration"] = {
      resourceId: "bardic_inspiration",
      current: Math.max(1, charismaModifier),
      max: Math.max(1, charismaModifier),
      rechargeType: "short_rest"
    };
  }

  if (characterClass === "monk" && level >= 1) {
    classFeatureResources["ki_points"] = {
      resourceId: "ki_points",
      current: level,
      max: level,
      rechargeType: "short_rest"
    };
  }

  return {
    id,
    type: "resources",
    name: `Resources: ${ownerId}`,
    description: `Resource tracking for character ${ownerId}`,
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      ownerId,
      combatResources: {
        action: { current: 1, max: 1 },
        bonusAction: { current: 1, max: 1 },
        reaction: { current: 1, max: 1 }
      },
      spellSlots,
      warlockSpellSlots,
      classFeatureResources,
      hitDice: {
        current: level,
        max: level,
        dieType: getHitDieValue(characterClass)
      }
    }
  };
}

/**
 * Consume an action from a character's resources
 */
export function consumeAction(state: GameState, resourcesId: string): { state: GameState; success: boolean; message: string } {
  const resourcesEntity = state.entities[resourcesId];
  if (!resourcesEntity || !isResourcesEntity(resourcesEntity)) {
    return { state, success: false, message: "Resources entity not found" };
  }

  if (resourcesEntity.data.combatResources.action.current <= 0) {
    return { state, success: false, message: "No action remaining this turn" };
  }

  const newState = updateEntity(state, resourcesId, {
    data: {
      ...resourcesEntity.data,
      combatResources: {
        ...resourcesEntity.data.combatResources,
        action: {
          ...resourcesEntity.data.combatResources.action,
          current: resourcesEntity.data.combatResources.action.current - 1
        }
      }
    }
  });

  return { state: newState, success: true, message: "Action consumed" };
}

/**
 * Consume a bonus action from a character's resources
 */
export function consumeBonusAction(state: GameState, resourcesId: string): { state: GameState; success: boolean; message: string } {
  const resourcesEntity = state.entities[resourcesId];
  if (!resourcesEntity || !isResourcesEntity(resourcesEntity)) {
    return { state, success: false, message: "Resources entity not found" };
  }

  if (resourcesEntity.data.combatResources.bonusAction.current <= 0) {
    return { state, success: false, message: "No bonus action remaining this turn" };
  }

  const newState = updateEntity(state, resourcesId, {
    data: {
      ...resourcesEntity.data,
      combatResources: {
        ...resourcesEntity.data.combatResources,
        bonusAction: {
          ...resourcesEntity.data.combatResources.bonusAction,
          current: resourcesEntity.data.combatResources.bonusAction.current - 1
        }
      }
    }
  });

  return { state: newState, success: true, message: "Bonus action consumed" };
}

/**
 * Consume a spell slot from a character's resources
 */
export function consumeSpellSlot(state: GameState, resourcesId: string, level: number, isWarlock: boolean = false): { state: GameState; success: boolean; message: string } {
  const resourcesEntity = state.entities[resourcesId];
  if (!resourcesEntity || !isResourcesEntity(resourcesEntity)) {
    return { state, success: false, message: "Resources entity not found" };
  }

  if (isWarlock) {
    if (!resourcesEntity.data.warlockSpellSlots || resourcesEntity.data.warlockSpellSlots.current <= 0) {
      return { state, success: false, message: "No warlock spell slots remaining" };
    }

    const newState = updateEntity(state, resourcesId, {
      data: {
        ...resourcesEntity.data,
        warlockSpellSlots: {
          ...resourcesEntity.data.warlockSpellSlots!,
          current: resourcesEntity.data.warlockSpellSlots.current - 1
        }
      }
    });

    return { state: newState, success: true, message: `Warlock spell slot consumed (Level ${resourcesEntity.data.warlockSpellSlots.level})` };
  } else {
    if (!resourcesEntity.data.spellSlots[level] || resourcesEntity.data.spellSlots[level].current <= 0) {
      return { state, success: false, message: `No Level ${level} spell slots remaining` };
    }

    const newSlots = { ...resourcesEntity.data.spellSlots };
    newSlots[level] = {
      ...newSlots[level],
      current: newSlots[level].current - 1
    };

    const newState = updateEntity(state, resourcesId, {
      data: {
        ...resourcesEntity.data,
        spellSlots: newSlots
      }
    });

    return { state: newState, success: true, message: `Level ${level} spell slot consumed` };
  }
}

/**
 * Recharge combat resources at the start of a turn
 */
export function rechargeOnTurn(state: GameState, resourcesId: string): GameState {
  const resourcesEntity = state.entities[resourcesId];
  if (!resourcesEntity || !isResourcesEntity(resourcesEntity)) {
    return state;
  }

  return updateEntity(state, resourcesId, {
    data: {
      ...resourcesEntity.data,
      combatResources: {
        action: { current: resourcesEntity.data.combatResources.action.max, max: resourcesEntity.data.combatResources.action.max },
        bonusAction: { current: resourcesEntity.data.combatResources.bonusAction.max, max: resourcesEntity.data.combatResources.bonusAction.max },
        reaction: { current: resourcesEntity.data.combatResources.reaction.max, max: resourcesEntity.data.combatResources.reaction.max }
      }
    }
  });
}

/**
 * Recharge resources on short rest
 */
export function rechargeOnShortRest(state: GameState, resourcesId: string): GameState {
  const resourcesEntity = state.entities[resourcesId];
  if (!resourcesEntity || !isResourcesEntity(resourcesEntity)) {
    return state;
  }

  // Restore warlock spell slots
  const warlockSpellSlots = resourcesEntity.data.warlockSpellSlots ? {
    ...resourcesEntity.data.warlockSpellSlots,
    current: resourcesEntity.data.warlockSpellSlots.max
  } : null;

  // Restore short rest class features
  const classFeatureResources = { ...resourcesEntity.data.classFeatureResources };
  for (const key in classFeatureResources) {
    if (classFeatureResources[key].rechargeType === "short_rest") {
      classFeatureResources[key] = {
        ...classFeatureResources[key],
        current: classFeatureResources[key].max
      };
    }
  }

  return updateEntity(state, resourcesId, {
    data: {
      ...resourcesEntity.data,
      warlockSpellSlots,
      classFeatureResources
    }
  });
}

/**
 * Recharge resources on long rest
 */
export function rechargeOnLongRest(state: GameState, resourcesId: string): GameState {
  const resourcesEntity = state.entities[resourcesId];
  if (!resourcesEntity || !isResourcesEntity(resourcesEntity)) {
    return state;
  }

  // Restore all spell slots
  const spellSlots = { ...resourcesEntity.data.spellSlots };
  for (const level in spellSlots) {
    spellSlots[level] = {
      ...spellSlots[level],
      current: spellSlots[level].max
    };
  }

  // Restore all class features (short rest and long rest)
  const classFeatureResources = { ...resourcesEntity.data.classFeatureResources };
  for (const key in classFeatureResources) {
    if (classFeatureResources[key].rechargeType === "short_rest" || classFeatureResources[key].rechargeType === "long_rest") {
      classFeatureResources[key] = {
        ...classFeatureResources[key],
        current: classFeatureResources[key].max
      };
    }
  }

  const newState = updateEntity(state, resourcesId, {
    data: {
      ...resourcesEntity.data,
      spellSlots,
      classFeatureResources,
      combatResources: {
        action: { current: resourcesEntity.data.combatResources.action.max, max: resourcesEntity.data.combatResources.action.max },
        bonusAction: { current: resourcesEntity.data.combatResources.bonusAction.max, max: resourcesEntity.data.combatResources.bonusAction.max },
        reaction: { current: resourcesEntity.data.combatResources.reaction.max, max: resourcesEntity.data.combatResources.reaction.max }
      }
    }
  });

  // RESTOCK: When a player (or anyone with resources) takes a long rest, 
  // merchants refresh their stock.
  const { restockAllMerchants } = require("./shopInventory");
  return restockAllMerchants(newState);
}
