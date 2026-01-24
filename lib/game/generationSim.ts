import { 
  WorldEntity, 
  ItemData, 
  NPCData, 
  EnemyData, 
  LocationData,
  QuestData,
  SpellData,
  EffectData,
  PlayerData,
  EntityType,
  Race,
  Class,
  BackgroundType,
  Skill,
  Ability,
  CharacterStats,
  ItemRarity,
  WeaponType,
  BaseCharacterData
} from "@/lib/types/entity";
import { ShopType } from "@/lib/types/commonReference";
import { calculateMaxHP, getHitDieValue } from "./characterSimUtils";
import { getCommonReferenceDB } from "./commonReferenceDB";

// ============================================================================
// SIMULATION OPTIONS (With Manual Overrides)
// ============================================================================

export interface ItemSimOptions {
  name: string;
  theme: string;
  rarity: ItemRarity;
  type: ItemData["itemType"];
  
  // Manual Overrides
  manualDescription?: string;
  manualDamage?: string; // Legacy string input
  manualDamageDiceCount?: number;
  manualDamageDiceValue?: number; // 4, 6, 8, 10, 12, 20
  manualDamageType?: string;
  manualProperties?: string[]; // For things like "Finesse", "Light", "Heavy" (WeaponData only)
  manualSlot?: ItemData["slot"];
  manualSceneContext?: string; // Narrative context for AI generation
  
  // New Weapon specifics
  manualHandedness?: "one-handed" | "two-handed" | "versatile";
  manualWeaponCategory?: WeaponType;
  manualScaling?: Ability;
  manualEnchantment?: number;
}

export interface CharacterSimOptions {
  name: string;
  type: "npc" | "enemy";
  level: number;
  theme: string;
  race?: Race;
  class?: Class;

  // Manual Overrides
  manualStats?: CharacterStats;
  manualBackground?: BackgroundType;
  manualOccupation?: string; // e.g. "merchant", "innkeeper"
  manualDescription?: string;
  manualGold?: number;
  manualXp?: number;
  manualSkills?: Skill[];
  manualSpellSlots?: Record<number, { current: number; max: number }>;
  manualInventoryIds?: string[]; // IDs of existing items or pre-simulation items
  manualAffinity?: Record<string, number>;
  manualShopType?: ShopType;
}

export interface LocationSimOptions {
  name: string;
  theme: string;
  difficultyRating: number;
  // Manual Overrides
  manualDescription?: string;
  manualFeatures?: string[];
  manualDangerLevel?: number;
  manualConnectedLocations?: string[];
}

export interface QuestSimOptions {
  name: string;
  theme: string;
  difficulty: QuestData["difficulty"];
  // Manual Overrides
  manualDescription?: string;
  manualObjectives?: string[];
  manualRewards?: string[];
}

export interface SpellSimOptions {
  name: string;
  school: SpellData["school"];
  level: number; // 0-9
  // Manual Overrides
  manualCastingTime?: SpellData["castingTime"];
  manualDescription?: string;
  manualDamageDiceCount?: number;
  manualDamageDiceValue?: number;
  manualDuration?: "instant" | number; // 0/instant for once
}

export interface EffectSimOptions {
  name: string;
  type: EffectData["effectType"];
  duration: number;
  // Manual Overrides
  manualDescription?: string;
  manualMechanicalEffect?: string;
}

export interface PlayerSimOptions {
  name: string;
  race: Race;
  class: Class;
  level: number;

  // Manual Overrides
  manualStats?: CharacterStats;
  manualBackground?: BackgroundType;
  manualDescription?: string;
  manualGold?: number;
  manualSkills?: Skill[];
  manualSpellSlots?: Record<number, { current: number; max: number }>;
}

// ============================================================================
// HELPER LOGIC
// ============================================================================

const POINT_BUY_COST = {
  8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9
};

function generatePointBuyStats(): CharacterStats {
  const stats: CharacterStats = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };
  let points = 27;
  const abilities: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];
  
  while (points > 0) {
    const ability = abilities[Math.floor(Math.random() * abilities.length)];
    const current = stats[ability];
    if (current >= 15) continue;
    
    const costCurrent = (POINT_BUY_COST as any)[current];
    const costNext = (POINT_BUY_COST as any)[current + 1];
    const diff = costNext - costCurrent;
    
    if (points >= diff) {
      stats[ability]++;
      points -= diff;
    } else {
      if (points < 1) break; 
    }
  }
  return stats;
}

