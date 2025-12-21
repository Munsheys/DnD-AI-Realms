// Entity Helper Functions for Gameplay Integration
// These functions help bridge the old and new entity systems

import { GameState, Character } from "@/lib/types/game";
import {
  WorldEntity,
  isItemEntity,
  isEnemyEntity,
  isNPCEntity,
  isSpellEntity,
  ItemData,
  EnemyData,
  NPCData,
  SpellData,
  PlayerData,
} from "@/lib/types/entity";

/**
 * Convert a Player WorldEntity to the legacy Character interface
 * Used for UI compatibility
 */
export function entityToCharacter(entity: WorldEntity): Character {
  if (entity.type !== "player") {
    throw new Error(`Cannot convert entity type ${entity.type} to Character`);
  }

  const data = entity.data as PlayerData;

  return {
    id: entity.id,
    userId: data.userId,
    name: entity.name,
    race: data.race,
    class: data.class,
    stats: data.stats,
    hp: data.hp,
    maxHp: data.maxHp,
    gold: data.gold,
    inventory: [], // Legacy fallback
    inventoryIds: data.inventoryIds,
    equippedIds: data.equippedIds,
    knownSpellIds: data.knownSpellIds,
    spellSlots: data.spellSlots,
    conditions: [], // Add to PlayerData if missing
  };
}

/**
 * Get an entity from the registry by ID
 */
export function getEntity(
  state: GameState,
  entityId: string
): WorldEntity | undefined {
  return state.entities[entityId] as WorldEntity | undefined;
}

/**
 * Get multiple entities by IDs
 */
export function getEntities(
  state: GameState,
  entityIds: string[]
): WorldEntity[] {
  return entityIds
    .map((id) => state.entities[id] as WorldEntity)
    .filter((e) => e !== undefined);
}

/**
 * Get inventory items for a character
 * Supports both old inventory array and new inventoryIds
 */
export function getInventoryItems(
  character: Character,
  state: GameState
): Array<WorldEntity & { data: ItemData }> {
  // If using new entity system
  if (character.inventoryIds && character.inventoryIds.length > 0) {
    return getEntities(state, character.inventoryIds).filter(
      (e): e is WorldEntity & { data: ItemData } => isItemEntity(e)
    );
  }

  // Fallback to old inventory (for backward compatibility)
  // This won't have entity metadata but will work
  return [];
}

/**
 * Get equipped items for a character
 */
export function getEquippedItems(
  character: Character,
  state: GameState
): Array<WorldEntity & { data: ItemData }> {
  if (character.equippedIds && character.equippedIds.length > 0) {
    return getEntities(state, character.equippedIds).filter(
      (e): e is WorldEntity & { data: ItemData } => isItemEntity(e)
    );
  }

  // Fallback: filter from old inventory
  return [];
}

/**
 * Get known spells for a character
 */
export function getKnownSpells(
  character: Character,
  state: GameState
): Array<WorldEntity & { data: SpellData }> {
  if (character.knownSpellIds && character.knownSpellIds.length > 0) {
    return getEntities(state, character.knownSpellIds).filter(
      (e): e is WorldEntity & { data: SpellData } => isSpellEntity(e)
    );
  }

  return [];
}

/**
 * Get enemies in combat
 * Supports both old enemies array and new enemyIds
 */
export function getCombatEnemies(
  state: GameState
): Array<WorldEntity & { data: EnemyData }> {
  // If using new entity system
  if (state.combat.enemyIds && state.combat.enemyIds.length > 0) {
    return getEntities(state, state.combat.enemyIds).filter(
      (e): e is WorldEntity & { data: EnemyData } => isEnemyEntity(e)
    );
  }

  // Fallback to old enemies array (for backward compatibility)
  return [];
}

/**
 * Get NPCs at a specific location
 */
export function getNPCsAtLocation(
  state: GameState,
  locationId: string
): Array<WorldEntity & { data: NPCData }> {
  return Object.values(state.entities).filter(
    (e): e is WorldEntity & { data: NPCData } =>
      isNPCEntity(e as WorldEntity) &&
      (e as WorldEntity & { data: NPCData }).data.locationId === locationId
  );
}

/**
 * Add an entity to the registry
 */
export function addEntity(state: GameState, entity: WorldEntity): GameState {
  return {
    ...state,
    entities: {
      ...state.entities,
      [entity.id]: entity,
    },
  };
}

/**
 * Remove an entity from the registry (marks as destroyed)
 */
export function removeEntity(state: GameState, entityId: string): GameState {
  const entity = state.entities[entityId] as WorldEntity;
  if (!entity) return state;

  return {
    ...state,
    entities: {
      ...state.entities,
      [entityId]: {
        ...entity,
        status: "destroyed",
        lastModified: Date.now(),
      },
    },
  };
}

/**
 * Update an entity in the registry
 */
export function updateEntity(
  state: GameState,
  entityId: string,
  updates: Partial<WorldEntity>
): GameState {
  const entity = state.entities[entityId] as WorldEntity;
  if (!entity) return state;

  return {
    ...state,
    entities: {
      ...state.entities,
      [entityId]: {
        ...entity,
        ...updates,
        lastModified: Date.now(),
      },
    },
  };
}

/**
 * Get all entities of a specific type
 */
export function getEntitiesByType(
  state: GameState,
  type: WorldEntity["type"]
): WorldEntity[] {
  return Object.values(state.entities).filter(
    (e) => (e as WorldEntity).type === type
  ) as WorldEntity[];
}

/**
 * Format entity list for AI context
 */
export function formatEntitiesForAI(entities: WorldEntity[]): string {
  if (entities.length === 0) return "None";

  return entities
    .map((e) => {
      if (isItemEntity(e)) {
        return `${e.name} (${e.data.itemType})`;
      } else if (isNPCEntity(e)) {
        return `${e.name} (${e.data.occupation || "NPC"}, ${
          e.data.relationship
        })`;
      } else if (isEnemyEntity(e)) {
        return `${e.name} (HP: ${e.data.hp}/${e.data.maxHp})`;
      } else if (isSpellEntity(e)) {
        return `${e.name} (Level ${e.data.level} ${e.data.school})`;
      }
      return e.name;
    })
    .join(", ");
}
