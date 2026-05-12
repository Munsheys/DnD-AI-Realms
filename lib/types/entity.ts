// Entity System Type Definitions
// This is a new system for unified entity management across the game world

import { RestState } from '@/lib/game/restSystem';
import { ShopType } from './commonReference';

export type EntityType =
  | "item"
  | "weapon"
  | "armor"
  | "npc"
  | "enemy"
  | "location"
  | "effect"
  | "quest"
  | "spell"
  | "player"
  | "area"
  | "sceneTemplate"
  | "inventory"
  | "resources";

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
// BASE ENTITY & DISCRIMINATED UNIONS
// ============================================================================

export interface BaseEntity {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  createdBy: "system" | "ai" | "player";
  status: EntityStatus;
  persistence: "persistent" | "scene-local";
  lastModified: number;
}

export type WorldEntity =
  | (BaseEntity & { type: "item"; data: ItemData })
  | (BaseEntity & { type: "weapon"; data: WeaponData })
  | (BaseEntity & { type: "armor"; data: ArmorData })
  | (BaseEntity & { type: "npc"; data: NPCData })
  | (BaseEntity & { type: "enemy"; data: EnemyData })
  | (BaseEntity & { type: "location"; data: LocationData })
  | (BaseEntity & { type: "effect"; data: EffectData })
  | (BaseEntity & { type: "quest"; data: QuestData })
  | (BaseEntity & { type: "spell"; data: SpellData })
  | (BaseEntity & { type: "player"; data: PlayerData })
  | (BaseEntity & { type: "area"; data: AreaData })
  | (BaseEntity & { type: "sceneTemplate"; data: SceneTemplateData })
  | (BaseEntity & { type: "inventory"; data: InventoryData })
  | (BaseEntity & { type: "resources"; data: ResourcesData });

export interface BaseItemData {
  itemType: string;
  rarity: ItemRarity;
  weight: number;
  cost: number;
  equipped: boolean;
  slot?: EquipmentSlot;
  ownerId?: string;
  proficiencyRequired?: string[];
}

export interface ItemData extends BaseItemData {
  itemType: "consumable" | "tool" | "quest" | "accessory" | "camping_supply";
  supplyValue?: number; // Only for camping_supply
  charges?: number;
  maxCharges?: number;
  spellId?: string;
  isScroll?: boolean;
  castLevel?: number;
}

export interface WeaponData extends BaseItemData {
  itemType: "weapon";
  weaponType: WeaponType;
  weaponRange: WeaponRange;
  damage: string;
  damageType: string;
  properties: string[];
  weaponActions?: string[]; // IDs of action entities
}

export interface ArmorData extends BaseItemData {
  itemType: "armor";
  armorType: "light" | "medium" | "heavy" | "shield";
  ac: number;
  strengthRequirement?: number;
  stealthDisadvantage: boolean;
}

// Inventory Data
export interface InventoryData {
  ownerId: string;
  items: string[]; // List of Item Entity IDs
  capacity: number; // Max total weight allowance
  currentWeight: number; // Current calculated weight
}

// ============================================================================
// RESOURCES DATA
// ============================================================================

export type ResourceRechargeType = 'short_rest' | 'long_rest' | 'turn' | 'dawn';

export interface ResourcesData {
  ownerId: string; // Character entity ID
  
  // Combat Resources (recharge each turn)
  combatResources: {
    action: { current: number; max: number };
    bonusAction: { current: number; max: number };
    reaction: { current: number; max: number };
  };
  
  // Regular Spell Slots (long rest recharge, levels 1-6)
  spellSlots: Record<number, { current: number; max: number }>;
  
  // Warlock Spell Slots (short rest recharge, levels 1-5, all same level)
  warlockSpellSlots: {
    level: number; // The level all warlock slots are cast at
    current: number;
    max: number;
  } | null;
  
  // Class Feature Resources (various recharge types)
  classFeatureResources: Record<string, {
    resourceId: string; // Reference to CLASS_FEATURE_RESOURCE entity
    current: number;
    max: number;
    rechargeType: ResourceRechargeType;
  }>;

