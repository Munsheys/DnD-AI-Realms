// Entity Helper Functions for Gameplay Integration
// These functions help bridge the old and new entity systems

import { GameState, Character } from "@/lib/types/game";
import {
  WorldEntity,
  isItemEntity,
  isEnemyEntity,
  isNPCEntity,
  isSpellEntity,
  isLocationEntity,
  isInventoryEntity,
  ItemData,
  EnemyData,
  NPCData,
  SpellData,
  PlayerData,
  BaseCharacterData,
  InventoryData,
} from "@/lib/types/entity";
import { AIChatSignals } from "@/lib/types/ai";

/**
 * Creates a new blank Inventory Entity for a character.
 */
export function createInventory(ownerId: string): WorldEntity & { data: InventoryData } {
  const inventoryId = `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  return {
    id: inventoryId,
    type: "inventory",
    name: "Inventory",
    description: "Item Container",
    createdAt: Date.now(),
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: Date.now(),
    data: {
      ownerId,
      items: [],
      capacity: 100, // Default weight limit
      currentWeight: 0
    }
  };
}

/**
 * Ensures that characters have their linked inventory entities created.
 * Prevents dangling inventoryId/stockInventoryId references.
 */
export function reconcileEntityInventories(state: GameState, entity: WorldEntity): GameState {
  if (!["npc", "enemy", "player"].includes(entity.type)) return state;
  
  const charData = entity.data as BaseCharacterData;
  let newState = state;

  // 1. Regular Inventory
  if (charData.inventoryId && !state.entities[charData.inventoryId]) {
    const inv = createInventory(entity.id);
    inv.id = charData.inventoryId;
    inv.name = `${entity.name}'s Inventory`;
    newState = addEntity(newState, inv);
    console.log(`[ENGINE] Reconciled missing inventory for ${entity.name}: ${inv.id}`);
  }

  // 2. Stock Inventory (for Merchants)
  const npcData = entity.data as NPCData;
  if (npcData.stockInventoryId && !newState.entities[npcData.stockInventoryId]) {
    const stockInv = createInventory(entity.id);
    stockInv.id = npcData.stockInventoryId;
    stockInv.name = `${entity.name}'s Specialized Stock`;
    stockInv.description = "Merchant's tradeable goods";
    newState = addEntity(newState, stockInv);
    console.log(`[ENGINE] Reconciled missing stock inventory for ${entity.name}: ${stockInv.id}`);
    
    // SEED STOCK: First time seeding of merchant goods
    const { seedShopInventory } = require("./shopInventory");
    newState = seedShopInventory(newState, entity.id);
  }

  return newState;
}

/**
 * Records a major world event in the campaign seed.
 * Limits history to prevent prompt bloat.
 */
export function recordWorldEvent(state: GameState, event: string): GameState {
  const worldEvents = [...state.campaignSeed.worldEvents, event];
  // Keep only the most recent 10 events for history pruning
  if (worldEvents.length > 20) {
    worldEvents.shift();
  }

  return {
    ...state,
    campaignSeed: {
      ...state.campaignSeed,
      worldEvents
    }
  };
}

/**
 * Maintenance tick for game systems.
 * Called at the end of each turn update.
 */
export function tickGameEngine(state: GameState): GameState {
  let newState = { ...state };
  
  // 1. Rumor Decay (Soft canon memories with weight)
  if (newState.memories) {
    newState.memories = newState.memories.map(m => {
      if (m.canon === "soft" && m.active) {
        const newWeight = Math.max(0, m.weight - 10);
        return {
          ...m,
          weight: newWeight,
          active: newWeight > 0
        };
      }
      return m;
    });
  }

  return newState;
}

/**
 * Convert a Player WorldEntity to the legacy Character interface
 * Used for UI compatibility
 */
