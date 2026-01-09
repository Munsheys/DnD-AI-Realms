import { WorldEntity, EnemyData, LocationData } from "@/lib/types/entity";
import { GameState, CampaignSeed } from "@/lib/types/game";
import { getEntities } from "./entityHelpers";

export interface EnemyGenerationContext {
  theme: string;
  difficultyRating: number;
  locationDescription: string;
  locationFeatures: string[];
  existingEntities: string[]; // Names or descriptions of NPCs/Items present
}

/**
 * Prepares the context for the AI to generate enemies
 */
export function prepareEnemyContext(
  state: GameState,
  scene: WorldEntity & { data: LocationData }
): EnemyGenerationContext {
  const childEntities = scene.data.childEntityIds 
    ? getEntities(state, scene.data.childEntityIds)
    : [];

  return {
    theme: state.campaignSeed.theme,
    difficultyRating: scene.data.difficultyRating,
    locationDescription: scene.description,
    locationFeatures: scene.data.features,
    existingEntities: childEntities.map(e => `${e.name}: ${e.description}`)
  };
}

/**
 * MOCK: Validates AI-generated enemy entities
 * In a real scenario, this would check against a Zod schema or similar.
 */
export function validateEnemyEntity(entity: any): entity is WorldEntity & { data: EnemyData } {
  return (
    entity &&
    entity.type === "enemy" &&
    typeof entity.name === "string" &&
    entity.data &&
    typeof entity.data.hp === "number" &&
    typeof entity.data.ac === "number" &&
    entity.data.stats &&
    typeof entity.data.stats.str === "number"
  );
}

/**
 * MOCK: Creates a standard enemy if AI fails or for testing
 */
export function createDefaultEnemy(
  name: string,
  difficultyRating: number
): WorldEntity & { data: EnemyData } {
  const id = `enemy-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
  const hpBase = 5 + (difficultyRating * 5);
  
  return {
    id,
    type: "enemy",
    name,
    description: `A dangerous ${name} encountered in the dungeon.`,
    createdAt: Date.now(),
    lastModified: Date.now(),
    createdBy: "system",
    status: "active",
    persistence: "scene-local",
    data: {
      race: "half-orc", // Default race for mock enemy
      class: "fighter",
      level: Math.max(1, difficultyRating),
      hp: hpBase,
      maxHp: hpBase,
      ac: 10 + Math.floor(difficultyRating / 2),
      stats: {
        str: 10 + difficultyRating,
        dex: 10,
        con: 10 + difficultyRating,
        int: 8,
        wis: 8,
        cha: 8
      },
      baseStats: {
        str: 10 + difficultyRating,
        dex: 10,
        con: 10 + difficultyRating,
        int: 8,
        wis: 8,
        cha: 8
      },
      backstory: `A dangerous ${name} encountered in the dungeon.`,
      background: {
        type: "outlander",
        name: "Wild Predator",
        narrative: "Raised in the harsh wilderness, this creature knows only the hunt."
      },
      affinity: {},
      xp: difficultyRating * 100,
      gold: difficultyRating * 10,
      skills: [],
      spellSlots: {},
      inventory: [],
      equippedIds: [],
      knownSpellIds: [],
      weaponProficiencies: ["simple"],
      armorProficiencies: ["light"],
      threatLevel: difficultyRating > 5 ? "elite" : "standard"
    }
  };
}
