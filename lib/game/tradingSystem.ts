/**
 * Trading System
 * Handles buy/sell transactions between players and NPCs (merchants, innkeepers, etc.)
 * Follows D&D 5e trading rules with Charisma-based price negotiation
 */

import { GameState } from "@/lib/types/game";
import { 
  WorldEntity, 
  NPCData, 
  PlayerData, 
  InventoryData,
  isNPCEntity, 
  isPlayerEntity,
  isInventoryEntity,
  isItemEntity,
  ItemRarity
} from "@/lib/types/entity";
import { getEntity, updateEntity } from "./entityHelpers";

// ============================================================================
// TYPES
// ============================================================================

export interface TradeValidation {
  valid: boolean;
  error?: string;
  finalPrice?: number;
}

export interface MerchantInventoryInfo {
  inventoryId: string;
  items: WorldEntity[];
  isStockInventory: boolean;
}

export interface TransactionResult {
  success: boolean;
  message: string;
  newState?: GameState;
  dealerCounter?: number; // NPC's counter-offer price
  phase?: "COMPLETED" | "NEGOTIATING" | "FAILED";
}

export interface NegotiatedDeal {
    itemId: string;
    quantity: number;
    playerOffer: number;
    merchantCounter?: number;
    status: "PENDING" | "ACCEPTED" | "REJECTED";
}

// ============================================================================
// PRICING CONSTANTS (D&D 5e Standard)
// ============================================================================

const RARITY_BASE_PRICES: Record<ItemRarity, number> = {
  "common": 50,
  "uncommon": 100,
  "rare": 500,
  "very rare": 5000,
  "legendary": 50000,
  "story": 0 // Priceless, cannot be bought/sold normally
};

const SELL_PRICE_MULTIPLIER = 0.5; // Merchants buy at 50% of value

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get the appropriate inventory for trading with a merchant
 * Prioritizes stockInventoryId if available, falls back to regular inventoryId
 */
export function getMerchantInventory(
  state: GameState,
  merchantId: string
): MerchantInventoryInfo | null {
  const merchant = getEntity(state, merchantId);
  
  if (!merchant || !isNPCEntity(merchant)) {
    return null;
  }
  
  const merchantData = merchant.data as NPCData;
  
  // Check for stock inventory first (merchant-specific)
  if (merchantData.stockInventoryId) {
    const stockInventory = getEntity(state, merchantData.stockInventoryId);
    if (stockInventory && isInventoryEntity(stockInventory)) {
      const items = stockInventory.data.items
        .map(itemId => getEntity(state, itemId))
        .filter((item): item is WorldEntity => item !== null && isItemEntity(item));
      
      return {
        inventoryId: merchantData.stockInventoryId,
        items,
        isStockInventory: true
      };
    }
  }
  
  // Fall back to regular inventory
  const regularInventory = getEntity(state, merchantData.inventoryId);
  if (regularInventory && isInventoryEntity(regularInventory)) {
    const items = regularInventory.data.items
      .map(itemId => getEntity(state, itemId))
      .filter((item): item is WorldEntity => item !== null && isItemEntity(item));
    
    return {
      inventoryId: merchantData.inventoryId,
      items,
      isStockInventory: false
    };
  }
  
  return null;
}

/**
 * Calculate base price for an item based on rarity or explicit cost
 */
export function calculateItemPrice(
  item: WorldEntity,
  transactionType: "buy" | "sell"
): number {
  if (!isItemEntity(item)) return 0;
  
  const itemData = item.data;
  
  // Use explicit cost if available
  const basePrice = itemData.cost > 0 
    ? itemData.cost 
    : RARITY_BASE_PRICES[itemData.rarity] || 50;
  
  // Apply sell multiplier if selling to merchant
  if (transactionType === "sell") {
    return Math.floor(basePrice * SELL_PRICE_MULTIPLIER);
  }
  
  return basePrice;
}

/**
 * Apply Charisma (Persuasion) discount to purchase price
 * DC 15 = 10% discount
 * DC 20 = 15% discount
 * DC 25 = 20% discount
 */
