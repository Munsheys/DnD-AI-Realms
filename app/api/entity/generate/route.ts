export const maxDuration = 30;

import {
  EntityType,
  EntityCreationSignal,
  WorldEntity,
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

  if (
    lower.includes("dungeon") ||
    lower.includes("dark") ||
    lower.includes("ancient")
  ) {
    items.push({
      id: `item-${timestamp}-1`,
      type: "item",
      name: "Rusty Longsword",
      description:
        "An old blade covered in rust, but still sharp enough to be deadly.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        itemType: "weapon",
        equipped: false,
        properties: {
          damage: "1d8",
        },
      },
    });

    items.push({
      id: `item-${timestamp}-2`,
      type: "item",
      name: "Health Potion",
      description: "A red vial containing a healing elixir.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        itemType: "consumable",
        equipped: false,
        charges: 1,
        maxCharges: 1,
        properties: {
          effect: "Heals 2d4+2 HP",
        },
      },
    });
  } else if (
    lower.includes("tavern") ||
    lower.includes("shop") ||
    lower.includes("merchant")
  ) {
    items.push({
      id: `item-${timestamp}-1`,
      type: "item",
      name: "Fine Steel Dagger",
      description: "A well-crafted dagger with a leather-wrapped hilt.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        itemType: "weapon",
        equipped: false,
        properties: {
          damage: "1d4",
        },
      },
    });
  } else {
    // Default generic item
    items.push({
      id: `item-${timestamp}-1`,
      type: "item",
      name: "Mysterious Amulet",
      description:
        "An ornate amulet with strange runes etched into its surface.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        itemType: "quest",
        equipped: false,
      },
    });
  }

  return items;
}

function generateMockNPCs(context: string): WorldEntity[] {
  const lower = context.toLowerCase();
  const npcs: WorldEntity[] = [];
  const timestamp = Date.now();

  if (lower.includes("tavern") || lower.includes("inn")) {
    npcs.push({
      id: `npc-${timestamp}-1`,
      type: "npc",
      name: "Garrick the Innkeeper",
      description: "A stout, friendly man with a bushy beard and a warm smile.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        relationship: "neutral",
        isAlive: true,
        occupation: "Innkeeper",
        stats: {
          str: 12,
          dex: 10,
          con: 14,
          int: 11,
          wis: 13,
          cha: 15,
        },
      },
    });
  } else if (lower.includes("shop") || lower.includes("merchant")) {
    npcs.push({
      id: `npc-${timestamp}-1`,
      type: "npc",
      name: "Elara the Merchant",
      description: "A shrewd trader with keen eyes and a silver tongue.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        relationship: "neutral",
        isAlive: true,
        occupation: "Merchant",
        stats: {
          str: 8,
          dex: 12,
          con: 10,
          int: 14,
          wis: 12,
          cha: 16,
        },
      },
    });
  } else if (lower.includes("guard") || lower.includes("soldier")) {
    npcs.push({
      id: `npc-${timestamp}-1`,
      type: "npc",
      name: "Captain Thorne",
      description: "A battle-hardened warrior with scars and a stern demeanor.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        relationship: "ally",
        isAlive: true,
        occupation: "Guard Captain",
        stats: {
          str: 16,
          dex: 14,
          con: 15,
          int: 10,
          wis: 12,
          cha: 13,
        },
      },
    });
  } else {
    // Default mysterious NPC
    npcs.push({
      id: `npc-${timestamp}-1`,
      type: "npc",
      name: "Hooded Stranger",
      description: "A mysterious figure cloaked in shadow.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        relationship: "neutral",
        isAlive: true,
        occupation: "Unknown",
        stats: {
          str: 10,
          dex: 14,
          con: 12,
          int: 15,
          wis: 14,
          cha: 12,
        },
      },
    });
  }

  return npcs;
}

