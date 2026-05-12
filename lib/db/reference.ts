import { db } from "@/lib/firebase";
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  collection, 
  getDocs, 
  query, 
  where,
  orderBy,
  onSnapshot
} from "firebase/firestore";
import { BaseReferenceTemplate, ReferenceEntityType, CommonReferenceDB } from "@/lib/types/commonReference";

const COLLECTION_NAME = "reference_entities";

/**
 * Saves or updates a reference entity (blueprint).
 * This is an administrative operation.
 */
export async function saveReferenceEntity(type: ReferenceEntityType, data: BaseReferenceTemplate): Promise<void> {
  const docId = `${type}_${data.id}`;
  const docRef = doc(db, COLLECTION_NAME, docId);
  
  const payload = {
    ...data,
    entityType: type,
    lastModified: Date.now()
  };

  await setDoc(docRef, payload);
}

/**
 * Fetches all reference entities of a specific type.
 */
export async function getReferenceEntitiesByType<T extends BaseReferenceTemplate>(type: ReferenceEntityType): Promise<T[]> {
  const refCollection = collection(db, COLLECTION_NAME);
  const q = query(refCollection, where("entityType", "==", type), orderBy("id", "asc"));
  const snapshot = await getDocs(q);
  
  const results: T[] = [];
  snapshot.forEach((doc) => {
    results.push(doc.data() as T);
  });
  
  return results;
}

/**
 * Deletes a reference entity.
 */
export async function deleteReferenceEntity(type: ReferenceEntityType, id: string): Promise<void> {
  const docId = `${type}_${id}`;
  const docRef = doc(db, COLLECTION_NAME, docId);
  await deleteDoc(docRef);
}

/**
 * Fetches the entire Reference DB (Cached or Fresh).
 */
export async function fetchFullReferenceDB(): Promise<CommonReferenceDB> {
  const refCollection = collection(db, COLLECTION_NAME);
  const snapshot = await getDocs(refCollection);
  
  const db_obj: CommonReferenceDB = {
    weapons: [],
    armor: [],
    spells: [],
    races: [],
    classes: [],
    conditions: [],
    npcArchetypes: [],
    enemyArchetypes: [],
    backgrounds: [],
    actions: [],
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
    INVENTORY: [],
    damageTypes: [],
    items: [],
    npcs: [],
    enemies: [],
    inventory: []
  };

  snapshot.forEach((doc) => {
    const data = doc.data();
    const type = data.entityType as ReferenceEntityType;
    
    switch (type) {
        case "weapon":
        case "WEAPON": 
            db_obj.weapons.push(data as any); 
            db_obj.ITEM.push(data as any); 
            break;
        case "armor":
        case "ARMOR": 
            db_obj.armor.push(data as any); 
            db_obj.ITEM.push(data as any);
            break;
        case "item":
        case "ITEM": 
            db_obj.items.push(data as any);
            db_obj.ITEM.push(data as any); 
            break;
        case "spell": 
        case "SPELL":
            db_obj.spells.push(data as any); 
            db_obj.SPELL.push(data as any); 
            break;
        case "race": 
        case "RACE":
            db_obj.races.push(data as any); 
            db_obj.RACE.push(data as any); 
            break;
        case "class": 
        case "CLASS":
            db_obj.classes.push(data as any); 
            db_obj.CLASS.push(data as any); 
            break;
        case "condition": 
        case "EFFECT":
            db_obj.conditions.push(data as any); 
            db_obj.EFFECT.push(data as any); 
            break;
        case "npcArchetype": 
        case "NPC":
            db_obj.npcArchetypes.push(data as any); 
            db_obj.NPC.push(data as any); 
            db_obj.npcs.push(data as any);
            break;
        case "enemyArchetype": 
        case "ENEMY":
            db_obj.enemyArchetypes.push(data as any); 
            db_obj.ENEMY.push(data as any); 
            db_obj.enemies.push(data as any);
            break;
        case "bgTemplate": 
        case "BACKGROUND":
            db_obj.backgrounds.push(data as any); 
            break;
        case "action": 
        case "ACTION":
            db_obj.actions.push(data as any); 
            db_obj.ACTION.push(data as any); 
            break;
        case "AREA": db_obj.AREA.push(data as any); break;
        case "LOCATION": db_obj.LOCATION.push(data as any); break;
        case "QUEST": db_obj.QUEST.push(data as any); break;
        case "PLAYER": db_obj.PLAYER.push(data as any); break;
        case "DAMAGE_TYPE": db_obj.DAMAGE_TYPE.push(data as any); (db_obj as any).damageTypes.push(data as any); break;
        case "INVENTORY": db_obj.INVENTORY.push(data as any); (db_obj as any).inventory.push(data as any); break;
    }
  });

  return db_obj;
}

