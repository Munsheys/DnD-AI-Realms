import { db } from "../lib/firebase";
import { doc, getDoc } from "firebase/firestore";

async function checkCampaign(id: string) {
    const docRef = doc(db, "games", id);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
        console.log(`Campaign ${id} EXISTS:`, snap.data().phase, snap.data().phaseType);
    } else {
        console.log(`Campaign ${id} DOES NOT EXIST.`);
    }
    process.exit(0);
}

const cid = process.argv[2] || "camp-8x2xo5";
checkCampaign(cid).catch(e => {
    console.error(e);
    process.exit(1);
});