function generateMockEnemies(context: string): WorldEntity[] {
  const lower = context.toLowerCase();
  const enemies: WorldEntity[] = [];
  const timestamp = Date.now();

  if (
    lower.includes("dungeon") ||
    lower.includes("cave") ||
    lower.includes("underground")
  ) {
    enemies.push({
      id: `enemy-${timestamp}-1`,
      type: "enemy",
      name: "Goblin Scout",
      description:
        "A small, green-skinned creature with beady eyes and sharp teeth.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        hp: 7,
        maxHp: 7,
        ac: 15,
        stats: {
          str: 8,
          dex: 14,
          con: 10,
          int: 10,
          wis: 8,
          cha: 8,
        },
        threatLevel: "minion",
      },
    });

    enemies.push({
      id: `enemy-${timestamp}-2`,
      type: "enemy",
      name: "Goblin Warrior",
      description: "A larger goblin wielding a crude scimitar.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        hp: 11,
        maxHp: 11,
        ac: 16,
        stats: {
          str: 10,
          dex: 14,
          con: 12,
          int: 10,
          wis: 8,
          cha: 8,
        },
        threatLevel: "standard",
      },
    });
  } else if (lower.includes("forest") || lower.includes("woods")) {
    enemies.push({
      id: `enemy-${timestamp}-1`,
      type: "enemy",
      name: "Dire Wolf",
      description: "A massive wolf with matted fur and glowing yellow eyes.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        hp: 37,
        maxHp: 37,
        ac: 14,
        stats: {
          str: 17,
          dex: 15,
          con: 15,
          int: 3,
          wis: 12,
          cha: 7,
        },
        threatLevel: "elite",
      },
    });
  } else if (
    lower.includes("undead") ||
    lower.includes("crypt") ||
    lower.includes("tomb")
  ) {
    enemies.push({
      id: `enemy-${timestamp}-1`,
      type: "enemy",
      name: "Skeleton Warrior",
      description:
        "Animated bones held together by dark magic, wielding a rusty sword.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        hp: 13,
        maxHp: 13,
        ac: 13,
        stats: {
          str: 10,
          dex: 14,
          con: 15,
          int: 6,
          wis: 8,
          cha: 5,
        },
        threatLevel: "standard",
      },
    });
  } else {
    // Default bandit
    enemies.push({
      id: `enemy-${timestamp}-1`,
      type: "enemy",
      name: "Bandit",
      description:
        "A rough-looking human with a scarred face and leather armor.",
      createdAt: timestamp,
      createdBy: "ai",
      status: "active",
      lastModified: timestamp,
      data: {
        hp: 11,
        maxHp: 11,
        ac: 12,
        stats: {
          str: 11,
          dex: 12,
          con: 12,
          int: 10,
          wis: 10,
          cha: 10,
        },
        threatLevel: "standard",
      },
    });
  }

  return enemies;
}

function generateMockLocations(context: string): WorldEntity[] {
  const lower = context.toLowerCase();
  const timestamp = Date.now();

  if (lower.includes("dungeon") || lower.includes("dark")) {
    return [
      {
        id: `location-${timestamp}-1`,
        type: "location",
        name: "Ancient Dungeon Entrance",
        description:
          "A crumbling stone archway leads into darkness. Moss covers the walls, and the air is thick with the smell of decay.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          isDiscovered: true,
          features: ["dark", "ancient", "dangerous", "stone"],
        },
      },
    ];
  } else if (lower.includes("forest") || lower.includes("woods")) {
    return [
      {
        id: `location-${timestamp}-1`,
        type: "location",
        name: "Moonlit Clearing",
        description:
          "A peaceful glade bathed in silvery moonlight. Fireflies dance among the wildflowers.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          isDiscovered: true,
          features: ["peaceful", "natural", "moonlit", "safe"],
        },
      },
    ];
  } else if (lower.includes("tavern") || lower.includes("inn")) {
    return [
      {
        id: `location-${timestamp}-1`,
        type: "location",
        name: "The Prancing Pony Tavern",
        description:
          "A warm, cozy tavern filled with the smell of roasted meat and ale. Patrons laugh and tell stories by the fireplace.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          isDiscovered: true,
          features: ["warm", "safe", "social", "indoor"],
        },
      },
    ];
  } else {
    return [
      {
        id: `location-${timestamp}-1`,
        type: "location",
        name: "Mysterious Chamber",
        description:
          "A strange room with no obvious purpose. The walls are smooth and featureless.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          isDiscovered: true,
          features: ["mysterious", "unknown"],
        },
      },
    ];
  }
}

