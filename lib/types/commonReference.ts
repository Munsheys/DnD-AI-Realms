// Common Reference Database Types
// Provides AI with standard D&D entities without contaminating live state

export type ReferenceOrigin = "core" | "custom" | "imported";

export interface AIVisibility {
  allowed: boolean;
  services: ("entityPopulator" | "ruleInterpreter" | "narrator" | "sceneGenerator")[];
}

export interface BaseReferenceTemplate {
  id: string;
  name: string;
  itemType?: string; // weapon, armor, consumable, etc.
  rarity?: "Common" | "Uncommon" | "Rare" | "Very Rare" | "Legendary" | "Artifact";
  description?: string;
  origin: ReferenceOrigin;
  aiVisibility: AIVisibility;
  lastModified?: number;
}

export interface DamageTypeTemplate extends BaseReferenceTemplate {
  isElemental: boolean;
  resistanceMultiplier?: number; // 0.5 for half, 2 for double, etc.
}

export interface ResourceCost {
  type: string; // "action", "bonus action", "spell slot", etc.
  amount: number;
}

export interface ActionTemplate extends BaseReferenceTemplate {
  level?: number; // 0 for cantrip/basic, 1+ for tiered power (slots, ki, etc)
  targeting: {
    scope: "self" | "single" | "multiple" | "all";
    targetType: "enemy" | "ally" | "any";
    count?: number; 
  };
  duration: {
    type: "instantaneous" | "turns";
    turns?: number;
  };
  damageInstances?: {
    formula: string; 
    type: string | DamageTypeTemplate;    
    context?: string; 
  }[];
  resourceCosts: ResourceCost[];
  linkedActionId?: string; // v4.6.2 support for shared global actions
  
  // Weapon Action System
  charges?: number; // Number of uses before rest (default 1)
  rechargeType?: 'short' | 'long' | 'unlimited'; // When charges refresh
}

export interface WeaponTemplate extends BaseReferenceTemplate {
  type: "simple" | "martial";
  category: "melee" | "ranged";
  damage: string;
  damageType: string | DamageTypeTemplate;
  properties: string[];
  weaponActions?: string[]; // Array of ACTION entity IDs for weapon-specific special moves
  cost: number; // in gold
  weight: number; // in lbs
}

export interface ArmorTemplate extends BaseReferenceTemplate {
  type: "light" | "medium" | "heavy" | "shield";
  ac: number;
  strengthRequirement?: number;
  stealthDisadvantage: boolean;
  cost: number;
  weight: number;
}

export interface SpellTemplate extends ActionTemplate {
  level: number; // Required for spells (0 = cantrip)
  school: "abjuration" | "conjuration" | "divination" | "enchantment" | "evocation" | "illusion" | "necromancy" | "transmutation";
  classes: string[]; // Which classes can learn this
}

export interface RaceTemplate extends BaseReferenceTemplate {
  size: "small" | "medium" | "large";
  speed: number;
  abilityScoreIncrease: {
    strength?: number;
    dexterity?: number;
    constitution?: number;
    intelligence?: number;
    wisdom?: number;
    charisma?: number;
  };
  traits: string[];
  languages: string[];
}

export interface ClassTemplate extends BaseReferenceTemplate {
  hitDie: number;
  primaryAbility: string[];
  savingThrows: string[];
  skillChoices: number;
  availableSkills: string[];
  startingEquipment: string[];
}

export interface ConditionTemplate extends BaseReferenceTemplate {
  description: string;
  effects: string[];
}

export type ShopType = "blacksmith" | "alchemist" | "doctor" | "general" | "innkeeper" | "magic_shop";

export interface NPCArchetype extends BaseReferenceTemplate {
  occupation: string;
  personalityTraits: string[];
  ideals: string[];
  bonds: string[];
  flaws: string[];
  commonDialogue: string[];
  stockInventoryId?: string; // Specialized inventory for merchants
  shopType?: ShopType; // NEW: Specific shop category
}

export interface EnemyArchetype extends BaseReferenceTemplate {
  cr: number;
  type: string;
  alignment: string;
  stats: {
    hp: number;
    ac: number;
    speed: number;
  };
  abilities: { name: string; description: string }[];
  actions: { name: string; description: string }[];
}

export interface BackgroundTemplate extends BaseReferenceTemplate {
  skills: string[];
  toolProficiencies?: string[];
  languages?: string[];
  startingEquipment: string[];
  feature: { name: string; description: string };
}

// entityType is broadly any key from EngineAIConfig
export type ReferenceEntityType = string;

export interface CommonReferenceDB {
  weapons: WeaponTemplate[];
  armor: ArmorTemplate[];
  spells: SpellTemplate[];
  races: RaceTemplate[];
  classes: ClassTemplate[];
  conditions: ConditionTemplate[];
  npcArchetypes: NPCArchetype[];
  enemyArchetypes: EnemyArchetype[];
  backgrounds: BackgroundTemplate[];
  actions: ActionTemplate[];
  damageTypes: DamageTypeTemplate[];
  feats?: any[];
  items: any[];
  npcs: NPCArchetype[];
  enemies: EnemyArchetype[];
  inventory: any[];
  
  // High-level engine mappings
  NPC: NPCArchetype[];
  ENEMY: EnemyArchetype[];
  ITEM: (WeaponTemplate | ArmorTemplate | any)[];
  SPELL: SpellTemplate[];
  EFFECT: ConditionTemplate[];
  AREA: any[];
  LOCATION: any[];
  QUEST: any[];
  PLAYER: any[];
  RACE: RaceTemplate[];
  CLASS: ClassTemplate[];
  ACTION: ActionTemplate[];
  DAMAGE_TYPE: DamageTypeTemplate[];
  INVENTORY: any[];
}
