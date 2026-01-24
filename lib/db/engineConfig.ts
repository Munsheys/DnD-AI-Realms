import { db } from "@/lib/firebase";
import { 
  doc, 
  getDoc, 
  setDoc,
  onSnapshot,
  collection,
  getDocs,
  deleteDoc
} from "firebase/firestore";
import { EngineAIConfig } from "@/lib/types/engineConfig";

const COLLECTION_NAME = "system_configs";
const DOC_ID = "engine_ai_protocol";

/**
 * Fetches the engine configuration from Firestore.
 */
export async function getEngineConfig(): Promise<EngineAIConfig | null> {
  const docRef = doc(db, COLLECTION_NAME, DOC_ID);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return docSnap.data() as EngineAIConfig;
  }

  return null;
}

/**
 * Saves the engine configuration to Firestore.
 */
export async function saveEngineConfig(config: EngineAIConfig): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, DOC_ID);
  await setDoc(docRef, {
    ...config,
    lastUpdated: Date.now()
  });
}

/**
 * Subscribes to real-time updates of the engine configuration.
 */
export function subscribeToEngineConfig(callback: (config: EngineAIConfig) => void) {
  const docRef = doc(db, COLLECTION_NAME, DOC_ID);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback(docSnap.data() as EngineAIConfig);
    }
  });
}

/**
 * --- PROFILE MANAGEMENT ---
 */
const PROFILES_COLLECTION = "profiles";

export interface ConfigProfile {
  id: string; // The profile name
  lastUpdated: number;
  config: EngineAIConfig;
}

export async function getProfiles(): Promise<{ id: string, lastUpdated: number }[]> {
  // We need to list documents in the subcollection.
  // Note: Client SDKs can list collections if we just query it.
  const profilesRef = collection(db, COLLECTION_NAME, DOC_ID, PROFILES_COLLECTION);
  const snapshot = await getDocs(profilesRef);
  return snapshot.docs.map(d => ({
    id: d.id,
    lastUpdated: d.data().lastUpdated
  }));
}

export async function getProfile(profileName: string): Promise<EngineAIConfig | null> {
  const docRef = doc(db, COLLECTION_NAME, DOC_ID, PROFILES_COLLECTION, profileName);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    // The profile wrapper stores metadata, but we probably just want the config?
    // Let's assume we store the config AS the data, or wrap it.
    // For simplicity, let's say the document data IS the config (plus extra args).
    return docSnap.data() as EngineAIConfig;
  }
  return null;
}

export async function saveProfile(profileName: string, config: EngineAIConfig): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, DOC_ID, PROFILES_COLLECTION, profileName);
  await setDoc(docRef, {
    ...config,
    lastUpdated: Date.now()
  });
}

export async function deleteProfile(profileName: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, DOC_ID, PROFILES_COLLECTION, profileName);
  await deleteDoc(docRef);
}