function generateMockEffects(context: string): WorldEntity[] {
  const timestamp = Date.now();
  const lower = context.toLowerCase();

  if (lower.includes("poison") || lower.includes("toxic")) {
    return [
      {
        id: `effect-${timestamp}-1`,
        type: "effect",
        name: "Poisoned",
        description: "You feel sick and weakened.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          targetId: "player-1", // Mock target
          duration: 3,
          effectType: "debuff",
          mechanicalEffect: "Disadvantage on attack rolls and ability checks",
        },
      },
    ];
  } else if (lower.includes("bless") || lower.includes("holy")) {
    return [
      {
        id: `effect-${timestamp}-1`,
        type: "effect",
        name: "Blessed",
        description: "Divine energy flows through you.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          targetId: "player-1",
          duration: 10,
          effectType: "buff",
          mechanicalEffect: "+1d4 to attack rolls and saving throws",
        },
      },
    ];
  } else {
    return [
      {
        id: `effect-${timestamp}-1`,
        type: "effect",
        name: "Haste",
        description: "Your movements become supernaturally quick.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          targetId: "player-1",
          duration: 5,
          effectType: "buff",
          mechanicalEffect:
            "Double movement speed, +2 AC, advantage on DEX saves",
        },
      },
    ];
  }
}

function generateMockQuests(context: string): WorldEntity[] {
  const timestamp = Date.now();
  const lower = context.toLowerCase();

  if (lower.includes("rescue") || lower.includes("save")) {
    return [
      {
        id: `quest-${timestamp}-1`,
        type: "quest",
        name: "Rescue the Merchant's Daughter",
        description:
          "A local merchant's daughter has been kidnapped by bandits. Find her and bring her home safely.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          objectives: [
            "Find the bandit hideout",
            "Defeat the bandit leader",
            "Rescue the merchant's daughter",
            "Return to the merchant",
          ],
          completedObjectives: [],
          rewards: ["500 gold", "Merchant's favor", "Magic ring"],
          difficulty: "medium",
        },
      },
    ];
  } else if (
    lower.includes("kill") ||
    lower.includes("defeat") ||
    lower.includes("slay")
  ) {
    return [
      {
        id: `quest-${timestamp}-1`,
        type: "quest",
        name: "Slay the Dragon",
        description:
          "A fearsome dragon has been terrorizing nearby villages. The people need a hero.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          objectives: [
            "Gather information about the dragon",
            "Find the dragon's lair",
            "Defeat the dragon",
          ],
          completedObjectives: [],
          rewards: [
            "Dragon's hoard",
            "Title of Dragon Slayer",
            "Legendary weapon",
          ],
          difficulty: "deadly",
        },
      },
    ];
  } else {
    return [
      {
        id: `quest-${timestamp}-1`,
        type: "quest",
        name: "Investigate the Ruins",
        description:
          "Strange lights have been seen in the old ruins. Discover what's causing them.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          objectives: [
            "Travel to the ruins",
            "Investigate the source of the lights",
            "Report findings",
          ],
          completedObjectives: [],
          rewards: ["200 gold", "Ancient artifact"],
          difficulty: "easy",
        },
      },
    ];
  }
}

// ============================================================================
// NARRATION HELPERS
// ============================================================================

function getMockItemNarration(context: string): string {
  const lower = context.toLowerCase();
  if (lower.includes("dungeon")) {
    return "They appear to have been left behind by previous adventurers.";
  } else if (lower.includes("tavern") || lower.includes("shop")) {
    return "The merchant offers them at a fair price.";
  }
  return "They gleam mysteriously in the light.";
}

function getMockNPCNarration(context: string): string {
  const lower = context.toLowerCase();
  if (lower.includes("tavern")) {
    return "They seem friendly and willing to talk.";
  } else if (lower.includes("guard")) {
    return "They watch you carefully, hands on their weapons.";
  }
  return "They regard you with curiosity.";
}

