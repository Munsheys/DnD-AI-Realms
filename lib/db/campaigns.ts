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
  data: Omit<Campaign, "id" | "createdAt" | "status">
): Promise<string> {
  const campaignsRef = collection(db, "campaigns");
  const newCampaign: Omit<Campaign, "id"> = {
    ...data,
    status: "LOBBY",
    createdAt: Date.now(),
  };

  const docRef = await addDoc(campaignsRef, newCampaign);
  return docRef.id;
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
