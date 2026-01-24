/**
 * Trading System Integration Hook
 * Manages merchant trade modal state and handles buy/sell actions
 */

import { useState, useCallback } from "react";
import { WorldEntity, NPCData, isNPCEntity } from "@/lib/types/entity";
import { GameState } from "@/lib/types/game";

export interface TradeState {
  isOpen: boolean;
  merchant: (WorldEntity & { data: NPCData }) | null;
  merchantInventory: WorldEntity[];
}

export function useMerchantTrade(gameState: GameState | null, sendMessage: (message: string) => void) {
  const [tradeState, setTradeState] = useState<TradeState>({
    isOpen: false,
    merchant: null,
    merchantInventory: []
  });

  // Open trade modal with a specific merchant
  const openTrade = useCallback((merchantId: string) => {
    if (!gameState) return;

    const merchant = gameState.entities[merchantId];
    if (!merchant || !isNPCEntity(merchant)) {
      console.error("Invalid merchant ID");
      return;
    }

    const merchantData = merchant.data as NPCData;
    
    // Get merchant's stock inventory
    const stockInventoryId = merchantData.stockInventoryId || merchantData.inventoryId;
    const stockInventory = gameState.entities[stockInventoryId];
    
    if (!stockInventory || stockInventory.type !== "inventory") {
      console.error("Merchant has no inventory");
      return;
    }

    // Get all items in merchant's stock
    const inventoryData = stockInventory.data as any;
    const merchantItems = (inventoryData.items || [])
      .map((itemId: string) => gameState.entities[itemId])
      .filter((item: WorldEntity | undefined): item is WorldEntity => !!item);

    setTradeState({
      isOpen: true,
      merchant: merchant as WorldEntity & { data: NPCData },
      merchantInventory: merchantItems
    });
  }, [gameState]);

  // Close trade modal
  const closeTrade = useCallback(() => {
    setTradeState({
      isOpen: false,
      merchant: null,
      merchantInventory: []
    });
  }, []);

  // Handle buy action
  const handleBuy = useCallback((itemId: string, itemName: string) => {
    sendMessage(`I want to buy ${itemName}`);
    closeTrade();
  }, [sendMessage, closeTrade]);

  // Handle sell action
  const handleSell = useCallback((itemId: string, itemName: string) => {
    sendMessage(`I want to sell ${itemName}`);
    closeTrade();
  }, [sendMessage, closeTrade]);

  // Auto-open trade modal when TRADE_COMPLETED directive is received
  const handleTradeDirective = useCallback((directive: any, merchantId?: string) => {
    if (directive?.type === "TRADE_COMPLETED" && merchantId) {
      // Trade completed via chat, optionally re-open modal
      // For now, just close it if open
      closeTrade();
    }
  }, [closeTrade]);

  return {
    tradeState,
    openTrade,
    closeTrade,
    handleBuy,
    handleSell,
    handleTradeDirective
  };
}
