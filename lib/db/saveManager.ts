import { db } from "@/lib/firebase";
import { doc, setDoc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { GameState } from "@/lib/types/game";

export type SaveSlotId = "autosave_scene" | "autosave_turn" | "manual_1" | "manual_2" | "manual_3";

export interface SaveSlot {
  id: SaveSlotId;
  campaignId: string;
  name: string;
  timestamp: number;
  gameState: GameState;
  previewText: string;
}

const COLLECTION_NAME = "saves";

export const saveManagerDeps = {
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  getDocs
};

/**
 * Creates or updates a save slot
 */
export async function saveGame(
  campaignId: string,
  slotId: SaveSlotId,
  state: GameState,
  previewText: string = "No preview available"
): Promise<void> {
  const docId = `${campaignId}_${slotId}`;
  const saveRef = saveManagerDeps.doc(db, COLLECTION_NAME, docId);
  
  const save: SaveSlot = {
    id: slotId,
    campaignId,
    name: slotId.startsWith("manual") ? `Manual Save (${new Date().toLocaleString()})` : "Autosave",
    timestamp: Date.now(),
    gameState: state,
    previewText
  };

  await saveManagerDeps.setDoc(saveRef, save);
}

/**
 * Loads a game state from a specific slot
 */
export async function loadGame(
  campaignId: string,
  slotId: SaveSlotId
): Promise<GameState | null> {
  const docId = `${campaignId}_${slotId}`;
  const saveRef = saveManagerDeps.doc(db, COLLECTION_NAME, docId);
  const snap = await saveManagerDeps.getDoc(saveRef);

  if (snap.exists()) {
    const save = snap.data() as SaveSlot;
    return save.gameState;
  }
  return null;
}

/**
 * Lists all available saves for a campaign
 */
export async function listSaves(campaignId: string): Promise<SaveSlot[]> {
  const savesRef = saveManagerDeps.collection(db, COLLECTION_NAME);
  const q = saveManagerDeps.query(savesRef, where("campaignId", "==", campaignId));
  const snap = await saveManagerDeps.getDocs(q);
  
  const saves: SaveSlot[] = [];
  snap.forEach(doc => {
    saves.push(doc.data() as SaveSlot);
  });

  return saves.sort((a, b) => b.timestamp - a.timestamp);
}