function applyBonuses(stats: CharacterStats): CharacterStats {
  const entries = Object.entries(stats).sort((a,b) => b[1] - a[1]);
  const highest = entries[0][0] as Ability;
  const second = entries[1][0] as Ability;
  
  return {
    ...stats,
    [highest]: stats[highest] + 2,
    [second]: stats[second] + 1
  };
}

function getProficiencies(race: Race, cls: Class, background: BackgroundType): { skills: Skill[], weapons: string[] } {
  const skills: Set<Skill> = new Set();
  const weapons: string[] = [];

  // Race
  if (race === "elf") { 
    skills.add("perception"); 
    weapons.push("longsword", "shortsword", "longbow", "shortbow");
  }
  if (race === "drow") {
    skills.add("perception");
    weapons.push("rapier", "shortsword", "hand crossbow");
  }
  if (race === "githyanki") {
     weapons.push("greatsword", "longsword", "shortsword");
  }
  if (race === "dwarf") {
     weapons.push("battleaxe", "handaxe", "light hammer", "warhammer");
  }

  // Class (Mock selection)
  switch (cls) {
    case "rogue": 
      skills.add("stealth"); skills.add("acrobatics"); skills.add("sleight of hand"); 
      weapons.push("simple", "hand crossbow", "longsword", "rapier", "shortsword");
      break;
    case "fighter": 
      skills.add("athletics"); skills.add("survival"); 
      weapons.push("simple", "martial");
      break;
    case "wizard": 
      skills.add("arcana"); skills.add("history"); 
      weapons.push("dagger", "dart", "sling", "quarterstaff", "light crossbow");
      break;
    case "cleric": 
      skills.add("religion"); skills.add("insight"); 
      weapons.push("simple");
      break;
    default:
      weapons.push("simple");
  }

  // Background
  switch(background) {
    case "criminal": skills.add("deception"); skills.add("stealth"); break;
    case "soldier": skills.add("athletics"); skills.add("intimidation"); break;
    case "noble": skills.add("history"); skills.add("persuasion"); break;
  }

  return { skills: Array.from(skills), weapons };
}

function getRandomDamage(weaponType: "simple"|"martial"|"other"): string {
    const dice = ["1d4", "1d6", "1d8", "1d10", "1d12", "2d6"];
    return dice[Math.floor(Math.random() * dice.length)];
}

// ============================================================================
// SIMULATION FUNCTIONS
// ============================================================================