/**
 * Subscribes to full Reference DB changes.
 */
export function subscribeToFullReferenceDB(callback: (db: CommonReferenceDB) => void) {
  const refCollection = collection(db, COLLECTION_NAME);
  return onSnapshot(refCollection, (snapshot) => {
    const db_obj: CommonReferenceDB = {
        weapons: [],
        armor: [],
        spells: [],
        races: [],
        classes: [],
        conditions: [],
        npcArchetypes: [],
        enemyArchetypes: [],
        backgrounds: [],
        actions: [],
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
        INVENTORY: [],
        damageTypes: [],
        items: [],
        npcs: [],
        enemies: [],
        inventory: []
    };

    snapshot.forEach((doc) => {
        const data = doc.data();
        const type = data.entityType as ReferenceEntityType;
        
        switch (type) {
            case "weapon":
            case "WEAPON": 
                db_obj.weapons.push(data as any); 
                db_obj.ITEM.push(data as any); 
                break;
            case "armor":
            case "ARMOR": 
                db_obj.armor.push(data as any); 
                db_obj.ITEM.push(data as any);
                break;
            case "item":
            case "ITEM": 
                db_obj.items.push(data as any);
                db_obj.ITEM.push(data as any); 
                break;
            case "spell": 
            case "SPELL":
                db_obj.spells.push(data as any); 
                db_obj.SPELL.push(data as any); 
                break;
            case "race": 
            case "RACE":
                db_obj.races.push(data as any); 
                db_obj.RACE.push(data as any); 
                break;
            case "class": 
            case "CLASS":
                db_obj.classes.push(data as any); 
                db_obj.CLASS.push(data as any); 
                break;
            case "condition": 
            case "EFFECT":
                db_obj.conditions.push(data as any); 
                db_obj.EFFECT.push(data as any); 
                break;
            case "npcArchetype": 
            case "NPC":
                db_obj.npcArchetypes.push(data as any); 
                db_obj.NPC.push(data as any); 
                db_obj.npcs.push(data as any);
                break;
            case "enemyArchetype": 
            case "ENEMY":
                db_obj.enemyArchetypes.push(data as any); 
                db_obj.ENEMY.push(data as any); 
                db_obj.enemies.push(data as any);
                break;
            case "bgTemplate": 
            case "BACKGROUND":
                db_obj.backgrounds.push(data as any); 
                break;
            case "action": 
            case "ACTION":
                db_obj.actions.push(data as any); 
                db_obj.ACTION.push(data as any); 
                break;
            case "AREA": db_obj.AREA.push(data as any); break;
            case "LOCATION": db_obj.LOCATION.push(data as any); break;
            case "QUEST": db_obj.QUEST.push(data as any); break;
            case "PLAYER": db_obj.PLAYER.push(data as any); break;
            case "DAMAGE_TYPE": db_obj.DAMAGE_TYPE.push(data as any); (db_obj as any).damageTypes.push(data as any); break;
            case "INVENTORY": db_obj.INVENTORY.push(data as any); (db_obj as any).inventory.push(data as any); break;
        }
    });
    callback(db_obj);
  });
}

/**
 * Clears the entire reference DB collection.
 * DANGER: This is a destructive action for reseeding.
 */
export async function clearAllReferenceEntities(): Promise<void> {
    const refCollection = collection(db, COLLECTION_NAME);
    const snapshot = await getDocs(refCollection);
    
    // Batch delete (max 500 per batch)
    // Simple implementation for decent size collections
    // For large collections, we'd chunk it.
    const batch = (await import("firebase/firestore")).writeBatch(db);
    let count = 0;
    
    snapshot.forEach((doc) => {
        batch.delete(doc.ref);
        count++;
    });
    
    if (count > 0) {
        await batch.commit();
    }
}
