import { GameState } from "@/lib/types/game";
import { WorldEntity, NPCData } from "@/lib/types/entity";
import { ShopType } from "@/lib/types/commonReference";
import { getCommonReferenceDB } from "./commonReferenceDB";
import { updateEntity } from "./entityHelpers";

/**
 * Seeding categories for items based on ShopType
 */
const SHOP_STOCK_CATEGORIES: Record<ShopType, { weapon?: boolean; armor?: boolean; consumable?: boolean; tool?: boolean }> = {
    blacksmith: { weapon: true, armor: true },
    alchemist: { consumable: true },
    doctor: { consumable: true, tool: true },
    general: { weapon: true, armor: true, consumable: true, tool: true },
    innkeeper: { consumable: true }, // Primarily rations/food
    magic_shop: { consumable: true, tool: true } // Scrolls, wands, components
};

/**
 * Seeds or restocks a merchant's stock inventory based on their shop type.
 */
export function seedShopInventory(state: GameState, merchantId: string): GameState {
    const merchant = state.entities[merchantId];
    if (!merchant || merchant.type !== "npc") return state;
    
    const data = merchant.data as NPCData;
    const shopType = data.shopType || "general";
    const stockId = data.stockInventoryId;
    
    if (!stockId) return state;
    
    const db = getCommonReferenceDB();
    const categories = SHOP_STOCK_CATEGORIES[shopType] || SHOP_STOCK_CATEGORIES.general;
    
    // Collect all potential items from the reference DB
    // We check against the Template types and explicit itemType if available
    const possibleItems = [
        ...(categories.weapon ? db.weapons.map(w => ({ id: w.id, type: "weapon" })) : []),
        ...(categories.armor ? db.armor.map(a => ({ id: a.id, type: "armor" })) : []),
        ...(categories.consumable ? db.spells.filter(s => s.level <= 2).map(s => ({ id: s.id, type: "spell_scroll" })) : []), // Mock scrolls
    ];

    // Fallback if DB is empty (common in dev/test)
    if (possibleItems.length === 0) {
        possibleItems.push({ id: "item-healing-potion", type: "consumable" });
        if (categories.weapon) possibleItems.push({ id: "longsword", type: "weapon" });
        if (categories.armor) possibleItems.push({ id: "leather-armor", type: "armor" });
    }

    // Randomly pick size based on shop type importance
    const stockCount = shopType === "general" ? 8 : 5;
    const finalStock: string[] = [];
    
    for (let i = 0; i < stockCount; i++) {
        const item = possibleItems[Math.floor(Math.random() * possibleItems.length)];
        finalStock.push(item.id);
    }

    // Update the stock inventory entity
    const stockInv = state.entities[stockId];
    if (stockInv && stockInv.type === "inventory") {
        console.log(`[ECONOMY] Restocked ${merchant.name} (${shopType}) with ${finalStock.length} items.`);
        return updateEntity(state, stockId, {
            data: {
                ...stockInv.data,
                items: finalStock
            }
        } as any);
    }
    
    return state;
}

/**
 * World-wide merchant restock triggered by major events (like Long Rest).
 */
export function restockAllMerchants(state: GameState): GameState {
    let newState = state;
    const npcEntities = Object.values(state.entities).filter(e => e.type === "npc");
    
    for (const npc of npcEntities) {
        const data = npc.data as NPCData;
        if (data.stockInventoryId) {
            newState = seedShopInventory(newState, npc.id);
        }
    }
    
    return newState;
}