export function applyPersuasionDiscount(
  basePrice: number,
  persuasionRoll: number
): { finalPrice: number; discountPercent: number } {
  let discountPercent = 0;
  
  if (persuasionRoll >= 25) {
    discountPercent = 20;
  } else if (persuasionRoll >= 20) {
    discountPercent = 15;
  } else if (persuasionRoll >= 15) {
    discountPercent = 10;
  }
  
  const discount = Math.floor(basePrice * (discountPercent / 100));
  const finalPrice = basePrice - discount;
  
  return { finalPrice, discountPercent };
}

// ============================================================================
// CORE TRADING FUNCTIONS
// ============================================================================

/**
 * Initiate a trade session with a merchant
 * Returns merchant's available inventory and validates merchant status
 */
export function initiateTrade(
  state: GameState,
  playerId: string,
  merchantId: string
): { valid: boolean; error?: string; inventory?: MerchantInventoryInfo } {
  const merchant = getEntity(state, merchantId);
  const player = getEntity(state, playerId);
  
  // Validate entities exist
  if (!merchant || !isNPCEntity(merchant)) {
    return { valid: false, error: "Merchant not found." };
  }
  
  if (!player || !isPlayerEntity(player)) {
    return { valid: false, error: "Player not found." };
  }
  
  const merchantData = merchant.data as NPCData;
  
  // Check if merchant is alive
  if (!merchantData.isAlive) {
    return { valid: false, error: "You cannot trade with the dead." };
  }
  
  // Check if merchant is hostile
  if (merchantData.relationship === "enemy") {
    return { valid: false, error: "This creature is hostile and won't trade with you." };
  }
  
  // Get merchant's inventory
  const inventory = getMerchantInventory(state, merchantId);
  
  if (!inventory || inventory.items.length === 0) {
    return { 
      valid: false, 
      error: merchantData.occupation 
        ? `The ${merchantData.occupation} has nothing to sell right now.`
        : "This person has nothing to trade."
    };
  }
  
  return { valid: true, inventory };
}

/**
 * Validate a transaction before execution
 */
export function validateTransaction(
  state: GameState,
  playerId: string,
  merchantId: string,
  itemId: string,
  quantity: number,
  transactionType: "buy" | "sell",
  negotiatedPrice?: number
): TradeValidation {
  const player = getEntity(state, playerId);
  const merchant = getEntity(state, merchantId);
  const item = getEntity(state, itemId);
  
  if (!player || !isPlayerEntity(player)) {
    return { valid: false, error: "Player not found." };
  }
  
  if (!merchant || !isNPCEntity(merchant)) {
    return { valid: false, error: "Merchant not found." };
  }
  
  if (!item || !isItemEntity(item)) {
    return { valid: false, error: "Item not found." };
  }
  
  const playerData = player.data as PlayerData;
  const merchantData = merchant.data as NPCData;
  
  // Calculate price
  const basePrice = calculateItemPrice(item, transactionType);
  const finalPrice = negotiatedPrice !== undefined ? negotiatedPrice : basePrice;
  
  if (transactionType === "buy") {
    // BUYING: Player buys from merchant
    
    // Check if merchant has the item
    const merchantInventory = getMerchantInventory(state, merchantId);
    if (!merchantInventory) {
      return { valid: false, error: "Merchant inventory not accessible." };
    }
    
    const hasItem = merchantInventory.items.some(i => i.id === itemId);
    if (!hasItem) {
      return { valid: false, error: "The merchant doesn't have that item." };
    }
    
    // Check if player has enough gold
    if (playerData.gold < finalPrice) {
      return { 
        valid: false, 
        error: `You don't have enough gold. You need ${finalPrice} gold but only have ${playerData.gold}.` 
      };
    }
    
    // Check player inventory capacity
    const playerInventory = getEntity(state, playerData.inventoryId);
    if (playerInventory && isInventoryEntity(playerInventory)) {
      const newWeight = playerInventory.data.currentWeight + (item.data.weight * quantity);
      if (newWeight > playerInventory.data.capacity) {
        return { 
          valid: false, 
          error: "You don't have enough inventory space for that item." 
        };
      }
    }
    
    return { valid: true, finalPrice };
    
  } else {
    // SELLING: Player sells to merchant
    
    // Check if player has the item
    const playerInventory = getEntity(state, playerData.inventoryId);
    if (!playerInventory || !isInventoryEntity(playerInventory)) {
      return { valid: false, error: "Player inventory not accessible." };
    }
    
    const hasItem = playerInventory.data.items.includes(itemId);
    if (!hasItem) {
      return { valid: false, error: "You don't have that item to sell." };
    }
    
    // Check if merchant has enough gold
    if (merchantData.gold < finalPrice) {
      return { 
        valid: false, 
        error: "The merchant doesn't have enough gold to buy that from you." 
      };
    }
    
    // Check merchant inventory capacity (if using stock inventory)
    const merchantInventory = getMerchantInventory(state, merchantId);
    if (merchantInventory) {
      const merchantInv = getEntity(state, merchantInventory.inventoryId);
      if (merchantInv && isInventoryEntity(merchantInv)) {
        const newWeight = merchantInv.data.currentWeight + (item.data.weight * quantity);
        if (newWeight > merchantInv.data.capacity) {
          return { 
            valid: false, 
            error: "The merchant doesn't have space for that item." 
          };
        }
      }
    }
    
    return { valid: true, finalPrice };
  }
}

