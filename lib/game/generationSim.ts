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
  WeaponType
} from "@/lib/types/entity";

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
  manualProperties?: ItemData["properties"]; // For things like "Finesse", "Light", "Heavy"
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
  manualDescription?: string;
  manualGold?: number;
  manualXp?: number;
  manualSkills?: Skill[];
  manualSpellSlots?: Record<number, { current: number; max: number }>;
  manualInventoryIds?: string[]; // IDs of existing items or pre-simulation items
  manualAffinity?: Record<string, number>;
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
  
  // Manual Overrides or Defaults
  let properties: ItemData["properties"] = options.manualProperties || {};
  let slot: ItemData["slot"] = options.manualSlot;

  if (options.type === "weapon") {
      if (!slot) slot = "mainHand";
      
      // Damage Logic: Construct XdY if manual counts provided
      if (options.manualDamageDiceCount && options.manualDamageDiceValue) {
          properties.damage = `${options.manualDamageDiceCount}d${options.manualDamageDiceValue}`;
      } else if (!properties.damage && options.manualDamage) {
          // Fallback to legacy string input if exists (though UI will use separate fields)
          properties.damage = options.manualDamage; 
      } else if (!properties.damage) {
          properties.damage = getRandomDamage("martial");
      }

      if (!properties.damageType) {
          properties.damageType = options.manualDamageType || "slashing";
      }

      // Handedness logic
      if (options.manualHandedness === "two-handed") properties.twoHanded = true;
      if (options.manualHandedness === "versatile") properties.versatile = true;
      // "one-handed" is the implied default if neither is true

      // Scaling logic (Adding to properties as ad-hoc, ideally schema handles this)
      if (options.manualScaling) {
          (properties as any).scaling = options.manualScaling; 
      }

      // Enchantment Logic
      if (options.manualEnchantment !== undefined) {
          properties.enchantmentLevel = options.manualEnchantment;
      } else if (!properties.enchantmentLevel) {
        if (options.rarity === "rare") properties.enchantmentLevel = 1;
        if (options.rarity === "very rare") properties.enchantmentLevel = 2;
        if (options.rarity === "legendary") properties.enchantmentLevel = 3;
      }
  } else if (options.type === "armor") {
      if (!slot) slot = "armor";
      if (!properties.armorClass) {
          properties.armorClass = 11; // Default
          if (options.rarity === "rare") properties.armorClass += 1;
      }
  }

  // DESCRIPTION LOGIC
  let description = options.manualDescription;
  if (!description) {
      // AI Generation Logic (Mocked)
      // Read properties to generate description
      const propDesc = [];
      if (properties.damage) propDesc.push(`dealing ${properties.damage} ${properties.damageType}`);
      if (properties.twoHanded) propDesc.push("requiring two hands");
      if (properties.versatile) propDesc.push("usable with one or two hands");
      if (properties.heavy) propDesc.push("heavy");
      if (properties.enchantmentLevel) propDesc.push(`enhanced with +${properties.enchantmentLevel} magic`);
      
      // Incorporate Scene Context if present
      const contextSnippet = options.manualSceneContext ? ` It is specific to the context: "${options.manualSceneContext}".` : "";
      
      description = `A ${options.rarity} ${options.type} ${propDesc.length > 0 ? `(${propDesc.join(", ")})` : ""} themed around ${options.theme}.${contextSnippet}`;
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
    persistence: "scene-local", // Items default to scene-local
    lastModified: timestamp,
    data: {
      itemType: options.type,
      rarity: options.rarity,
      equipped: false,
      slot,
      weaponType: options.manualWeaponCategory, // Simple/Martial
      properties,
      spellId,
      isScroll,
      castLevel
    }
  };
}

export function simulateCharacterGeneration(options: CharacterSimOptions): WorldEntity & { data: NPCData | EnemyData } {
  const timestamp = Date.now();
  const id = `${options.type}-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`;
  
  const race = options.race || "human";
  const cls = options.class || "fighter";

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

  // Base Data used by Player, NPC and Enemy
  const baseData = {
      race,
      class: cls,
      level: options.level,
      stats,
      baseStats,
      hp: options.type === "enemy" ? (10 * options.level) : (8 * options.level),
      maxHp: options.type === "enemy" ? (10 * options.level) : (8 * options.level),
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
      inventoryId: `inv-sim-${timestamp}-${Math.random().toString(36).substr(2, 5)}`, // Simulated ID
      equippedIds: [],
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
    return {
      id,
      type: "npc",
      name: options.name,
      description: backstory,
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      persistence: "scene-local",
      lastModified: timestamp,
      data: {
        ...baseData,
        relationship: "neutral",
        isAlive: true,
        occupation: cls
      } as NPCData
    };
  }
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
    hp,
    maxHp: hp,
    
    // Narrative
    background: {
      type: bgType,
      name: `The ${bgType}`,
      narrative: `You are a ${bgType} seeking adventure.`
    },
    backstory: options.manualDescription || `A brave ${options.race} ${options.class} with a past as a ${bgType}.`,
    
    affinity: {}, // Player starts neutral usually
    
    xp: 0,
    baseStats,
    skills: options.manualSkills || Array.from(profs.skills),
    weaponProficiencies: profs.weapons,
    armorProficiencies: options.class === "fighter" ? ["light", "medium", "heavy"] : ["light"],
    spellSlots: options.manualSpellSlots || (() => {
        const slots: Record<number, { current: number; max: number }> = {};
        const casterClasses = ["wizard", "sorcerer", "cleric", "druid", "bard", "warlock"];
        if (casterClasses.includes(options.class)) {
            for (let i = 1; i <= 4; i++) {
                const requiredLevel = (i * 2) - 1;
                if (options.level >= requiredLevel) {
                    const count = i === 1 ? 4 : 2;
                    slots[i] = { current: count, max: count };
                }
            }
        }
        return slots;
    })(),
    gold: options.manualGold !== undefined ? options.manualGold : 10,
    inventoryId: `inv-player-${timestamp}`, // Placeholder ID
    equippedIds: [],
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
