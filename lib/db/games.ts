import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { GameState } from "@/lib/types/game";

const COLLECTION_NAME = "games";

export async function createGame(state: GameState): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, state.campaignId);
  await setDoc(docRef, state);
}

export async function getGame(campaignId: string): Promise<GameState | null> {
  const docRef = doc(db, COLLECTION_NAME, campaignId);
  const snap = await getDoc(docRef);

  if (snap.exists()) {
    return snap.data() as GameState;
  }
  return null;
}

export async function updateGame(
  campaignId: string,
  updates: Partial<GameState>
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, campaignId);
  await updateDoc(docRef, updates);
}

export async function deleteGame(campaignId: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, campaignId);
  await deleteDoc(docRef);
}


