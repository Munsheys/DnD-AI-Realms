export const maxDuration = 30;

import {
  EntityType,
  WorldEntity,
  ItemData,
  NPCData,
  EnemyData,
  LocationData,
  EffectData,
  QuestData,
  SpellData,
} from "@/lib/types/entity";

// Mock entity generation based on type and context
export async function POST(req: Request) {
  try {
    const { entityType, context } = await req.json();

    const entities: WorldEntity[] = [];
    let narration = "";

    // Generate entities based on type
    switch (entityType as EntityType) {
      case "item":
        entities.push(...generateMockItems(context));
        narration = `You discover ${entities
          .map((e) => e.name)
          .join(", ")}. ${getMockItemNarration(context)}`;
        break;

      case "npc":
        entities.push(...generateMockNPCs(context));
        narration = `${entities.map((e) => e.name).join(" and ")} ${
          entities.length > 1 ? "are" : "is"
        } here. ${getMockNPCNarration(context)}`;
        break;

      case "enemy":
        entities.push(...generateMockEnemies(context));
        narration = `${entities.map((e) => e.name).join(", ")} ${
          entities.length > 1 ? "appear" : "appears"
        }! ${getMockEnemyNarration(context)}`;
        break;

      case "location":
        entities.push(...generateMockLocations(context));
        narration = `You find yourself at ${entities[0].name}. ${entities[0].description}`;
        break;

      case "effect":
        entities.push(...generateMockEffects(context));
        narration = `${entities.map((e) => e.name).join(", ")} ${
          entities.length > 1 ? "take" : "takes"
        } effect!`;
        break;

      case "quest":
        entities.push(...generateMockQuests(context));
        narration = `A new quest begins: ${entities[0].name}. ${entities[0].description}`;
        break;

      case "spell":
        entities.push(...generateMockSpells(context));
        narration = `You discover ${entities
          .map((e) => e.name)
          .join(", ")}. ${getMockSpellNarration(context)}`;
        break;

      default:
        return Response.json({
          success: false,
          error: "Invalid entity type",
        });
    }

    return Response.json({
      success: true,
      entities,
      narration,
    });
  } catch (error) {
    return Response.json({
      success: false,
      error: String(error),
    });
  }
}

// ============================================================================
// MOCK GENERATION FUNCTIONS
// ============================================================================

function generateMockItems(context: string): WorldEntity[] {
  const lower = context.toLowerCase();
  const items: WorldEntity[] = [];
  const timestamp = Date.now();

  const baseItem = (id: string, name: string, desc: string): WorldEntity => ({
    id,
    type: "item",
    name,
    description: desc,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {} as any
  });

  if (lower.includes("dungeon") || lower.includes("dark")) {
    const sword = baseItem(`item-${timestamp}-1`, "Rusty Longsword", "An old blade covered in rust.");
    sword.data = { itemType: "weapon", rarity: "common", equipped: false, properties: { damage: "1d8", damageType: "slashing" } } as ItemData;
    items.push(sword);

    const potion = baseItem(`item-${timestamp}-2`, "Health Potion", "A red vial.");
    potion.data = { itemType: "consumable", rarity: "common", equipped: false, charges: 1, maxCharges: 1, properties: { effect: "Heals 2d4+2" } } as ItemData;
    items.push(potion);
  } else {
    const dagger = baseItem(`item-${timestamp}-1`, "Fine Steel Dagger", "A well-crafted dagger.");
    dagger.data = { itemType: "weapon", rarity: "uncommon", equipped: false, properties: { damage: "1d4", damageType: "piercing" } } as ItemData;
    items.push(dagger);
  }

  return items;
}

function generateMockNPCs(context: string): WorldEntity[] {
  const timestamp = Date.now();
  const baseNPC = (id: string, name: string, desc: string): WorldEntity => ({
    id,
    type: "npc",
    name,
    description: desc,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      race: "human",
      class: "fighter",
      level: 1,
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      baseStats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      hp: 10,
      maxHp: 10,
      backstory: desc,
      background: { type: "soldier", name: "Soldier", narrative: "Ex-soldier" },
      affinity: {},
      xp: 0,
      gold: 0,
      skills: [],
      weaponProficiencies: [],
      armorProficiencies: [],
      spellSlots: {},
      inventory: [],
      equippedIds: [],
      knownSpellIds: [],
      relationship: "neutral",
      isAlive: true,
      occupation: "Commoner"
    } as NPCData
  });

  return [baseNPC(`npc-${timestamp}-1`, "Garrick", "Innkeeper")];
}

