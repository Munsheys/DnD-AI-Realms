/**
 * Trade Action Resolution
 * Handles buy/sell transactions between players and merchants
 */

import { GameState } from '@/lib/types/game';
import { WorldEntity, isPlayerEntity, isInventoryEntity } from '@/lib/types/entity';
import { getEntity } from './entityHelpers';
import {
  initiateTrade,
  validateTransaction,
  executeTransaction,
  calculateItemPrice,
  applyPersuasionDiscount,
  getMerchantInventory
} from './tradingSystem';
import { ActionResult } from './actionResolver';

/**
 * Resolve a trade action (buy/sell with merchant)
 */
export function resolveTradeAction(
  state: GameState,
  playerId: string,
  merchantId: string,
  actionMessage: string,
  tradeType: 'buy' | 'sell',
  itemName?: string,
  persuasionRoll?: number
): { state: GameState; result: ActionResult } {
  // 1. Initiate trade session
  const tradeInit = initiateTrade(state, playerId, merchantId);
  
  if (!tradeInit.valid) {
    return {
      state,
      result: {
        success: false,
        message: tradeInit.error || 'Cannot initiate trade.'
      }
    };
  }
  
  // 2. Find the item
  let targetItem: WorldEntity | null = null;
  
  if (tradeType === 'buy') {
    // Find item in merchant's inventory
    const merchantInv = getMerchantInventory(state, merchantId);
    if (merchantInv && itemName) {
      targetItem = merchantInv.items.find((item: WorldEntity) => 
        item.name.toLowerCase().includes(itemName.toLowerCase())
      ) || null;
    }
    
    if (!targetItem) {
      return {
        state,
        result: {
          success: false,
          message: itemName 
            ? `The merchant doesn't have any ${itemName}.`
            : 'Please specify what you want to buy.'
        }
      };
    }
  } else {
    // Find item in player's inventory
    const player = getEntity(state, playerId);
    if (player && isPlayerEntity(player)) {
      const playerInv = getEntity(state, player.data.inventoryId);
      if (playerInv && isInventoryEntity(playerInv)) {
        if (itemName) {
          targetItem = playerInv.data.items
            .map((id: string) => getEntity(state, id))
            .filter((item): item is WorldEntity => item !== undefined && item !== null)
            .find((item: WorldEntity) => 
              item.name.toLowerCase().includes(itemName.toLowerCase())
            ) || null;
        }
      }
    }
    
    if (!targetItem) {
      return {
        state,
        result: {
          success: false,
          message: itemName
            ? `You don't have any ${itemName} to sell.`
            : 'Please specify what you want to sell.'
        }
      };
    }
  }
  
  // 3. Calculate price
  const basePrice = calculateItemPrice(targetItem, tradeType);
  let finalPrice = basePrice;
  let discountApplied = false;
  let discountPercent = 0;
  
  // Apply persuasion discount for buying only
  if (tradeType === 'buy' && persuasionRoll !== undefined) {
    const discountResult = applyPersuasionDiscount(basePrice, persuasionRoll);
    finalPrice = discountResult.finalPrice;
    discountPercent = discountResult.discountPercent;
    discountApplied = discountPercent > 0;
  }
  
  // 4. Validate transaction
  const validation = validateTransaction(
    state,
    playerId,
    merchantId,
    targetItem.id,
    1, // quantity
    tradeType,
    finalPrice
  );
  
  if (!validation.valid) {
    return {
      state,
      result: {
        success: false,
        message: validation.error || 'Transaction failed validation.'
      }
    };
  }
  
  // 5. Execute transaction
  const transaction = executeTransaction(
    state,
    playerId,
    merchantId,
    targetItem.id,
    1, // quantity
    tradeType,
    finalPrice
  );
  
  if (!transaction.success || !transaction.newState) {
    return {
      state,
      result: {
        success: false,
        message: transaction.message
      }
    };
  }
  
  // 6. Build success message
  let message = transaction.message;
  if (discountApplied) {
    message += ` (${discountPercent}% discount applied from your persuasive negotiation!)`;
  }
  
  return {
    state: transaction.newState,
    result: {
      success: true,
      message
    }
  };
}
