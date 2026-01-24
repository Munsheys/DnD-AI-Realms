import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, runTransaction, Transaction } from "firebase/firestore";
import { GameState } from "@/lib/types/game";

const COLLECTION_NAME = "games";

export const gamesDeps = {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  runTransaction
};

export type GameTransaction = Transaction;

export async function runInTransaction<T>(
  action: (transaction: GameTransaction) => Promise<T>
): Promise<T> {
  return await gamesDeps.runTransaction(db, action);
}

export async function createGame(gameState: GameState): Promise<void> {
  const docRef = gamesDeps.doc(db, COLLECTION_NAME, gameState.campaignId);
  await gamesDeps.setDoc(docRef, gameState);
}

export async function getGame(campaignId: string): Promise<GameState | null> {
  const docRef = gamesDeps.doc(db, COLLECTION_NAME, campaignId);
  const snap = await gamesDeps.getDoc(docRef);

  if (snap.exists()) {
    return snap.data() as GameState;
  }
  return null;
}

export async function updateGame(
  campaignId: string,
  updates: Partial<GameState>
): Promise<void> {
  const docRef = gamesDeps.doc(db, COLLECTION_NAME, campaignId);
  await gamesDeps.updateDoc(docRef, updates);
}

export async function deleteGame(campaignId: string): Promise<void> {
  const docRef = gamesDeps.doc(db, COLLECTION_NAME, campaignId);
  await gamesDeps.deleteDoc(docRef);
}

export async function getAllGames(): Promise<GameState[]> {
  const gamesCollection = gamesDeps.collection(db, COLLECTION_NAME);
  const snapshot = await gamesDeps.getDocs(gamesCollection);
  
  const games: GameState[] = [];
  snapshot.forEach((doc) => {
    games.push(doc.data() as GameState);
  });
  
  return games;
}

