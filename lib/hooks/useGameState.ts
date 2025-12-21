"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import { GameState } from "@/lib/types/game";

const COLLECTION_NAME = "games";

export function useGameState(campaignId: string | undefined) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!campaignId) {
      setLoading(false);
      return;
    }

    const docRef = doc(db, COLLECTION_NAME, campaignId);
    const unsubscribe = onSnapshot(docRef, (doc) => {
      if (doc.exists()) {
        setGameState(doc.data() as GameState);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [campaignId]);

  return { gameState, loading };
}
