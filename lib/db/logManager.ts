import { db } from "@/lib/firebase";
import { collection, addDoc, query, where, getDocs, orderBy, limit } from "firebase/firestore";

export interface SignalFailureLog {
  campaignId: string;
  timestamp: number;
  schemaVersion: number;
  errorType: "VALIDATION_FAILED" | "RETRY_EXHAUSTED";
  reason: string;
  signal: any;
  expectedSchema: any;
  diff?: any;
}

const COLLECTION_NAME = "signal_logs";

/**
 * Logs a signal validation failure to Firestore
 */
export async function logSignalFailure(log: Omit<SignalFailureLog, "timestamp">): Promise<void> {
  try {
    const logsRef = collection(db, COLLECTION_NAME);
    await addDoc(logsRef, {
      ...log,
      timestamp: Date.now()
    });
    console.log(`[SignalLog] Failure logged for campaign ${log.campaignId}`);
  } catch (error) {
    console.error("[SignalLog] Failed to log signal failure:", error);
  }
}

/**
 * Retrieves recent failures for a campaign
 */
export async function getSignalFailures(campaignId: string, maxCount: number = 10): Promise<SignalFailureLog[]> {
  const logsRef = collection(db, COLLECTION_NAME);
  const q = query(
    logsRef, 
    where("campaignId", "==", campaignId),
    orderBy("timestamp", "desc"),
    limit(maxCount)
  );
  
  const snap = await getDocs(q);
  const results: SignalFailureLog[] = [];
  snap.forEach(doc => results.push(doc.data() as SignalFailureLog));
  return results;
}
