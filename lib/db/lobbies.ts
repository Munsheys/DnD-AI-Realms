import { db } from "@/lib/firebase";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
} from "firebase/firestore";
import { LobbyState } from "@/lib/types/lobby";
import { removeUndefined, sanitizeFetched } from "@/lib/utils";

const COLLECTION_NAME = "lobbies";

export async function createLobby(state: LobbyState): Promise<void> {
  // Use campaignId as the document ID for easy lookup
  const docRef = doc(db, COLLECTION_NAME, state.campaignId);
  await setDoc(docRef, removeUndefined(state));
}

export async function getLobby(campaignId: string): Promise<LobbyState | null> {
  const docRef = doc(db, COLLECTION_NAME, campaignId);
  const snap = await getDoc(docRef);

  if (snap.exists()) {
    return sanitizeFetched(snap.data()) as LobbyState;
  }
  return null;
}

export async function updateLobby(
  campaignId: string,
  updates: Partial<LobbyState>
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, campaignId);
  await updateDoc(docRef, removeUndefined(updates));
}

export async function deleteLobby(campaignId: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, campaignId);
  await deleteDoc(docRef);
}
