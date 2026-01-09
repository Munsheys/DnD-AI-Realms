import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  doc,
  getDoc,
  query,
  where,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import { Campaign } from "@/lib/types/game";

export async function createCampaign(
  data: Omit<Campaign, "id" | "createdAt" | "status">,
  customId?: string
): Promise<string> {
  const campaignsRef = collection(db, "campaigns");

  const newCampaign: Omit<Campaign, "id"> = {
    ...data,
    status: "LOBBY",
    createdAt: Date.now(),
  };

  if (customId) {
    const docRef = doc(db, "campaigns", customId);
    // Use setDoc to force the ID
    const { setDoc } = await import("firebase/firestore");
    // Typescript might complain about dynamic import inside/types, better to import at top or assume setDoc is imported.
    // Actually setDoc is not imported in original snippet, I need to add it to imports.
    await setDoc(docRef, newCampaign);
    return customId;
  } else {
    const docRef = await addDoc(campaignsRef, newCampaign);
    return docRef.id;
  }
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  const docRef = doc(db, "campaigns", id);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() } as Campaign;
  } else {
    return null;
  }
}

export async function getUserCampaigns(userId: string): Promise<Campaign[]> {
  const campaignsRef = collection(db, "campaigns");
  const q = query(campaignsRef, where("hostId", "==", userId));
  const querySnapshot = await getDocs(q);

  const campaigns: Campaign[] = [];
  querySnapshot.forEach((doc) => {
    campaigns.push({ id: doc.id, ...doc.data() } as Campaign);
  });

  return campaigns;
}

export async function updateCampaignStatus(
  id: string,
  status: Campaign["status"]
): Promise<void> {
  const docRef = doc(db, "campaigns", id);
  await updateDoc(docRef, { status });
}