function getMockEnemyNarration(context: string): string {
  const lower = context.toLowerCase();
  if (lower.includes("dungeon")) {
    return "They snarl and prepare to attack!";
  } else if (lower.includes("forest")) {
    return "They emerge from the shadows, teeth bared!";
  }
  return "They look hostile!";
}

function generateMockSpells(context: string): WorldEntity[] {
  const timestamp = Date.now();
  const lower = context.toLowerCase();

  if (
    lower.includes("fire") ||
    lower.includes("evocation") ||
    lower.includes("damage")
  ) {
    return [
      {
        id: `spell-${timestamp}-1`,
        type: "spell",
        name: "Fireball",
        description:
          "A bright streak flashes from your pointing finger to a point you choose within range and then blossoms with a low roar into an explosion of flame.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          level: 3,
          school: "evocation",
          castingTime: "1 action",
          range: "150 feet",
          components: {
            verbal: true,
            somatic: true,
            material: "A tiny ball of bat guano and sulfur",
          },
          duration: "Instantaneous",
          damage: "8d6",
          savingThrow: {
            ability: "dex",
            effect: "half damage",
          },
        },
      },
    ];
  } else if (
    lower.includes("heal") ||
    lower.includes("cure") ||
    lower.includes("abjuration")
  ) {
    return [
      {
        id: `spell-${timestamp}-1`,
        type: "spell",
        name: "Cure Wounds",
        description:
          "A creature you touch regains a number of hit points equal to 1d8 + your spellcasting ability modifier.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          level: 1,
          school: "evocation",
          castingTime: "1 action",
          range: "Touch",
          components: {
            verbal: true,
            somatic: true,
          },
          duration: "Instantaneous",
          damage: "1d8",
        },
      },
    ];
  } else if (
    lower.includes("illusion") ||
    lower.includes("trick") ||
    lower.includes("deceive")
  ) {
    return [
      {
        id: `spell-${timestamp}-1`,
        type: "spell",
        name: "Mirror Image",
        description:
          "Three illusory duplicates of yourself appear in your space, moving with you and mimicking your actions.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          level: 2,
          school: "illusion",
          castingTime: "1 action",
          range: "Self",
          components: {
            verbal: true,
            somatic: true,
          },
          duration: "1 minute",
        },
      },
    ];
  } else if (
    lower.includes("summon") ||
    lower.includes("conjuration") ||
    lower.includes("creature")
  ) {
    return [
      {
        id: `spell-${timestamp}-1`,
        type: "spell",
        name: "Conjure Animals",
        description:
          "You summon fey spirits that take the form of beasts and appear in unoccupied spaces that you can see within range.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          level: 3,
          school: "conjuration",
          castingTime: "1 action",
          range: "60 feet",
          components: {
            verbal: true,
            somatic: true,
          },
          duration: "Concentration, up to 1 hour",
        },
      },
    ];
  } else {
    // Default cantrip
    return [
      {
        id: `spell-${timestamp}-1`,
        type: "spell",
        name: "Mage Hand",
        description:
          "A spectral, floating hand appears at a point you choose within range.",
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        lastModified: timestamp,
        data: {
          level: 0,
          school: "conjuration",
          castingTime: "1 action",
          range: "30 feet",
          components: {
            verbal: true,
            somatic: true,
          },
          duration: "1 minute",
        },
      },
    ];
  }
}

function getMockSpellNarration(context: string): string {
  const lower = context.toLowerCase();
  if (lower.includes("fire") || lower.includes("damage")) {
    return "The arcane knowledge of destructive magic fills your mind.";
  } else if (lower.includes("heal")) {
    return "You feel the divine power of healing magic flow through you.";
  } else if (lower.includes("illusion")) {
    return "The secrets of deception and trickery reveal themselves to you.";
  } else if (lower.includes("summon")) {
    return "You learn the ancient words to call forth magical creatures.";
  }
  return "Arcane knowledge manifests in your consciousness.";
}