export function simulateItemGeneration(options: ItemSimOptions): WorldEntity & { data: ItemData } {
  const timestamp = Date.now();
  const id = `item-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  
  // 0. Rarity handling with dynamic shift if context suggests high quality (e.g. Kings Chamber)
  const baseDistribution: Record<string, number> = {
    "common": 60,
    "uncommon": 25,
    "rare": 10,
    "very_rare": 4,
    "legendary": 1
  };
  
  const qualityShift = options.manualSceneContext?.toLowerCase().includes("king") ? 0.8 : 0;
  const rarity = (options.rarity as ItemRarity) || (getWeightedRandom(baseDistribution, qualityShift) as ItemRarity);

  // Manual Overrides or Defaults
  let slot: ItemData["slot"] = options.manualSlot;

  // Note: weapon/armor types are no longer valid for ItemData.itemType
  // This function now only generates generic items (consumable, tool, etc.)
  // For weapons/armor, use dedicated generation functions or update the schema

  // DESCRIPTION LOGIC
  let description = options.manualDescription;
  if (!description) {
      const contextSnippet = options.manualSceneContext ? ` It is specific to the context: "${options.manualSceneContext}".` : "";
      description = `A ${options.rarity} ${options.type} themed around ${options.theme}.${contextSnippet}`;
  }

  // Detect Spell Support (Scrolls/Magic Items)
  const isScroll = options.type === "consumable" && (options.name.toLowerCase().includes("scroll") || options.theme.toLowerCase().includes("scroll"));
  const spellId = isScroll || options.rarity === "rare" || options.rarity === "very rare" || options.rarity === "legendary" ? "mock-spell-id" : undefined;
  const castLevel = spellId ? Math.max(1, Math.min(9, Math.floor(Math.random() * 5))) : undefined;

  return {
    id,
    type: "item",
    name: options.name,
    description,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "scene-local",
    lastModified: timestamp,
    data: {
      itemType: options.type,
      rarity: options.rarity,
      weight: 1,
      cost: 10,
      equipped: false,
      slot,
      spellId,
      isScroll,
      castLevel
    }
  };
}

export function simulateCharacterGeneration(options: CharacterSimOptions): WorldEntity & { data: NPCData | EnemyData } {
  const timestamp = Date.now();
  const id = `${options.type}-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  
  // 0. Resolve Equal Random or Weighted Options
  const db = getCommonReferenceDB();
  const race = options.race || (Math.random() > 0.5 ? "human" : (db.races[Math.floor(Math.random() * db.races.length)]?.id || "human")) as Race;
  const cls = options.class || (db.classes[Math.floor(Math.random() * db.classes.length)]?.id || "fighter") as Class;

  // Manual Stats vs Point Buy
  let stats: CharacterStats;
  let baseStats: CharacterStats;

  if (options.manualStats) {
      stats = {...options.manualStats};
      baseStats = {...options.manualStats};
  } else {
    baseStats = generatePointBuyStats();
    if (options.type === "enemy") {
        stats = { str: 14, dex: 12, con: 14, int: 10, wis: 10, cha: 8 }; // Mock Enemy Default
        baseStats = {...stats};
    } else {
        stats = applyBonuses({...baseStats}); 
    }
  }

  // NARRATIVE / BACKGROUND LOGIC
  const backgroundTypes: BackgroundType[] = ["soldier", "criminal", "noble", "sage", "acolyte", "urchin", "outlander"];
  const bgType = backgroundTypes[Math.floor(Math.random() * backgroundTypes.length)];
  const bgNarrative = `A former ${bgType} who now wanders the realms.`;
  
  const backstory = options.manualDescription || 
                    `A ${options.type === 'enemy' ? 'hostile' : 'peaceful'} ${race} ${cls} with a background as a ${bgType}.`;

  // PROFICIENCIES
  const profs = getProficiencies(race, cls, bgType);

  // SPELL SLOTS (Simple D&D-ish scaling)
  const isCaster = ["wizard", "sorcerer", "cleric", "druid", "bard", "warlock"].includes(cls);
  const spellSlots: Record<number, { current: number; max: number }> = {};
  if (isCaster) {
    // 1st level slots at lvl 1, 2nd at lvl 3, 3rd at lvl 5, 4th at lvl 7...
    for (let i = 1; i <= 4; i++) {
        const requiredLevel = (i * 2) - 1;
        if (options.level >= requiredLevel) {
            const count = i === 1 ? 4 : 2; // Simple mock: 4 slots for 1st level, 2 for others
            spellSlots[i] = { current: count, max: count };
        }
    }
  }

  const hp = calculateMaxHP(cls, options.level, stats.con);
  const hitDieType = getHitDieValue(cls);

  // Base Data used by Player, NPC and Enemy
  const baseData = {
      race,
      class: cls,
      level: options.level,
      stats,
      baseStats,
      hp,
      maxHp: hp,
      hitDieType,
      backstory,
      background: {
          type: bgType,
          name: `The ${bgType}`,
          narrative: bgNarrative
      },
      affinity: options.manualAffinity || {},
      xp: options.manualXp !== undefined ? options.manualXp : 0,
      gold: options.manualGold !== undefined ? options.manualGold : Math.floor(Math.random() * 20) * options.level,
      skills: options.manualSkills || profs.skills,
      weaponProficiencies: profs.weapons,
      armorProficiencies: cls === "fighter" ? ["light", "medium", "heavy"] : ["light"],
      spellSlots: options.manualSpellSlots || spellSlots,
      inventoryId: `inv-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`,
      resourcesId: "", // To be linked after entity creation
      equippedIds: [],
      equippedSlots: {},
      restState: {
        shortRestsAvailable: 2,
        lastShortRest: 0,
        lastLongRest: 0,
        weaponActionCooldowns: {},
        spellSlots: {},
        hitDiceRemaining: options.level
      },
      knownSpellIds: []
  };

  if (options.type === "enemy") {
    return {
      id,
      type: "enemy",
      name: options.name,
      description: backstory,
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      persistence: "scene-local",
      lastModified: timestamp,
      data: {
        ...baseData,
        ac: 12 + Math.floor(options.level / 3),
        threatLevel: options.level > 10 ? "boss" : options.level > 5 ? "elite" : "standard"
      } as EnemyData
    };
  } else {
    const occupation = options.manualOccupation || (options.type === "npc" ? cls : "");
    const isMerchant = occupation.toLowerCase().includes("merchant") || !!options.manualShopType;
    const stockInventoryId = isMerchant ? `inv-stock-${timestamp}-${Math.random().toString(36).substr(2, 5)}` : undefined;
    const shopType = options.manualShopType || (isMerchant ? "general" : undefined);
    
    // Generate Stock if Merchant
    let stock: any[] = [];
    if (isMerchant && shopType) {
        stock = generateMerchantStock(shopType as ShopType);
    }

    return {
      id,
      type: "npc",
      name: options.name,
      description: backstory,
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      persistence: "scene-local", // NPCs stick around the scene
      lastModified: timestamp,
      data: {
        ...baseData,
        relationship: "neutral",
        isAlive: true,
        occupation,
        shopType,
        stockInventoryId,
        stock // Populated field
      } as NPCData
    };
  }
}