  // Hit Dice (Resource)
  hitDice: {
    current: number;
    max: number;
    dieType: number; // e.g. 6, 8, 10, 12
  };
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
  hitDieType: number; // e.g. 6, 8, 10, 12
  xp: number;
  gold: number;
  
  // Proficiencies & Capabilities
  skills: Skill[];
  expertise?: Skill[];
  savingThrows?: Ability[];
  weaponProficiencies?: string[];
  armorProficiencies?: string[];

  spellSlots: Record<number, { current: number; max: number }>; // Keys 1-9, level 0 (cantrips) are at-will
  
  // Rest & Resource Management
  restState: RestState; // Tracks cooldowns, resources, rest availability
  resourcesId: string; // Reference to the Resources Entity

  // Inventory & Equipment
  inventoryId: string; // Reference to the Inventory Entity
  equippedSlots: {
    mainHand?: string; // Weapon ID
    offHand?: string;  // Weapon/Shield ID
    armor?: string;
    helmet?: string;
    gloves?: string;
    boots?: string;
    amulet?: string;
    ring1?: string;
    ring2?: string;
    cape?: string;
  };
  equippedIds: string[]; // DEPRECATED: Use equippedSlots instead
  knownSpellIds: string[];
  
  // Combat State
  conditions: ConditionType[]; 
  deathSaves?: {
    successes: number;
    failures: number;
  };
}

export type ConditionType = 
  | "blinded"
  | "charmed"
  | "deafened"
  | "frightened"
  | "grappled"
  | "incapacitated"
  | "invisible"
  | "paralyzed"
  | "petrified"
  | "poisoned"
  | "prone"
  | "restrained"
  | "stunned"
  | "unconscious"
  | "exhaustion"
  | "concentration"
  | "divine_favor"
  | "blessed"
  | "flying"
  | "heroism"
  | "polymorphed"
  | "dead";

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
  learnedActionIds: string[]; // NEW: Permanent repository for discovered techniques/magic
}

// NPC Data
export interface NPCData extends BaseCharacterData {
  relationship: "ally" | "enemy" | "neutral";
  isAlive: boolean;
  
  // World State
  lastInteraction?: string;
  locationId?: string;
  
  occupation?: string;
  
  // Trading (for merchants, innkeepers, doctors, etc.)
  stockInventoryId?: string; // Specialized inventory for items to sell/trade
  shopType?: ShopType;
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

// NEW: Generic Effect Architecture
export type EffectType = "damage" | "heal" | "condition" | "stat_mod";

export interface EffectComponent {
  effectType: EffectType;
  subtype?: string; // e.g. "slashing", "fire", "poisoned", "str"
  amount: number;   // Calculated value
  
  // Timing & Application Logic
  isInstant: boolean;   // If true, applies immediately upon application
  isOverTime: boolean;  // If true, applies at start of turn for 'duration' turns
  duration?: number;    // Remaining duration in turns (required if isOverTime=true)
}

export interface EffectData {
  name: string; // e.g. "Rupturing Strike", "Fireball"
  description?: string;
  sourceId: string;
  targetId: string;
  components: EffectComponent[];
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

export function isItemEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "item" | "weapon" | "armor" }> { 
  return e?.type === "item" || e?.type === "weapon" || e?.type === "armor"; 
}
export function isWeaponEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "weapon" }> { return e?.type === "weapon"; }
export function isArmorEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "armor" }> { return e?.type === "armor"; }
export function isPlayerEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "player" }> { return e?.type === "player"; }
export function isNPCEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "npc" }> { return e?.type === "npc"; }
export function isEnemyEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "enemy" }> { return e?.type === "enemy"; }
export function isLocationEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "location" }> { return e?.type === "location"; }
export function isEffectEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "effect" }> { return e?.type === "effect"; }
export function isQuestEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "quest" }> { return e?.type === "quest"; }
export function isSpellEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "spell" }> { return e?.type === "spell"; }
export function isInventoryEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "inventory" }> { return e?.type === "inventory"; }
export function isResourcesEntity(e: WorldEntity | undefined): e is Extract<WorldEntity, { type: "resources" }> { return e?.type === "resources"; }
