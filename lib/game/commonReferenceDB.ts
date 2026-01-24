// Common Reference Database - Read-Only Accessor Functions
// Provides AI with standard D&D entities without contaminating live state

import type { 
  CommonReferenceDB, 
  WeaponTemplate, 
  SpellTemplate, 
  RaceTemplate,
  ReferenceEntityType
} from "@/lib/types/commonReference";

import weaponsData from "@/lib/data/weapons.json";
import spellsData from "@/lib/data/spells.json";
import racesData from "@/lib/data/races.json";
import classesData from "@/lib/data/classes.json";
import referenceSeeds from "@/lib/data/reference-seeds.json";
import { fetchFullReferenceDB } from "@/lib/db/reference";

// Singleton instance with hybrid loading
let cachedReferenceDB: CommonReferenceDB | null = null;
let lastFetchTime = 0;
const CACHE_TTL = 300000; // 5 minutes

/**
 * Initialize and return the Common Reference Database.
 * During gameplay, this primarily uses the singleton cache.
 */
export function getCommonReferenceDB(): CommonReferenceDB {
  if (!cachedReferenceDB) {
     // SYNC FALLBACK: Initial load from static JSON if DB remains unfetched
     // This ensures zero-latency for the first call while background sync happens
      cachedReferenceDB = {
        weapons: (weaponsData as WeaponTemplate[]).concat(referenceSeeds.weapons as any[] || []),
        spells: (spellsData as SpellTemplate[]).concat(referenceSeeds.spells as any[] || []),
        races: racesData as RaceTemplate[],
        classes: (classesData || []) as any[], 
        armor: (referenceSeeds.armor as any[]) || [], 
        conditions: (referenceSeeds.conditions as any[]) || [], 
        npcArchetypes: (referenceSeeds.npcArchetypes as any[]) || [],
        enemyArchetypes: (referenceSeeds.enemyArchetypes as any[]) || [],
        backgrounds: [],
        actions: (referenceSeeds.actions as any[]) || [],
        damageTypes: (referenceSeeds.damageTypes as any[]) || [],
        items: (referenceSeeds.items as any[]) || [],
        npcs: [],
        enemies: [],
        inventory: [],
        NPC: [],
        ENEMY: [],
        ITEM: [],
        SPELL: [],
        EFFECT: [],
        AREA: [],
        LOCATION: [],
        QUEST: [],
        PLAYER: [],
        RACE: [],
        CLASS: [],
        ACTION: [],
        DAMAGE_TYPE: [],
        INVENTORY: []
      };
  }
  return cachedReferenceDB;
}

/**
 * Perform a fresh fetch from Firestore to refresh the cache.
 * Called by the Admin UI after mutations or periodically.
 */
export async function refreshReferenceDB(): Promise<void> {
    try {
        const freshDB = await fetchFullReferenceDB();
        // Only override lists that actually have data in Firestore
        // This allows gradual migration from JSON to DB
        if (freshDB.weapons.length > 0) cachedReferenceDB!.weapons = freshDB.weapons;
        if (freshDB.spells.length > 0) cachedReferenceDB!.spells = freshDB.spells;
        if (freshDB.races.length > 0) cachedReferenceDB!.races = freshDB.races;
        
        // These are DB-only for now
        cachedReferenceDB!.armor = freshDB.armor;
        cachedReferenceDB!.classes = freshDB.classes;
        cachedReferenceDB!.conditions = freshDB.conditions;
        cachedReferenceDB!.npcArchetypes = freshDB.npcArchetypes;
        cachedReferenceDB!.enemyArchetypes = freshDB.enemyArchetypes;
        cachedReferenceDB!.backgrounds = freshDB.backgrounds;

        lastFetchTime = Date.now();
        console.log("[REFERENCE] Cache refreshed from Firestore.");
    } catch (err) {
        console.error("[REFERENCE] Failed to refresh from Firestore, using locals.", err);
    }
}

/**
 * Get a weapon template by ID
 */
export function getWeaponTemplate(id: string): WeaponTemplate | undefined {
  const db = getCommonReferenceDB();
  return db.weapons.find(w => w.id === id);
}

/**
 * Get all weapons of a specific type
 */
export function getWeaponsByType(type: "simple" | "martial"): WeaponTemplate[] {
  const db = getCommonReferenceDB();
  return db.weapons.filter(w => w.type === type);
}

/**
 * Get a spell template by ID
 */
export function getSpellTemplate(id: string): SpellTemplate | undefined {
  const db = getCommonReferenceDB();
  return db.spells.find(s => s.id === id);
}