/**
 * Helper to generate merchant stock based on shop type
 */
function generateMerchantStock(shopType: ShopType): any[] {
    const db = getCommonReferenceDB();
    const stockItems: any[] = [];
    
    // 1. Gather Candidate Items
    let candidates: any[] = [];
    
    if (shopType === "blacksmith") {
        candidates = [...db.weapons, ...db.armor];
    } else if (shopType === "alchemist" || shopType === "doctor") {
        candidates = [...db.items.filter(i => i.itemType === 'potion' || i.itemType === 'consumable' || i.itemType === 'tool')];
    } else if (shopType === "general") {
         candidates = [...db.items, ...db.campingSupplies];
         // Add a few simple weapons
         candidates.push(...db.weapons.filter(w => w.rarity === 'Common'));
    } else {
        // Fallback or other types -> detailed generic mix
        candidates = [...db.items, ...db.campingSupplies];
    }

    if (candidates.length === 0) return [];

    // 2. Select Random Items (3-8 items)
    const count = 3 + Math.floor(Math.random() * 6);
    for (let i = 0; i < count; i++) {
        const item = candidates[Math.floor(Math.random() * candidates.length)];
        // Avoid duplicates in simple list (optional, but good for variety)
        if (stockItems.some(s => s.itemId === item.id)) continue;
        
        stockItems.push({
            itemId: item.id,
            price: item.cost || 10,
            quantity: 1 + Math.floor(Math.random() * 5)
        });
    }

    return stockItems;
}

export function simulatePlayerGeneration(options: PlayerSimOptions): WorldEntity & { data: PlayerData } {
  const timestamp = Date.now();
  const id = `player-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  
  // 1. Stats
  let finalStats: CharacterStats;
  let baseStats: CharacterStats;
  
  if (options.manualStats) {
      baseStats = {...options.manualStats};
      finalStats = {...options.manualStats}; 
  } else {
      baseStats = generatePointBuyStats();
      finalStats = applyBonuses({...baseStats});
  }

  // 2. Background
  const backgrounds: BackgroundType[] = ["soldier", "criminal", "noble", "sage", "acolyte"];
  const bgType = options.manualBackground || backgrounds[Math.floor(Math.random() * backgrounds.length)];
  
  // 3. Proficiencies
  const profs = getProficiencies(options.race, options.class, bgType);

  const hp = 10 + Math.floor((finalStats.con - 10) / 2) + ((options.level - 1) * 6);

  // Create Player Data adhering to BaseCharacterData
  const playerData: PlayerData = {
    userId: "mock-user-id", // In real app, passed from session
    race: options.race,
    class: options.class,
    level: options.level,
    stats: finalStats,
    hp: calculateMaxHP(options.class, options.level, finalStats.con),
    maxHp: calculateMaxHP(options.class, options.level, finalStats.con),
    hitDieType: getHitDieValue(options.class),
    
    // Narrative
    background: {
      type: bgType,
      name: `The ${bgType}`,
      narrative: `You are a ${bgType} seeking adventure.`
    },
    backstory: options.manualDescription || `A brave ${options.race} ${options.class} with a past as a ${bgType}.`,
    
    affinity: {}, // Player starts neutral usually
    
    xp: 0,
    gold: options.manualGold !== undefined ? options.manualGold : 10,
    baseStats,
    equippedIds: [],
    skills: options.manualSkills || Array.from(profs.skills),
    weaponProficiencies: profs.weapons,
    armorProficiencies: options.class === "fighter" ? ["light", "medium", "heavy"] : ["light"],
    spellSlots: {}, // To be populated by resources entity link
    resourcesId: "", // Linked after entity creation
    inventoryId: `inv-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`,
    equippedSlots: {},
    restState: {
      shortRestsAvailable: 2,
      lastShortRest: 0,
      lastLongRest: 0,
      weaponActionCooldowns: {},
      spellSlots: {},
      hitDiceRemaining: options.level
    },
    knownSpellIds: []
  };

  return {
    id,
    type: "player",
    name: options.name,
    description: playerData.backstory,
    createdAt: timestamp,
    createdBy: "player",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: playerData
  };
}

export function simulateLocationGeneration(options: LocationSimOptions): WorldEntity & { data: LocationData } {
  const timestamp = Date.now();
  const id = `loc-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  
  let description = options.manualDescription;
  if (!description) {
      description = `A ${options.theme} location. Danger Level: ${options.difficultyRating}. Features: Dim Light, Echoing.`;
  }

  return {
    id,
    type: "location",
    name: options.name,
    description,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      isDiscovered: true,
      features: options.manualFeatures || ["Dim Light", "Echoing", "Damp"],
      connectedLocationIds: options.manualConnectedLocations || [],
      dangerLevel: options.manualDangerLevel !== undefined ? options.manualDangerLevel : options.difficultyRating / 10,
      difficultyRating: options.difficultyRating,
      sceneType: "MAIN_PATH",
      pathDepth: 1,
      branchTier: 0,
      branchDepth: 0,
      continuationAttempts: 0,
      branchForkAttempts: 0,
      x: 0,
      y: 0,
      turnCounter: 0,
      maxDifficultyReached: options.difficultyRating,
      startingDangerLevel: options.difficultyRating / 10,
      areaId: "area-1",
      goal: {
        description: "Explore and survive.",
        status: "PENDING",
        requiredByEngine: false
      }
    }
  };
}

