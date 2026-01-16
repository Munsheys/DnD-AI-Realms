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
  | "player"
  | "area"
  | "sceneTemplate"
  | "inventory";

export type EntityStatus = "active" | "destroyed" | "hidden" | "completed" | "consumed";

// ============================================================================
// ENUMS & CONSTANTS
// ============================================================================

export type ItemRarity = "common" | "uncommon" | "rare" | "very rare" | "legendary" | "story";

export type EquipmentSlot = 
  | "amulet" 
  | "helmet" 
  | "armor" 
  | "gloves" 
  | "boots" 
  | "ring" 
  | "cape" 
  | "mainHand" 
  | "offHand";

export type WeaponType = "simple" | "martial";
export type WeaponRange = "melee" | "ranged";

export type Race = 
  | "human" 
  | "elf" 
  | "drow" 
  | "half-elf" 
  | "half-orc" 
  | "halfling" 
  | "dwarf" 
  | "gnome" 
  | "tiefling" 
  | "githyanki" 
  | "dragonborn";

export type Class = 
  | "barbarian" 
  | "bard" 
  | "cleric" 
  | "druid" 
  | "fighter" 
  | "monk" 
  | "paladin" 
  | "ranger" 
  | "rogue" 
  | "sorcerer" 
  | "warlock" 
  | "wizard";

export type BackgroundType = 
  | "acolyte" 
  | "charlatan" 
  | "criminal" 
  | "entertainer" 
  | "folk hero" 
  | "guild artisan" 
  | "haunted one" 
  | "noble" 
  | "outlander" 
  | "sage" 
  | "soldier" 
  | "urchin";

export type Skill = 
  | "athletics" 
  | "acrobatics" 
  | "sleight of hand" 
  | "stealth" 
  | "arcana" 
  | "history" 
  | "investigation" 
  | "nature" 
  | "religion" 
  | "animal handling" 
  | "insight" 
  | "medicine" 
  | "perception" 
  | "survival" 
  | "deception" 
  | "intimidation" 
  | "performance" 
  | "persuasion";

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

// ============================================================================
// BASE ENTITY
// ============================================================================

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
    | PlayerData
    | AreaData
    | SceneTemplateData
    | InventoryData;
}

// ============================================================================
// TYPE-SPECIFIC DATA INTERFACES
// ============================================================================

// Item Data
export interface ItemData {
  itemType: "weapon" | "armor" | "consumable" | "tool" | "quest" | "accessory";
  rarity: ItemRarity;
  equipped: boolean;
  slot?: EquipmentSlot; // Where it fits
  ownerId?: string; 
  charges?: number;
  maxCharges?: number;
  
  // Magic & Consumables
  spellId?: string; // Reference to a spell entity
  isScroll?: boolean; // If true, consuming the spell consumes the item
  castLevel?: number; // Level the spell is cast at (for scrolls/items)
  
  // Weapon Specifics
  weaponType?: WeaponType; // Simple vs Martial
  weaponRange?: WeaponRange; // Melee vs Ranged
  properties?: {
    damage?: string; // e.g., "1d6"
    damageType?: string; // slashing, piercing, etc.
    armorClass?: number;
    effect?: string;
    twoHanded?: boolean;
    versatile?: boolean;
    finesse?: boolean;
    light?: boolean;
    heavy?: boolean;
    enchantmentLevel?: number; // +1, +2, +3
  };

  // Requirements
  proficiencyRequired?: string[]; // e.g., ["martial", "longsword"]
}

// Inventory Data
export interface InventoryData {
  ownerId: string;
  items: string[]; // List of Item Entity IDs
  capacity: number; // Max total weight allowance
  currentWeight: number; // Current calculated weight
}

// ============================================================================
// CHARACTER DATA (Unified)
// ============================================================================

export interface BaseCharacterData {
  // Core Identity
  race: Race;
  class: Class;
  level: number;
  controllerId?: string; // NEW: Supports Charm/Mind Control (defaults to userId or "system")
  
  // Narrative
  backstory: string; // generated backstory replacing simple descriptions
  background: {
    type: BackgroundType;
    name: string; // e.g. "The Exiled Noble"
    narrative: string; // The generated fluff for the background
  };
  
  // Relationships
  affinity: Record<string, number>; // EntityID -> Value (-100 to 100)

  // Stats & Status
  stats: CharacterStats;
  baseStats: CharacterStats; // Raw stats before modifiers
  hp: number;
  maxHp: number;
  xp: number;
  gold: number;
  
  // Proficiencies & Capabilities
  skills: Skill[];
  expertise?: Skill[];
  savingThrows?: Ability[];
  weaponProficiencies?: string[];
  armorProficiencies?: string[];

