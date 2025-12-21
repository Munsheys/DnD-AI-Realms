import {
  WorldEntity,
  PlayerData,
  ItemData,
  SpellData,
} from "@/lib/types/entity";

export interface CharacterOptions {
  name: string;
  race: string;
  class: string;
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
  const inventoryEntities: WorldEntity[] = [];

  // Dagger
  const daggerId = `item-${timestamp}-${Math.random()
    .toString(36)
    .substr(2, 5)}-dagger`;
  const dagger: WorldEntity & { data: ItemData } = {
    id: daggerId,
    type: "item",
    name: "Dagger",
    description: "A simple iron dagger with a leather-wrapped hilt",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      itemType: "weapon",
      equipped: true,
      ownerId: playerId,
      properties: { damage: "1d4" },
    },
  };
  inventoryEntities.push(dagger);

  // Thieves Tools
  const toolsId = `item-${timestamp}-${Math.random()
    .toString(36)
    .substr(2, 5)}-tools`;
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
      equipped: false,
      ownerId: playerId,
      charges: 5,
      maxCharges: 5,
    },
  };
  inventoryEntities.push(tools);

  // Potion of Healing
  const potionId = `item-${timestamp}-${Math.random()
    .toString(36)
    .substr(2, 5)}-potion`;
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
      equipped: false,
      ownerId: playerId,
      charges: 1,
      maxCharges: 1,
      properties: { effect: "Heals 2d4+2 HP" },
    },
  };
  inventoryEntities.push(potion);

  // 2. Generate Starting Spells
  const spellEntities: WorldEntity[] = [];

  // Fire Bolt
  const fireboltId = `spell-${timestamp}-${Math.random()
    .toString(36)
    .substr(2, 5)}-firebolt`;
  const firebolt: WorldEntity & { data: SpellData } = {
    id: fireboltId,
    type: "spell",
    name: "Fire Bolt",
    description:
      "You hurl a mote of fire at a creature or object within range.",
    createdAt: timestamp,
    createdBy: "system",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      level: 0,
      school: "evocation",
      range: "120 feet",
      duration: "Instantaneous",
      castingTime: "1 action",
      components: { verbal: true, somatic: true },
      damage: "1d10",
      ownerId: playerId,
    },
  };
  spellEntities.push(firebolt);

  // Cure Wounds
  const cureId = `spell-${timestamp}-${Math.random()
    .toString(36)
    .substr(2, 5)}-cure`;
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
      range: "Touch",
      duration: "Instantaneous",
      castingTime: "1 action",
      components: { verbal: true, somatic: true },
      damage: "1d8 + Mod", // Healing technically
      ownerId: playerId,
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
      race: options.race,
      class: options.class,
      level: 1,
      xp: 0,
      stats: options.stats,
      spellSlots: { current: 2, max: 2 }, // Give some slots for testing
      hp: 10 + Math.floor((options.stats.con - 10) / 2),
      maxHp: 10 + Math.floor((options.stats.con - 10) / 2),
      gold: 15,
      inventoryIds: inventoryEntities.map((e) => e.id),
      equippedIds: [daggerId],
      knownSpellIds: spellEntities.map((e) => e.id), // Add spell IDs
    },
  };

  return {
    playerEntity,
    inventoryEntities,
    spellEntities,
  };
}