export function entityToCharacter(entity: WorldEntity, state?: GameState): Character {
  if (!["player", "npc", "enemy"].includes(entity.type)) {
    throw new Error(`Cannot convert entity type ${entity.type} to Character`);
  }

  const data = entity.data as BaseCharacterData;

  // Resolve Inventory items if state is provided
  let resolvedInventoryIds: string[] = [];
  if (state && data.inventoryId) {
    const inventoryEntity = state.entities[data.inventoryId];
    if (inventoryEntity && isInventoryEntity(inventoryEntity)) {
      resolvedInventoryIds = inventoryEntity.data.items;
    }
  }

  return {
    id: entity.id,
    userId: (data as any).userId || "npc-id",
    name: entity.name,
    race: data.race,
    class: data.class,
    stats: data.stats,
    hp: data.hp,
    maxHp: data.maxHp,
    gold: data.gold,
    inventory: [], // DEPRECATED
    inventoryIds: resolvedInventoryIds, 
    equippedIds: data.equippedIds,
    knownSpellIds: data.knownSpellIds,
    spellSlots: data.spellSlots,
    conditions: (data as any).conditions || [],
    alignment: (data as any).alignment || { morality: 0, order: 0 },
    learnedActionIds: (data as any).learnedActionIds || [],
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
  if (!entityIds) return [];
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
 * Supports multi-scene activeCombats
 */
export function getCombatEnemies(
  state: GameState,
  sceneId?: string
): Array<WorldEntity & { data: EnemyData }> {
  let enemyIds: string[] = [];

  if (sceneId) {
    const combat = state.activeCombats[sceneId];
    if (combat && combat.enemyIds) {
      enemyIds = combat.enemyIds;
    }
  } else {
    // Collect all enemy IDs from all active combats
    enemyIds = Object.values(state.activeCombats).flatMap(c => c.enemyIds || []);
  }

  if (enemyIds.length > 0) {
    return getEntities(state, enemyIds).filter(
      (e): e is WorldEntity & { data: EnemyData } => isEnemyEntity(e)
    );
  }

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

  // Perform a deep merge for the 'data' field if it exists in the updates
  const newData = updates.data 
    ? { ...entity.data, ...updates.data }
    : entity.data;

  return {
    ...state,
    entities: {
      ...state.entities,
      [entityId]: {
        ...entity,
        ...updates,
        data: newData,
        lastModified: Date.now(),
      } as WorldEntity,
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
        let typeStr = e.data.itemType;
        if (e.type === "weapon") typeStr = "weapon";
        if (e.type === "armor") typeStr = "armor";
        return `${e.name} (${typeStr})`;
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

/**
 * Authoritatively clamps AI-provided entity data to safe engine ranges.
 * Prevents "Power Creep" or "Hallucinated" stats.
 */
function clampEntityData(type: string, data: any): any {
  const clamped = { ...data };

  if (type === "enemy" || type === "npc") {
    // HP Clamping: 1 - 500 (Max for current engine version)
    if (clamped.hp !== undefined) clamped.hp = Math.max(1, Math.min(500, clamped.hp));
    if (clamped.maxHp !== undefined) clamped.maxHp = Math.max(1, Math.min(500, clamped.maxHp));
    
    // Stat Clamping: 1 - 30 (Standard D&D cap)
    if (clamped.stats) {
      Object.keys(clamped.stats).forEach(stat => {
        clamped.stats[stat] = Math.max(1, Math.min(30, clamped.stats[stat]));
      });
    }

    // AC Clamping: 5 - 25
    if (clamped.ac !== undefined) clamped.ac = Math.max(5, Math.min(25, clamped.ac));
  }

  if (["item", "weapon", "armor"].includes(type)) {
    // Cost Clamping: 0 - 10000 gold
    if (clamped.cost !== undefined) clamped.cost = Math.max(0, Math.min(10000, clamped.cost));
    
    // Weight Clamping: 0 - 100 lbs
    if (clamped.weight !== undefined) clamped.weight = Math.max(0, Math.min(100, clamped.weight));
  }

  return clamped;
}

/**
 * Authoritatively applies AI signals to the game state
 * Enforces engine rules like goal approval and combat resolution
 */
export function applyAISignals(
  state: GameState,
  signals: AIChatSignals
): GameState {
  let newState = { ...state };
  console.log(`[ENGINE] Applying AI Signals: ${JSON.stringify(signals)}`);

  // 1. Process Destructions (Authoritative Block)
  if (signals.destroyEntities) {
    signals.destroyEntities.forEach(id => {
      const entity = newState.entities[id];
      if (!entity) return;

      // Block AI from destroying core gameplay entities
      if (["player", "enemy", "npc"].includes(entity.type) && entity.status === "active") {
        console.warn(`[ENGINE] Rejected unauthorized destruction of ${entity.type}: ${entity.name} (ID: ${id})`);
        return;
      }

      console.log(`[ENGINE] Approved destruction: ${entity.name} (type: ${entity.type})`);
      newState = removeEntity(newState, id);
    });
  }

  // 2. Process Creations
  if (signals.createEntities) {
    signals.createEntities.forEach(creation => {
      const timestamp = Date.now();
      
      // Special handling for Locations (Procedural Growth)
      if (creation.type === "location") {
        const charId = state.turnOrder[0]; // Fallback to first player
        const userId = (state.entities[charId]?.data as any)?.userId || charId;
        const currentSceneId = state.playerPositions[userId] || state.scene.location;
        
        // Find a suitable template from the same area if possible
        const currentAreaId = (state.entities[currentSceneId]?.data as any)?.areaId;
        const templates = getEntitiesByType(state, "sceneTemplate").filter(t => (t.data as any).areaId === currentAreaId);
        const templateId = templates[0]?.id || "default-template";

        const { addDynamicScene } = require("./graphGenerator");
        const updatedEntities = addDynamicScene(state.entities, currentSceneId, templateId);
        
        // Find the newly created scene
        const newSceneId = Object.keys(updatedEntities).find(id => id.startsWith('loc-dyn-') && !state.entities[id]);
        if (newSceneId) {
            newState.entities = updatedEntities;
            // Optionally override name/description with AI's specific ones
            newState.entities[newSceneId].name = creation.name;
            newState.entities[newSceneId].description = creation.description;
        }
        return;
      }

        const newEntity: WorldEntity = {
          id: `${creation.type}-${timestamp}-${Math.floor(Math.random() * 1000)}`,
          type: creation.type as any,
          name: creation.name,
          description: creation.description,
          createdAt: timestamp,
          createdBy: "ai",
          status: "active",
          persistence: creation.type === "enemy" ? "scene-local" : "persistent",
          lastModified: timestamp,
          data: clampEntityData(creation.type, creation.data || {})
        } as WorldEntity;
        console.log(`[ENGINE] AI Created Entity (Clamped): ${newEntity.name} (${newEntity.type})`);
        newState = addEntity(newState, newEntity);
        
        // RECONCILE: Ensure sub-entities (inventories) exist
        newState = reconcileEntityInventories(newState, newEntity);
      });
  }

  // 3. Process Modifications (with Engine Approval)
  if (signals.modifyEntities) {
    signals.modifyEntities.forEach(mod => {
      const entity = newState.entities[mod.entityId];
      if (!entity) return;

      // CRITICAL: Block direct stat/hp modification by AI
      if (mod.changes.data && ["player", "enemy", "npc"].includes(entity.type)) {
        const dataMod = mod.changes.data as any;
        if (dataMod.hp !== undefined || dataMod.maxHp !== undefined || dataMod.stats !== undefined || (dataMod as any).ac !== undefined) {
          console.warn(`[ENGINE] Rejected unauthorized data modification for ${entity.name}: Restricted fields (hp, stats, ac) detected.`);
          delete dataMod.hp;
          delete dataMod.maxHp;
          delete dataMod.stats;
          delete (dataMod as any).ac;
        }
      }

      // ENGINE APPROVAL: Goal Completion
      if (isLocationEntity(entity)) {
        const goalStatus = (mod.changes.data as any)?.goal?.status;
        if (goalStatus === "COMPLETED") {
          const locData = entity.data;
          // Rules for approval:
          // A. Must have spent at least 3 turns
          // B. No active combat (simplified check)
          const isCombatActive = newState.activeCombats[entity.id]?.isActive;
          
          if (locData.turnCounter < 3 || isCombatActive) {
            console.warn(`[ENGINE] Rejected goal completion for ${entity.name}: Turn count ${locData.turnCounter}/3 or active combat.`);
            // Remove the status change from the mod
            if (mod.changes.data && (mod.changes.data as any).goal) {
              delete (mod.changes.data as any).goal.status;
            }
          } else {
            // GOAL APPROVED: Record event
            newState = recordWorldEvent(newState, `GOAL ACHIEVED: ${entity.name} - ${locData.goal.description}`);
          }
        }
      }

      newState = updateEntity(newState, mod.entityId, mod.changes);
    });
  }

  // 4. Process Memories (Hardened Step 4.5)
  if (signals.createMemories) {
    // Hard limit: 1 memory proposal per turn (strictly enforced)
    const memoryProposal = signals.createMemories[0];
    if (memoryProposal) {
      const charId = state.activeCharacterId || state.turnOrder[0];
      const userId = (state.entities[charId]?.data as any)?.userId || charId;
      const currentLocationId = state.playerPositions[userId] || state.scene.location;

      let targetId = "global";
      let approved = true;
      let canon: "hard" | "soft" = memoryProposal.canon || "soft";
      let confidence: "high" | "medium" | "low" = "medium";

      // AI proposals default to medium; only Engine or direct Player input can be high
      if (canon === "hard") {
        confidence = "medium"; // Downgraded if from AI, but still hard if verified
      }

      if (memoryProposal.scope === "player") {
        targetId = userId;
      } else if (memoryProposal.scope === "scene") {
        targetId = currentLocationId;
      } else {
        targetId = "global";
      }

      // Hard Canon Validation (Global Only for now)
      if (memoryProposal.scope === "global" && canon === "hard") {
        const worldEvents = state.campaignSeed.worldEvents;
        const questFlags = state.campaignSeed.questFlags;
        const entities = Object.values(state.entities);

        const mentionsEvent = worldEvents.some(e => 
          memoryProposal.description.toLowerCase().includes(e.toLowerCase())
        );
        const mentionsFlag = Object.keys(questFlags).some(f => 
          memoryProposal.description.toLowerCase().includes(f.toLowerCase())
        );
        const mentionsDestroyedEntity = entities.some(ent => 
          ent.status === "destroyed" && memoryProposal.description.toLowerCase().includes(ent.name.toLowerCase())
        );

        if (!mentionsEvent && !mentionsFlag && !mentionsDestroyedEntity) {
          console.warn(`[ENGINE] Global Hard Canon Downgraded: "${memoryProposal.name}" - No authoritative basis found.`);
          canon = "soft";
        }
      }

      if (approved) {
        // Enforce uniqueness (scope + targetId + name)
        const existingMemoryIndex = newState.memories?.findIndex(m => 
          m.scope === memoryProposal.scope && 
          m.targetId === targetId && 
          m.name === memoryProposal.name
        );

        if (existingMemoryIndex !== undefined && existingMemoryIndex >= 0) {
          // Update timestamp and re-activate if re-proposed
          newState.memories = [...(newState.memories || [])];
          newState.memories[existingMemoryIndex] = {
            ...newState.memories[existingMemoryIndex],
            description: memoryProposal.description, // UPDATE: Capture new details
            canon: canon, // UPDATE: Promote to hard if verified
            active: true,
            timestamp: Date.now()
          };
          console.log(`[ENGINE] Memory Refresh (Active): "${memoryProposal.name}"`);
        } else {
          // Max 2 active memories per scope (deactivate oldest if needed)
          const activeMemoriesInScope = newState.memories.filter(m => 
            m.scope === memoryProposal.scope && 
            m.targetId === targetId && 
            m.active
          ).sort((a, b) => a.timestamp - b.timestamp);

          if (activeMemoriesInScope.length >= 2) {
            const oldestId = activeMemoriesInScope[0].id;
            newState.memories = newState.memories.map(m => 
              m.id === oldestId ? { ...m, active: false } : m
            );
            console.log(`[ENGINE] Memory Evicted (Inactive): ${activeMemoriesInScope[0].name}`);
          }

          const newMemory = {
            id: `mem-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            name: memoryProposal.name,
            description: memoryProposal.description,
            scope: memoryProposal.scope,
            targetId,
            source: "ai" as const,
            canon,
            confidence,
            active: true,
            weight: 100, // Full weight for new memories
            timestamp: Date.now()
          };

          // 4.6.3 CANON CONFLICT RESOLUTION
          // If this is Hard Canon, suppress any Soft Canon or Rumors with the same targetId and name overlap
          if (newMemory.canon === "hard") {
            newState.memories = (newState.memories || []).map(m => {
              if (m.targetId === newMemory.targetId && 
                  m.canon === "soft" && 
                  m.active && 
                  (m.name.toLowerCase().includes(newMemory.name.toLowerCase()) || 
                   newMemory.name.toLowerCase().includes(m.name.toLowerCase()))) {
                console.log(`[ENGINE] Canon Conflict: Suppressing soft memory "${m.name}" in favor of hard canon "${newMemory.name}"`);
                return { ...m, active: false };
              }
              return m;
            });
          }

        newState.memories = [...(newState.memories || []), newMemory];
          console.log(`[ENGINE] Approved Hardened Memory: "${newMemory.name}" (Canon: ${newMemory.canon})`);

          // RUMOR SPREAD: Throttled Protocol (Hardening 4.6.2)
          // Only high/medium confidence memories spread to neighbors to prevent budget bloat
          const memoryConfidence = (newMemory as any).confidence;
          const shouldSpread = memoryConfidence === "high" || (memoryConfidence === "medium" && Math.random() > 0.5);

          if (shouldSpread && newMemory.scope === "scene" && newMemory.targetId !== "global") {
            const scene = newState.entities[newMemory.targetId];
            if (scene && isLocationEntity(scene)) {
              const neighbors = (scene.data as any).connectedLocationIds || [];
              neighbors.forEach((neighborId: string) => {
                // Hop 1: Primary Spread (50% weight)
                const rumor1 = {
                  id: `rumor1-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                  name: `Rumor: ${newMemory.name}`,
                  description: `Word reaches you: ${newMemory.description}`,
                  scope: "scene" as const,
                  targetId: neighborId,
                  source: "ai" as const,
                  canon: "soft" as const,
                  confidence: "low" as const,
                  active: true,
                  weight: 50,
                  timestamp: Date.now()
                };
                newState.memories.push(rumor1);
                console.log(`[ENGINE] Rumor SPREAD (Hop 1) to ${neighborId}: "${rumor1.name}"`);

                // Hop 2: Secondary Spread (25% weight)
                const neighborScene = newState.entities[neighborId];
                if (neighborScene && isLocationEntity(neighborScene)) {
                  const secondaryNeighbors = (neighborScene.data as any).connectedLocationIds || [];
                  secondaryNeighbors.forEach((secId: string) => {
                    // Don't spread back to original source or duplicate in neighbor
                    if (secId !== newMemory.targetId && secId !== neighborId) {
                      const rumor2 = {
                        id: `rumor2-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                        name: `Fading Rumor: ${newMemory.name}`,
                        description: `Vague reports: ${newMemory.description}`,
                        scope: "scene" as const,
                        targetId: secId,
                        source: "ai" as const,
                        canon: "soft" as const,
                        confidence: "low" as const,
                        active: true,
                        weight: 25,
                        timestamp: Date.now()
                      };
                      newState.memories.push(rumor2);
                      console.log(`[ENGINE] Rumor SPREAD (Hop 2) to ${secId}: "${rumor2.name}"`);
                    }
                  });
                }
              });
            }
          }
        }
      }
    }
  }

  // 5. Process Alignment Shifts
  if (signals.shiftAlignment) {
    const { updateAlignment } = require("./reputationSystem");
    signals.shiftAlignment.forEach(shift => {
      newState = updateAlignment(newState, shift.characterId, shift.dimension, shift.delta);
    });
  }

  // 6. Process Reputation Shifts
  if (signals.shiftReputation) {
    const { updateFactionReputation } = require("./reputationSystem");
    signals.shiftReputation.forEach(shift => {
      newState = updateFactionReputation(newState, shift.characterId, shift.factionName, shift.delta);
    });
  }

  // 7. Process Combat Joining
  if ((signals as any).joinCombat) {
    const { joinCombat } = require("./combatLogic");
    const joinMsg = (signals as any).joinCombat;
    newState = joinCombat(newState, joinMsg.sceneId, joinMsg.characterId, joinMsg.side);
  }

  return newState;
}