/**
 * Execute a validated transaction
 * Transfers gold and items between player and merchant
 */
export function executeTransaction(
  state: GameState,
  playerId: string,
  merchantId: string,
  itemId: string,
  quantity: number,
  transactionType: "buy" | "sell",
  finalPrice: number
): TransactionResult {
  let newState = { ...state };
  
  const player = getEntity(newState, playerId);
  const merchant = getEntity(newState, merchantId);
  const item = getEntity(newState, itemId);
  
  if (!player || !isPlayerEntity(player)) {
    return { success: false, message: "Player not found." };
  }
  
  if (!merchant || !isNPCEntity(merchant)) {
    return { success: false, message: "Merchant not found." };
  }
  
  if (!item || !isItemEntity(item)) {
    return { success: false, message: "Item not found." };
  }
  
  const playerData = player.data as PlayerData;
  const merchantData = merchant.data as NPCData;
  
  if (transactionType === "buy") {
    // BUYING: Transfer gold from player to merchant, item from merchant to player
    
    // Update gold
    const updatedPlayer = updateEntity(newState, playerId, {
      data: { ...playerData, gold: playerData.gold - finalPrice }
    });
    newState = updatedPlayer;
    
    const updatedMerchant = updateEntity(newState, merchantId, {
      data: { ...merchantData, gold: merchantData.gold + finalPrice }
    });
    newState = updatedMerchant;
    
    // Transfer item from merchant inventory to player inventory
    const merchantInventory = getMerchantInventory(newState, merchantId);
    if (merchantInventory) {
      const merchantInv = getEntity(newState, merchantInventory.inventoryId);
      if (merchantInv && isInventoryEntity(merchantInv)) {
        // Remove from merchant
        const updatedMerchantInv = updateEntity(newState, merchantInventory.inventoryId, {
          data: {
            ...merchantInv.data,
            items: merchantInv.data.items.filter(id => id !== itemId),
            currentWeight: merchantInv.data.currentWeight - item.data.weight
          }
        });
        newState = updatedMerchantInv;
      }
    }
    
    // Add to player
    const playerInv = getEntity(newState, playerData.inventoryId);
    if (playerInv && isInventoryEntity(playerInv)) {
      const updatedPlayerInv = updateEntity(newState, playerData.inventoryId, {
        data: {
          ...playerInv.data,
          items: [...playerInv.data.items, itemId],
          currentWeight: playerInv.data.currentWeight + item.data.weight
        }
      });
      newState = updatedPlayerInv;
    }
    
    return {
      success: true,
      message: `You purchased ${item.name} for ${finalPrice} gold.`,
      newState
    };
    
  } else {
    // SELLING: Transfer gold from merchant to player, item from player to merchant
    
    // Update gold
    const updatedPlayer = updateEntity(newState, playerId, {
      data: { ...playerData, gold: playerData.gold + finalPrice }
    });
    newState = updatedPlayer;
    
    const updatedMerchant = updateEntity(newState, merchantId, {
      data: { ...merchantData, gold: merchantData.gold - finalPrice }
    });
    newState = updatedMerchant;
    
    // Transfer item from player inventory to merchant inventory
    const playerInv = getEntity(newState, playerData.inventoryId);
    if (playerInv && isInventoryEntity(playerInv)) {
      // Remove from player
      const updatedPlayerInv = updateEntity(newState, playerData.inventoryId, {
        data: {
          ...playerInv.data,
          items: playerInv.data.items.filter(id => id !== itemId),
          currentWeight: playerInv.data.currentWeight - item.data.weight
        }
      });
      newState = updatedPlayerInv;
    }
    
    // Add to merchant (prioritize stock inventory)
    const merchantInventory = getMerchantInventory(newState, merchantId);
    if (merchantInventory) {
      const merchantInv = getEntity(newState, merchantInventory.inventoryId);
      if (merchantInv && isInventoryEntity(merchantInv)) {
        const updatedMerchantInv = updateEntity(newState, merchantInventory.inventoryId, {
          data: {
            ...merchantInv.data,
            items: [...merchantInv.data.items, itemId],
            currentWeight: merchantInv.data.currentWeight + item.data.weight
          }
        });
        newState = updatedMerchantInv;
      }
    }
    
    return {
      success: true,
      message: `You sold ${item.name} for ${finalPrice} gold.`,
      newState
    };
  }
}