/**
 * Get all spells available to a specific class
 */
export function getSpellsByClass(className: string): SpellTemplate[] {
  const db = getCommonReferenceDB();
  return db.spells.filter(s => s.classes.includes(className.toLowerCase()));
}

/**
 * Get a race template by ID
 */
export function getRaceTemplate(id: string): RaceTemplate | undefined {
  const db = getCommonReferenceDB();
  return db.races.find(r => r.id === id);
}

/**
 * Search for entities by name (fuzzy match)
 */
export function searchReferenceDB(query: string): Partial<CommonReferenceDB> {
  const db = getCommonReferenceDB();
  const lowerQuery = query.toLowerCase();
  
  return {
    weapons: db.weapons.filter(w => w.name.toLowerCase().includes(lowerQuery)),
    spells: db.spells.filter(s => s.name.toLowerCase().includes(lowerQuery)),
    races: db.races.filter(r => r.name.toLowerCase().includes(lowerQuery)),
    npcArchetypes: db.npcArchetypes.filter(n => n.name.toLowerCase().includes(lowerQuery)),
    enemyArchetypes: db.enemyArchetypes.filter(e => e.name.toLowerCase().includes(lowerQuery))
  };
}

/**
 * Get a minimal reference summary for AI prompts
 * Filtered by aiVisibility and token-optimized.
 */
export function getReferenceDBSummary(service: "entityPopulator" | "ruleInterpreter"): any {
  const db = getCommonReferenceDB();
  
  const filter = (item: any) => item.aiVisibility?.allowed && item.aiVisibility.services.includes(service);

  return {
    weapons: db.weapons.filter(filter).map(w => {
        const resolvedActions = (w.weaponActions || []).map(actionId => 
            db.actions.find(a => a.id === actionId)
        ).filter((a): a is any => !!a);

        return {
            id: w.id,
            name: w.name,
            damage: w.damage,
            actions: resolvedActions.map((a: any) => ({
                name: a.name,
                damage: (a.damageInstances || []).map((di: any) => `${di.formula} ${di.type}`).join(" + "),
                costs: (a.resourceCosts || []).map((rc: any) => {
                    const isTiered = ["spell slot", "ki"].includes(rc.type.toLowerCase());
                    const levelStr = (isTiered && a.level !== undefined) ? ` (Level ${a.level})` : "";
                    return `${rc.amount} ${rc.type}${levelStr}`;
                }).join(", ")
            }))
        };
    }),
    spells: db.spells.filter(filter).map(s => ({
        id: s.id,
        name: s.name,
        level: s.level,
        damage: (s.damageInstances || []).map((di: any) => 
            `${di.formula} ${di.type}${di.context ? ` (${di.context})` : ""}`
        ).join(" + "),
        targeting: s.targeting ? `${s.targeting.scope}${s.targeting.count ? ` (${s.targeting.count})` : ""} ${s.targeting.targetType}` : undefined,
        duration: s.duration ? (s.duration.type === 'turns' ? `${s.duration.turns} turns` : s.duration.type) : undefined,
        costs: (s.resourceCosts || []).map((rc: any) => {
            const isTiered = ["spell slot", "ki"].includes(rc.type.toLowerCase());
            const levelStr = (isTiered && s.level !== undefined) ? ` (Level ${s.level})` : "";
            return `${rc.amount} ${rc.type}${levelStr}`;
        }).join(", ")
    })),
    races: db.races.filter(filter).map(r => ({ 
        id: r.id, 
        name: r.name, 
        size: r.size, 
        speed: r.speed, 
        traits: r.traits
    })),
    npcArchetypes: db.npcArchetypes.filter(filter).map(n => ({ 
        id: n.id, 
        name: n.name, 
        role: n.occupation, 
        traits: n.personalityTraits,
        stockInventoryId: n.stockInventoryId
    })),
    enemyArchetypes: db.enemyArchetypes.filter(filter).map(e => ({ 
        id: e.id, 
        name: e.name, 
        cr: e.cr, 
        hp: e.stats?.hp, 
        ac: e.stats?.ac
    })),
    globalActions: (db as any).actions?.filter(filter).map((a: any) => ({
        id: a.id,
        name: a.name,
        damage: (a.damageInstances || []).map((di: any) => `${di.formula} ${di.type}`).join(" + "),
        costs: (a.resourceCosts || []).map((rc: any) => `${rc.amount} ${rc.type}`).join(", ")
    })) || []
  };
}
