import {
  WorldEntity,
  PlayerData,
  ItemData,
  WeaponData,
  SpellData,
  BackgroundType,
  Skill,
} from "@/lib/types/entity";

export interface CharacterOptions {
  name: string;
  race: string;
  class: string;
  background?: BackgroundType;
  skills?: Skill[];
  backstory?: string;
  stats: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
}

export interface CharacterCreationResult {
  playerEntity: WorldEntity & { data: PlayerData };
  inventoryEntities: WorldEntity[];
  spellEntities: WorldEntity[];
}

/**
 * Creates a Level 1 Character, starting equipment, and spells
 */
export function createCharacter(
  userId: string,
  options: CharacterOptions
): CharacterCreationResult {
  const timestamp = Date.now();
  const playerId = `player-${timestamp}-${Math.random()
    .toString(36)
    .substr(2, 5)}`;

  // 1. Generate Starting Equipment Entities
  const inventoryIds: string[] = [];
  const allSubEntities: WorldEntity[] = [];

  // Dagger
  const daggerId = `item-${timestamp}-${Math.random().toString(36).substr(2, 5)}-dagger`;
  const dagger: WorldEntity & { data: WeaponData } = {
    id: daggerId,
    type: "weapon",
    name: "Dagger",
    description: "A simple iron dagger with a leather-wrapped hilt",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      itemType: "weapon",
      rarity: "common",
      cost: 2,
      weight: 1,
      equipped: true,
      ownerId: playerId,
      weaponType: "simple",
      weaponRange: "melee",
      damage: "1d4",
      damageType: "piercing",
      properties: ["finesse", "light", "thrown"],
      slot: "mainHand"
    },
  };
  inventoryIds.push(daggerId);
  allSubEntities.push(dagger);

  // Thieves Tools
  const toolsId = `item-${timestamp}-${Math.random().toString(36).substr(2, 5)}-tools`;
  const tools: WorldEntity & { data: ItemData } = {
    id: toolsId,
    type: "item",
    name: "Thieves Tools",
    description: "A set of lockpicks and tools for disabling traps",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      itemType: "tool",
      rarity: "common",
      cost: 25,
      weight: 1,
      equipped: false,
      ownerId: playerId,
      charges: 5,
      maxCharges: 5,
    },
  };
  inventoryIds.push(toolsId);
  allSubEntities.push(tools);

  // Potion of Healing
  const potionId = `item-${timestamp}-${Math.random().toString(36).substr(2, 5)}-potion`;
  const potion: WorldEntity & { data: ItemData } = {
    id: potionId,
    type: "item",
    name: "Potion of Healing",
    description: "A red vial containing healing liquid",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      itemType: "consumable",
      rarity: "common",
      cost: 50,
      weight: 0.5,
      equipped: false,
      ownerId: playerId,
      charges: 1,
      maxCharges: 1,
    },
  };
  inventoryIds.push(potionId);
  allSubEntities.push(potion);

  // 1.5 Create Inventory and Resources Entities
  const inventoryId = `inv-${playerId}`;
  const inventoryEntity: WorldEntity & { data: any } = {
      id: inventoryId,
      type: "inventory",
      name: `${options.name}'s Inventory`,
      description: "Standard adventurer pack",
      createdAt: timestamp,
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: timestamp,
      data: {
          ownerId: playerId,
          items: inventoryIds,
          capacity: 150,
          currentWeight: 2.5
      }
  };
  allSubEntities.push(inventoryEntity);

  const resourcesId = `res-${playerId}`;
  const resourcesEntity: WorldEntity & { data: any } = {
    id: resourcesId,
    type: "resources",
    name: `${options.name}'s Resources`,
    description: "Combat and magic resources",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
        ownerId: playerId,
        combatResources: {
            action: { current: 1, max: 1 },
            bonusAction: { current: 1, max: 1 },
            reaction: { current: 1, max: 1 }
        },
        spellSlots: { 1: { current: 2, max: 2 } },
        warlockSpellSlots: null,
        classFeatureResources: {},
        hitDice: { current: 1, max: 1, dieType: 8 }
    }
  };
  allSubEntities.push(resourcesEntity);

  // 2. Generate Starting Spells
  const spellEntities: WorldEntity[] = [];

  // Fire Bolt
  const fireboltId = `spell-${timestamp}-${Math.random().toString(36).substr(2, 5)}-firebolt`;
  const firebolt: WorldEntity & { data: SpellData } = {
    id: fireboltId,
    type: "spell",
    name: "Fire Bolt",
    description: "You hurl a mote of fire at a creature or object.",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      level: 0,
      school: "evocation",
      duration: "instant",
      castingTime: "action",
      components: { verbal: true, somatic: true },
      damage: "1d10",
    },
  };
  spellEntities.push(firebolt);

  // Cure Wounds
  const cureId = `spell-${timestamp}-${Math.random().toString(36).substr(2, 5)}-cure`;
  const cureWounds: WorldEntity & { data: SpellData } = {
    id: cureId,
    type: "spell",
    name: "Cure Wounds",
    description: "A creature you touch regains a number of hit points.",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      level: 1,
      school: "evocation",
      duration: "instant",
      castingTime: "action",
      components: { verbal: true, somatic: true },
      damage: "1d8",
    },
  };
  spellEntities.push(cureWounds);

  // 3. Create the Player Entity
  const playerEntity: WorldEntity & { data: PlayerData } = {
    id: playerId,
    type: "player",
    name: options.name,
    description: `A Level 1 ${options.race} ${options.class}`,
    createdAt: timestamp,
    createdBy: "player",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      userId: userId,
      race: options.race as any,
      class: options.class as any,
      level: 1,
      xp: 0,
      stats: options.stats,
      baseStats: options.stats,
      spellSlots: { 1: { current: 2, max: 2 } },
      hp: 10 + Math.floor((options.stats.con - 10) / 2),
      maxHp: 10 + Math.floor((options.stats.con - 10) / 2),
      hitDieType: 8,
      gold: 15,
      inventoryId: inventoryId,
      resourcesId: resourcesId,
      equippedSlots: { mainHand: daggerId },
      equippedIds: [daggerId], // Still used for some legacy checks
      knownSpellIds: spellEntities.map((e) => e.id),
      backstory: options.backstory || `Generated backstory for ${options.name}`,
      background: {
        type: options.background || "soldier",
        name: (options.background || "soldier").charAt(0).toUpperCase() + (options.background || "soldier").slice(1),
        narrative: `A seasoned character with the ${options.background || "soldier"} background.`
      },
      affinity: {},
      skills: options.skills || [],
      weaponProficiencies: ["simple"],
      armorProficiencies: ["light"],
      restState: { 
          shortRestsAvailable: 2,
          lastLongRest: timestamp,
          weaponActionCooldowns: {},
          spellSlots: { 1: 2 },
          hitDiceRemaining: 1
      }
    },
  };

  return {
    playerEntity,
    inventoryEntities: allSubEntities,
    spellEntities,
  };
}