export function simulateQuestGeneration(options: QuestSimOptions): WorldEntity & { data: QuestData } {
  const timestamp = Date.now();
  const id = `quest-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  
  let description = options.manualDescription;
  if (!description) {
      description = `A quest to explore the ${options.theme}. Difficulty: ${options.difficulty}.`;
  }

  return {
    id,
    type: "quest",
    name: options.name,
    description,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      objectives: options.manualObjectives || ["Go to the location", "Defeat the guardian", "Retrieve the artifact"],
      completedObjectives: [],
      rewards: options.manualRewards || ["100gp", "Magic Ring"],
      difficulty: options.difficulty
    }
  };
}

export function simulateSpellGeneration(options: SpellSimOptions): WorldEntity & { data: SpellData } {
  const timestamp = Date.now();
  const id = `spell-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  const damage = options.level === 0 ? "1d10" : `${options.level + 2}d6`;
  
  // Damage Logic: Construct XdY if manual counts provided
  let finalDamage = damage;
  if (options.manualDamageDiceCount && options.manualDamageDiceValue) {
      finalDamage = `${options.manualDamageDiceCount}d${options.manualDamageDiceValue}`;
  }

  const castingTime: SpellData["castingTime"] = options.manualCastingTime || 
    (Math.random() > 0.8 ? (Math.random() > 0.5 ? "bonus action" : "reaction") : "action");

  return {
    id,
    type: "spell",
    name: options.name,
    description: options.manualDescription || `A level ${options.level} ${options.school} spell dealing ${finalDamage} damage.`,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      level: options.level,
      school: options.school,
      castingTime,
      components: { verbal: true, somatic: true },
      duration: options.manualDuration !== undefined ? options.manualDuration : "instant",
      damage: finalDamage
    }
  };
}

export function simulateEffectGeneration(options: EffectSimOptions): WorldEntity & { data: EffectData } {
  const timestamp = Date.now();
  const id = `effect-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  
  let description = options.manualDescription;
  if (!description) {
      description = `A ${options.type} effect lasting ${options.duration} rounds.`;
  }

  return {
    id,
    type: "effect",
    name: options.name,
    description,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "scene-local",
    lastModified: timestamp,
    data: {
      targetId: "target-sim-id",
      duration: options.duration,
      effectType: options.type,
      mechanicalEffect: options.manualMechanicalEffect || "Advantage on next attack"
    }
  };
}

/**
 * Weighted Random helper with dynamic shift support
 */
function getWeightedRandom(distribution: Record<string, number>, shift: number = 0): string {
    const keys = Object.keys(distribution);
    if (keys.length === 0) return "common";

    // If shift is positive (e.g. 0.8 for a King's Chamber), we boost higher-tier weights
    // We assume keys are sorted low to high rarity: common, uncommon, rare, very_rare, legendary
    const rarityOrder = ["common", "uncommon", "rare", "very_rare", "legendary"];
    const entries = keys.sort((a, b) => rarityOrder.indexOf(a) - rarityOrder.indexOf(b));
    
    let total = 0;
    const weights = entries.map((key, i) => {
        let w = distribution[key];
        if (shift > 0) {
            // Apply exponential boost to later indices
            w = w * Math.pow(1 + shift, i);
        }
        total += w;
        return w;
    });

    let r = Math.random() * total;
    for (let i = 0; i < entries.length; i++) {
        r -= weights[i];
        if (r <= 0) return entries[i];
    }
    return entries[entries.length - 1];
}
