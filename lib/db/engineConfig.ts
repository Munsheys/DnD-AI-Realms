import { db } from "@/lib/firebase";
import { 
  doc, 
  getDoc, 
  setDoc,
  onSnapshot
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