function generateMockEnemies(context: string): WorldEntity[] {
  const timestamp = Date.now();
  const baseEnemy = (id: string, name: string, desc: string): WorldEntity => ({
    id,
    type: "enemy",
    name,
    description: desc,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "scene-local", // Enemies are temporary
    lastModified: timestamp,
    data: {
      race: "half-orc",
      class: "fighter",
      level: 1,
      stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
      baseStats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
      hp: 7,
      maxHp: 7,
      ac: 13,
      backstory: desc,
      background: { type: "outlander", name: "Outlander", narrative: "Wild goblin" },
      affinity: {},
      xp: 100,
      gold: 5,
      skills: [],
      weaponProficiencies: ["simple"],
      armorProficiencies: ["light"],
      spellSlots: {},
      inventory: [],
      equippedIds: [],
      knownSpellIds: [],
      threatLevel: "standard"
    } as EnemyData
  });

  return [baseEnemy(`enemy-${timestamp}-1`, "Goblin Scout", "Small scout")];
}

function generateMockLocations(context: string): WorldEntity[] {
  const timestamp = Date.now();
  const baseLoc = (id: string, name: string, desc: string): WorldEntity => ({
    id,
    type: "location",
    name,
    description: desc,
    createdAt: timestamp,
    createdBy: "ai",
    status: "active",
    persistence: "persistent",
    lastModified: timestamp,
    data: {
      isDiscovered: true,
      features: ["dark"],
      connectedLocationIds: [],
      areaId: "area-1",
      goal: { description: "Explore", status: "PENDING", requiredByEngine: false },
      dangerLevel: 0.1,
      difficultyRating: 1,
      sceneType: "MAIN_PATH",
      pathDepth: 0,
      branchTier: 0,
      branchDepth: 0,
      continuationAttempts: 0,
      branchForkAttempts: 0,
      x: 0,
      y: 0,
      turnCounter: 0,
      maxDifficultyReached: 1,
      startingDangerLevel: 0.1
    } as LocationData
  });

  return [baseLoc(`location-${timestamp}-1`, "Mock Scene", "A mock location")];
}

function generateMockEffects(context: string): WorldEntity[] {
  const timestamp = Date.now();
  return [
    {
      id: `effect-${timestamp}-1`,
      type: "effect",
      name: "Poisoned",
      description: "Sick.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      persistence: "scene-local",
      lastModified: timestamp,
      data: {
        targetId: "target-1",
        duration: 3,
        effectType: "debuff",
        mechanicalEffect: "Disadvantage"
      } as EffectData
    }
  ];
}

function generateMockQuests(context: string): WorldEntity[] {
  const timestamp = Date.now();
  return [
    {
      id: `quest-${timestamp}-1`,
      type: "quest",
      name: "Rescue",
      description: "Save them.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      persistence: "persistent",
      data: {
        objectives: ["Find hideout"],
        completedObjectives: [],
        rewards: ["Gold"],
        difficulty: "medium"
      } as QuestData
    }
  ];
}

function generateMockSpells(context: string): WorldEntity[] {
  const timestamp = Date.now();
  return [
    {
      id: `spell-${timestamp}-1`,
      type: "spell",
      name: "Fireball",
      description: "Boom.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      persistence: "persistent",
      lastModified: timestamp,
      data: {
        level: 3,
        school: "evocation",
        castingTime: "action",
        components: { verbal: true, somatic: true },
        duration: "instant",
        damage: "8d6"
      } as SpellData
    }
  ];
}

function getMockItemNarration(context: string): string { return "They gleam."; }
function getMockNPCNarration(context: string): string { return "They are here."; }
function getMockEnemyNarration(context: string): string { return "They look hostile!"; }
function getMockSpellNarration(context: string): string { return "Magic fills the air."; }