/**
 * Evaluates a player's offer and generates a counter-offer if appropriate.
 * Logic: 
 * - If offer >= item value: Accept immediately.
 * - If offer < 50% of value: Reject (NPC insulted).
 * - If offer between 50%-100%: Chance to counter based on Persuasion.
 */
export function evaluateCounterOffer(
    state: GameState,
    playerId: string,
    merchantId: string,
    itemId: string,
    playerOffer: number
): { decision: "ACCEPT" | "COUNTER" | "REJECT", counterPrice?: number, reason: string } {
    const item = getEntity(state, itemId);
    const merchant = getEntity(state, merchantId);
    if (!item || !isItemEntity(item) || !merchant || !isNPCEntity(merchant)) {
        return { decision: "REJECT", reason: "Invalid trade entities." };
    }

    const value = calculateItemPrice(item, "buy"); // NPC's base asking price
    const player = getEntity(state, playerId);
    const chaMod = player && isPlayerEntity(player) ? Math.floor(((player.data.stats as any).cha - 10) / 2) : 0;
    
    // NPC Greed factor (placeholder: default 1.2x markup for some NPCs)
    const markupValue = Math.floor(value * 1.1);

    if (playerOffer >= markupValue) {
        return { decision: "ACCEPT", reason: `The merchant accepts your generous offer of ${playerOffer}g.` };
    }

    if (playerOffer < value * 0.6) {
        return { decision: "REJECT", reason: `The merchant is insulted by such a low offer.` };
    }

    // Counter offer logic
    // NPC tries to meet in the middle, influenced by player Charisma
    const gap = markupValue - playerOffer;
    const concessionPercent = Math.min(0.5, (chaMod * 5) / 100); // Max 50% concession if high charisma
    const reduction = Math.floor(gap * concessionPercent);
    const counter = markupValue - reduction;

    if (counter <= playerOffer) {
        return { decision: "ACCEPT", reason: "Your persuasion wins them over. They accept your price." };
    }

    return { 
        decision: "COUNTER", 
        counterPrice: counter, 
        reason: `The merchant shakes their head. "I can't go that low. How about ${counter}g?"` 
    };
}
