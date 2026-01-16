
import { db } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { EngineAIConfig } from "@/lib/types/engineConfig";

const CONFIG_DOC_PATH = "system_configs/engine_ai_protocol";

async function run() {
  console.log("Fetching current Engine AI Config...");
  const docRef = doc(db, CONFIG_DOC_PATH);
  const snap = await getDoc(docRef);

  if (!snap.exists()) {
    console.error("Config doc not found!");
    process.exit(1);
  }

  const currentConfig = snap.data() as EngineAIConfig;
  
  if (!currentConfig.configs.WEAPON) {
    console.error("WEAPON config not found!");
    return;
  }

  console.log("Updating WEAPON actions field with isEntity flag...");
  
  const newFields = currentConfig.configs.WEAPON.fields.map(f => {
      if (f.fieldName === "actions") {
          return { ...f, isEntity: true };
      }
      return f;
  });

  const newConfig = {
    ...currentConfig,
    lastUpdated: Date.now(),
    configs: {
        ...currentConfig.configs,
        WEAPON: {
            ...currentConfig.configs.WEAPON,
            fields: newFields
        }
    }
  };

  await updateDoc(docRef, newConfig as any);
  console.log("Update complete.");
}

run().catch(console.error);
