// Entity System Type Definitions
// This is a new system for unified entity management across the game world

export type EntityType =
  | "item"
  | "npc"
  | "enemy"
  | "location"
  | "effect"
  | "quest"
  | "spell"
  | "player"; // NEW: Player is now an entity

export type EntityStatus = "active" | "destroyed" | "hidden" | "completed";

// Base entity interface - all world entities extend this
export interface WorldEntity {
  id: string;
  type: EntityType;
  name: string;
  description: string;
  createdAt: number;
  createdBy: "system" | "ai" | "player";

  // Lifecycle tracking
  status: EntityStatus;
  persistence: "persistent" | "scene-local";
  lastModified: number;

  // Type-specific data (discriminated union)
  data:
    | ItemData
    | NPCData
    | EnemyData
    | LocationData
    | EffectData
    | QuestData
    | SpellData
    | PlayerData; // NEW: Added PlayerData
}

// ... (Existing interfaces: ItemData, NPCData, etc. - skipping for brevity)

// NEW: Player Data
export interface PlayerData {
  userId: string;
  race: string;
  class: string;
  level: number;
  xp: number;
  stats: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  spellSlots: {
    current: number;
    max: number;
  };
  hp: number;
  maxHp: number;
  gold: number;
  // Entity Links
  inventoryIds: string[];
  equippedIds: string[];
  knownSpellIds: string[];
}

// ... (Existing EntityCreationSignal and EntityModificationSignal)

export interface EntityCreationSignal {
  type: EntityType;
  name: string;
  description: string;
  data:
    | ItemData
    | NPCData
    | EnemyData
    | LocationData
    | EffectData
    | QuestData
    | SpellData
    | PlayerData;
}

// ... (Existing helper type guards)

export function isPlayerEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: PlayerData } {
  return entity.type === "player";
}

// ============================================================================
// TYPE-SPECIFIC DATA INTERFACES
// ============================================================================

// Item Data - Extends existing Item properties
export interface ItemData {
  itemType: "weapon" | "armor" | "consumable" | "tool" | "quest";
  equipped: boolean;
  ownerId?: string; // characterId who owns this item
  charges?: number;
  maxCharges?: number;
  properties?: {
    damage?: string; // e.g., "1d6", "2d4+2"
    armorClass?: number;
    effect?: string; // e.g., "Heals 2d4+2 HP"
  };
}

// NPC Data - Non-player characters
export interface NPCData {
  relationship: "ally" | "enemy" | "neutral";
  lastInteraction?: string; // Summary of last interaction
  locationId?: string; // entityId of location where NPC is
  isAlive: boolean;
  stats?: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  occupation?: string; // e.g., "Blacksmith", "Merchant", "Guard"
}

// Enemy Data - Combat entities
export interface EnemyData {
  hp: number;
  maxHp: number;
  ac: number;
  stats: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  combatId?: string; // Links to specific combat encounter
  threatLevel?: "minion" | "standard" | "elite" | "boss";
}

// Location Data - Places in the world
export interface LocationData {
  parentLocationId?: string; // entityId of parent location (e.g., room -> dungeon)
  isDiscovered: boolean;
  features: string[]; // e.g., ["dark", "trapped", "magical", "abandoned"]
  connectedLocationIds: string[]; // entityIds of connected locations (scene graph)
  dangerLevel: number; // 0.0 - 1.0: combat probability (0.0 = safe, 1.0 = guaranteed combat)
  difficultyRating: number; // Independent scalar for encounter strength (higher = stronger/more enemies)
  sceneType: "MAIN_PATH" | "BRANCH";
  pathDepth: number; // Global depth from start
  branchId?: string; // Unique ID for the specific branch path
  branchTier: number; // Nesting level (0 = Spine, 1 = Branch, 2 = Branch from Branch)
  branchDepth: number; // Depth relative to the branch origin
  continuationAttempts: number; // Momentum tracking for forward growth
  branchForkAttempts: number; // Momentum tracking for side growth
  x: number; // Spatial X coordinate
  y: number; // Spatial Y coordinate
  turnCounter: number;
  maxDifficultyReached: number;
  startingDangerLevel: number;
  childEntityIds?: string[]; // Entities that exist within this scene (NPCs, items, etc.)
}

// Effect Data - Temporary status effects
export interface EffectData {
  targetId: string; // characterId or enemyId affected
  duration: number; // rounds or turns remaining
  effectType: "buff" | "debuff" | "condition";
  mechanicalEffect?: string; // e.g., "+2 to AC", "disadvantage on attacks"
}

// Quest Data - Story objectives
export interface QuestData {
  objectives: string[];
  completedObjectives: string[];
  rewards?: string[];
  questGiver?: string; // NPC entityId
  difficulty?: "easy" | "medium" | "hard" | "deadly";
}

// Spell Data - Magic spells
export interface SpellData {
  level: number; // 0 (cantrip) to 9
  school:
    | "abjuration"
    | "conjuration"
    | "divination"
    | "enchantment"
    | "evocation"
    | "illusion"
    | "necromancy"
    | "transmutation";
  castingTime: string; // e.g., "1 action", "1 bonus action", "1 minute"
  range: string; // e.g., "60 feet", "Self", "Touch"
  components: {
    verbal: boolean;
    somatic: boolean;
    material?: string; // Material component description if needed
  };
  duration: string; // e.g., "Instantaneous", "1 minute", "Concentration, up to 10 minutes"
  damage?: string; // e.g., "3d6", "8d6"
  savingThrow?: {
    ability: "str" | "dex" | "con" | "int" | "wis" | "cha";
    effect: string; // e.g., "half damage", "negates"
  };
  ritual?: boolean;
}

// ============================================================================
// ENTITY CREATION SIGNALS (for AI communication)
// ============================================================================

export interface EntityCreationSignal {
  type: EntityType;
  name: string;
  description: string;
  data:
    | ItemData
    | NPCData
    | EnemyData
    | LocationData
    | EffectData
    | QuestData
    | SpellData
    | PlayerData;
}

export interface EntityModificationSignal {
  entityId: string;
  changes: Partial<WorldEntity>;
}

export interface EntitySignals {
  createEntities?: EntityCreationSignal[];
  modifyEntities?: EntityModificationSignal[];
  destroyEntities?: string[]; // entityIds to mark as destroyed
}

// ============================================================================
// HELPER TYPE GUARDS
// ============================================================================

export function isItemEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: ItemData } {
  return entity.type === "item";
}

export function isNPCEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: NPCData } {
  return entity.type === "npc";
}

export function isEnemyEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: EnemyData } {
  return entity.type === "enemy";
}

export function isLocationEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: LocationData } {
  return entity.type === "location";
}

export function isEffectEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: EffectData } {
  return entity.type === "effect";
}

export function isQuestEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: QuestData } {
  return entity.type === "quest";
}

export function isSpellEntity(
  entity: WorldEntity
): entity is WorldEntity & { data: SpellData } {
  return entity.type === "spell";
}
