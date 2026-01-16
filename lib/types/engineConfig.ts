export type GenerationSource = "engine" | "ai";
export type AIAuthority = "SUGGEST_PLAYER" | "SUGGEST_ENGINE" | "FULL_AUTHORITY";

export interface FieldGenConfig {
  fieldName: string;
  source: GenerationSource;
  aiAuthority?: AIAuthority; // Relevant when source is "ai"
  description?: string;
  isEntity?: boolean;
  linkedEntityType?: string; // e.g. "ACTION"
  generationStrategy?: 'set' | 'custom_distribution';
  distribution?: Record<string, number>; // e.g. { "Common": 60, "Rare": 30 }
}

export interface EntityGenConfig {
  entityType: string;
  allowReferenceDB?: boolean; // If true, this type appears in the Admin Reference DB
  fields: FieldGenConfig[];
}

export interface EngineAIConfig {
  version: number;
  lastUpdated: number;
  configs: Record<string, EntityGenConfig>; // entityType -> config
}

export const DEFAULT_ENGINE_CONFIG: EngineAIConfig = {
  version: 1,
  lastUpdated: Date.now(),
  configs: {
    NPC: {
      entityType: "NPC",
      allowReferenceDB: true,
      fields: [
        { fieldName: "hp", source: "engine", description: "Hit points calculated from level/con" },
        { fieldName: "stats", source: "engine", description: "D&D Ability scores" },
        { fieldName: "race", source: "engine", description: "Character race" },
        { fieldName: "class", source: "engine", description: "Character class" },
        { fieldName: "name", source: "ai", description: "Thematic NPC name" },
        { fieldName: "backstory", source: "ai", description: "Generated origin story" },
        { fieldName: "personality", source: "ai", description: "Traits and quirks" },
        { fieldName: "inventoryId", source: "engine", isEntity: true, linkedEntityType: "INVENTORY", description: "Reference to Inventory Entity" }
      ]
    },
    ENEMY: {
      entityType: "ENEMY",
      allowReferenceDB: true,
      fields: [
        { fieldName: "ac", source: "engine", description: "Armor class" },
        { fieldName: "hp", source: "engine", description: "Max health" },
        { fieldName: "stats", source: "engine", description: "Combat stats" },
        { fieldName: "threatLevel", source: "engine", description: "Minion/Elite/Boss" },
        { fieldName: "name", source: "ai", description: "Enemy name" },
        { fieldName: "abilities", source: "ai", description: "Thematic combat moves" },
        { fieldName: "inventoryId", source: "engine", isEntity: true, linkedEntityType: "INVENTORY", description: "Reference to Inventory Entity" }
      ]
    },
    ITEM: {
      entityType: "ITEM",
      allowReferenceDB: true,
      fields: [
        { fieldName: "rarity", source: "engine", description: "Mechanical rarity tier" },
        { fieldName: "itemType", source: "engine", description: "Gem/Key/Tool/etc" },
        { fieldName: "weight", source: "engine", description: "Weight in lbs" },
        { fieldName: "cost", source: "engine", description: "Value in gp" },
        { fieldName: "name", source: "ai", description: "Item name" },
        { fieldName: "description", source: "ai", description: "Flavor text" }
      ]
    },
    WEAPON: {
      entityType: "WEAPON",
      allowReferenceDB: true,
      fields: [
        { fieldName: "rarity", source: "engine", description: "Mechanical rarity tier" },
        { fieldName: "type", source: "engine", description: "Simple/Martial" },
        { fieldName: "category", source: "engine", description: "Melee/Ranged" },
        { fieldName: "damage", source: "engine", description: "Damage dice (e.g. 1d8)" },
        { fieldName: "damageType", source: "engine", isEntity: true, linkedEntityType: "DAMAGE_TYPE", description: "Slashing/Piercing/etc" },
        { fieldName: "properties", source: "engine", description: "Light/Finesse/Heavy" },
        { fieldName: "cost", source: "engine", description: "Value in gp" },
        { fieldName: "weight", source: "engine", description: "Weight in lbs" },
        { fieldName: "actions", source: "engine", aiAuthority: "SUGGEST_ENGINE", isEntity: true, linkedEntityType: "ACTION", description: "Child Action Entities" },
        { fieldName: "name", source: "ai", description: "Weapon name" },
        { fieldName: "description", source: "ai", description: "Flavor/Lore" }
      ]
    },
    ARMOR: {
      entityType: "ARMOR",
      allowReferenceDB: true,
      fields: [
        { fieldName: "rarity", source: "engine", description: "Mechanical rarity tier" },
        { fieldName: "type", source: "engine", description: "Light/Medium/Heavy/Shield" },
        { fieldName: "ac", source: "engine", description: "Armor Class value" },
        { fieldName: "strengthRequirement", source: "engine", description: "Min STR score" },
        { fieldName: "stealthDisadvantage", source: "engine", description: "True/False" },
        { fieldName: "cost", source: "engine", description: "Value in gp" },
        { fieldName: "weight", source: "engine", description: "Weight in lbs" },
        { fieldName: "name", source: "ai", description: "Armor name" },
        { fieldName: "description", source: "ai", description: "Visual description" }
      ]
    },
    SPELL: {
      entityType: "SPELL",
      allowReferenceDB: true,
      fields: [
        { fieldName: "level", source: "engine", description: "Spell level" },
        { fieldName: "school", source: "engine", description: "Magic school" },
        { fieldName: "classes", source: "engine", description: "Class lists" },
        { fieldName: "resourceCosts", source: "engine", description: "Slots or points" },
        { fieldName: "name", source: "ai", description: "Spell name" },
        { fieldName: "description", source: "ai", description: "Thematic description" },
        { fieldName: "damageInstances", source: "engine", description: "Damage Logic" },
        { fieldName: "targeting", source: "engine", description: "Targeting Logic" },
        { fieldName: "duration", source: "engine", description: "Duration Logic" }
      ]
    },
    LOCATION: {
      entityType: "LOCATION",
      allowReferenceDB: false,
      fields: [
        { fieldName: "dangerLevel", source: "engine", description: "Combat probability" },
        { fieldName: "difficultyRating", source: "engine", description: "Mechanical difficulty" },
        { fieldName: "sceneType", source: "engine", description: "Main path vs branch" },
        { fieldName: "name", source: "ai", description: "Location name" },
        { fieldName: "features", source: "ai", description: "Atmospheric elements" },
        { fieldName: "goal", source: "ai", description: "Thematic objective" }
      ]
    },
    QUEST: {
      entityType: "QUEST",
      allowReferenceDB: false,
      fields: [
        { fieldName: "difficulty", source: "engine", description: "Challenge tier" },
        { fieldName: "rewards", source: "engine", description: "Gold/XP/Items" },
        { fieldName: "objectives", source: "ai", description: "Thematic steps" }
      ]
    },
    EFFECT: {
      entityType: "EFFECT",
      allowReferenceDB: true,
      fields: [
        { fieldName: "duration", source: "engine", description: "Turn duration" },
        { fieldName: "effectType", source: "engine", description: "Buff/Debuff/Condition" },
        { fieldName: "mechanicalEffect", source: "ai", description: "Technical implementation details" }
      ]
    },
    PLAYER: {
      entityType: "PLAYER",
      allowReferenceDB: false,
      fields: [
        { fieldName: "stats", source: "engine", description: "Primary ability scores" },
        { fieldName: "hp", source: "engine", description: "HP calculation" },
        { fieldName: "name", source: "ai", description: "Character name" },
        { fieldName: "backstory", source: "ai", description: "In-depth origin story" },
        { fieldName: "inventoryId", source: "engine", isEntity: true, linkedEntityType: "INVENTORY", description: "Reference to Inventory Entity" }
      ]
    },
    AREA: {
      entityType: "AREA",
      allowReferenceDB: false,
      fields: [
        { fieldName: "isUnlocked", source: "engine", description: "Progression lock" },
        { fieldName: "name", source: "ai", description: "Region name" },
        { fieldName: "theme", source: "ai", description: "Atmospheric theme" }
      ]
    },
    SCENE_TEMPLATE: {
      entityType: "SCENE_TEMPLATE",
      allowReferenceDB: true, // Sometimes useful to have templates
      fields: [
        { fieldName: "difficultyRange", source: "engine", description: "Min/Max challenge" },
        { fieldName: "baseDescription", source: "ai", description: "Template layout fluff" }
      ]
    },
    ACTION: {
      entityType: "ACTION",
      allowReferenceDB: true,
      fields: [
        { fieldName: "name", source: "ai", aiAuthority: "FULL_AUTHORITY", description: "Action name" },
        { fieldName: "description", source: "ai", aiAuthority: "FULL_AUTHORITY", description: "Thematic description" },
        { fieldName: "level", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Power Tier / Spell Level" },
        { fieldName: "targeting", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Range and Scope" },
        { fieldName: "duration", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Time spans" },
        { fieldName: "damageInstances", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Damage formulas" },
        { fieldName: "damageType", source: "engine", isEntity: true, linkedEntityType: "DAMAGE_TYPE", description: "Type of damage dealt" },
        { fieldName: "resourceCosts", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Action/Bonus Action cost" }
      ]
    },
    DAMAGE_TYPE: {
      entityType: "DAMAGE_TYPE",
      allowReferenceDB: true,
      fields: [
        { fieldName: "name", source: "ai", description: "Damage type name" },
        { fieldName: "isElemental", source: "engine", description: "Elemental vs Physical" },
        { fieldName: "resistanceMultiplier", source: "engine", description: "Standard resistance mod" },
        { fieldName: "description", source: "ai", description: "Flavor description" }
      ]
    },
    INVENTORY: {
      entityType: "INVENTORY",
      allowReferenceDB: false,
      fields: [
        { fieldName: "capacity", source: "engine", description: "Max weight/slots" },
        { fieldName: "currentWeight", source: "engine", description: "Current load" },
        { fieldName: "items", source: "engine", description: "List of Item IDs" }
      ]
    }
  }
};
