import { db } from '@/lib/firebase';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { getReferenceEntitiesByType } from './reference';

import { WorldEntity } from '../types/entity';

/**
 * Item reference in an inventory
 */
export interface InventoryItemRef {
  id: string;
  type: 'WEAPON' | 'ARMOR' | 'ITEM' | 'SPELL';
  quantity?: number;
}

/**
 * Resolved inventory item with full entity data
 */
export interface ResolvedInventoryItem {
  ref: InventoryItemRef;
  entity: WorldEntity; // The full entity data
}

/**
 * Resolves an inventory's item references to full entity data
 */
export async function resolveInventoryItems(inventoryId: string): Promise<ResolvedInventoryItem[]> {
  try {
    // Get the inventory entity
    const inventoryDoc = await getDoc(doc(db, 'reference_entities', `INVENTORY_${inventoryId}`));
    
    if (!inventoryDoc.exists()) {
      throw new Error(`Inventory ${inventoryId} not found`);
    }

    const inventory = inventoryDoc.data();
    const itemRefs = inventory.items || [];

    // Resolve each item reference
    const resolved: ResolvedInventoryItem[] = [];
    
    for (const ref of itemRefs) {
      try {
        // Map type to collection key
        const collectionKey = getCollectionKeyFromType(ref.type);
        const docId = `${ref.type}_${ref.id}`;
        
        const itemDoc = await getDoc(doc(db, 'reference_entities', docId));
        
        if (itemDoc.exists()) {
          resolved.push({
            ref,
            entity: itemDoc.data() as WorldEntity
          });
        } else {
          console.warn(`Item ${ref.id} of type ${ref.type} not found`);
        }
      } catch (error) {
        console.error(`Error resolving item ${ref.id}:`, error);
      }
    }

    return resolved;
  } catch (error) {
    console.error('Error resolving inventory:', error);
    throw error;
  }
}

/**
 * Adds an item reference to an inventory
 */
export async function addItemToInventory(
  inventoryId: string,
  itemId: string,
  itemType: InventoryItemRef['type'],
  quantity: number = 1
): Promise<void> {
  const docRef = doc(db, 'reference_entities', `INVENTORY_${inventoryId}`);
  
  const newItem: InventoryItemRef = {
    id: itemId,
    type: itemType,
    quantity
  };

  await updateDoc(docRef, {
    items: arrayUnion(newItem)
  });
}

/**
 * Removes an item reference from an inventory
 */
export async function removeItemFromInventory(
  inventoryId: string,
  itemId: string
): Promise<void> {
  const docRef = doc(db, 'reference_entities', `INVENTORY_${inventoryId}`);
  const inventoryDoc = await getDoc(docRef);
  
  if (!inventoryDoc.exists()) {
    throw new Error(`Inventory ${inventoryId} not found`);
  }

  const inventory = inventoryDoc.data();
  const items = inventory.items || [];
  
  // Filter out the item
  const updatedItems = items.filter((item: InventoryItemRef) => item.id !== itemId);
  
  await updateDoc(docRef, {
    items: updatedItems
  });
}

/**
 * Updates the quantity of an item in an inventory
 */
export async function updateItemQuantity(
  inventoryId: string,
  itemId: string,
  quantity: number
): Promise<void> {
  const docRef = doc(db, 'reference_entities', `INVENTORY_${inventoryId}`);
  const inventoryDoc = await getDoc(docRef);
  
  if (!inventoryDoc.exists()) {
    throw new Error(`Inventory ${inventoryId} not found`);
  }

  const inventory = inventoryDoc.data();
  const items = inventory.items || [];
  
  // Update the item's quantity
  const updatedItems = items.map((item: InventoryItemRef) =>
    item.id === itemId ? { ...item, quantity } : item
  );
  
  await updateDoc(docRef, {
    items: updatedItems
  });
}

/**
 * Helper to map entity type to collection key
 */
function getCollectionKeyFromType(type: string): string {
  const mapping: Record<string, string> = {
    'WEAPON': 'weapon',
    'ARMOR': 'armor',
    'ITEM': 'ITEM',
    'SPELL': 'spell'
  };
  return mapping[type] || type;
}