  spellSlots: Record<number, { current: number; max: number }>; // Keys 1-9, level 0 (cantrips) are at-will

  // Inventory & Equipment
  inventoryId: string; // Reference to the Inventory Entity
  equippedIds: string[]; // Specific to equipment slots
  knownSpellIds: string[];
}

// Stats Block
export interface CharacterStats {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

// Player Data
export interface PlayerData extends BaseCharacterData {
  userId: string;
}

// NPC Data
export interface NPCData extends BaseCharacterData {
  relationship: "ally" | "enemy" | "neutral";
  isAlive: boolean;
  
  // World State
  lastInteraction?: string;
  locationId?: string;
  
  occupation?: string;
}

// Enemy Data
export interface EnemyData extends BaseCharacterData {
  ac: number; // Enemies often have natural armor or fixed AC
  threatLevel?: "minion" | "standard" | "elite" | "boss";
  combatId?: string;
  abilities?: string[]; // Special moves / Actions
}

// Location Data (Unchanged mostly)
export interface LocationData {
  parentLocationId?: string;
  isDiscovered: boolean;
  features: string[];
  connectedLocationIds: string[];
  dangerLevel: number;
  difficultyRating: number;
  sceneType: "MAIN_PATH" | "BRANCH";
  pathDepth: number;
  branchId?: string;
  branchTier: number;
  branchDepth: number;
  continuationAttempts: number;
  branchForkAttempts: number;
  x: number;
  y: number;
  turnCounter: number;
  maxDifficultyReached: number;
  startingDangerLevel: number;
  childEntityIds?: string[];

  // NEW: Hierarchy & Goals
  areaId: string;
  goal: {
    description: string;
    status: "PROPOSED" | "PENDING" | "COMPLETED"; // Added PROPOSED
    requiredByEngine: boolean; // If true, goal MUST be met to exit
  };
}

// NEW: Area Data
export interface AreaData {
  name: string;
  theme: string; // e.g. "Dungeon", "Jungle", "City"
  description: string;
  sceneIds: string[];
  connectedAreaIds: string[];
  isUnlocked: boolean;
  themeTags: string[]; // e.g. ["dark", "ancient", "overgrown"]
}

// NEW: Scene Template Data (Logical place definition)
export interface SceneTemplateData {
  areaId: string;
  baseDescription: string;
  possibleFeatures: string[];
  difficultyRange: { min: number; max: number };
}

// Effect Data
export interface EffectData {
  targetId: string;
  duration: number;
  effectType: "buff" | "debuff" | "condition";
  mechanicalEffect?: string;
}

// Quest Data
export interface QuestData {
  objectives: string[];
  completedObjectives: string[];
  rewards?: string[];
  questGiver?: string;
  difficulty?: "easy" | "medium" | "hard" | "deadly";
}

// Spell Data
export interface SpellData {
  level: number;
  school:
    | "abjuration"
    | "conjuration"
    | "divination"
    | "enchantment"
    | "evocation"
    | "illusion"
    | "necromancy"
    | "transmutation";
  castingTime: "action" | "bonus action" | "reaction";
  range?: string;
  components: {
    verbal: boolean;
    somatic: boolean;
    material?: string;
  };
  duration: "instant" | number; // turns, 0/instant for one-time effects
  damage?: string; // formatted as xDy
  savingThrow?: {
    ability: Ability;
    effect: string;
  };
  ritual?: boolean;
  classes?: Class[]; // Who can learn this
}

// ============================================================================
// SIGNALS & GUARDS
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
  schemaVersion: number;
  createEntities?: EntityCreationSignal[];
  modifyEntities?: EntityModificationSignal[];
  destroyEntities?: string[];
}

export function isItemEntity(e: WorldEntity): e is WorldEntity & { data: ItemData } { return e.type === "item"; }
export function isPlayerEntity(e: WorldEntity): e is WorldEntity & { data: PlayerData } { return e.type === "player"; }
export function isNPCEntity(e: WorldEntity): e is WorldEntity & { data: NPCData } { return e.type === "npc"; }
export function isEnemyEntity(e: WorldEntity): e is WorldEntity & { data: EnemyData } { return e.type === "enemy"; }
export function isLocationEntity(e: WorldEntity): e is WorldEntity & { data: LocationData } { return e.type === "location"; }
export function isEffectEntity(e: WorldEntity): e is WorldEntity & { data: EffectData } { return e.type === "effect"; }
export function isQuestEntity(e: WorldEntity): e is WorldEntity & { data: QuestData } { return e.type === "quest"; }
export function isSpellEntity(e: WorldEntity): e is WorldEntity & { data: SpellData } { return e.type === "spell"; }
export function isInventoryEntity(e: WorldEntity): e is WorldEntity & { data: InventoryData } { return e.type === "inventory"; }
