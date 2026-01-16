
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
  
  if (!currentConfig.configs.ITEM) {
    console.error("ITEM config not found!");
    return;
  }

  // Check if actions field already exists
  const hasActions = currentConfig.configs.ITEM.fields.some(f => f.fieldName === "actions");
  if (hasActions) {
    console.log("ITEM config already has actions field.");
    return;
  }

  console.log("Injecting actions field into ITEM config...");
  
  // Clone fields array to avoid mutation issues
  const newFields = [...currentConfig.configs.ITEM.fields];
  // Insert 'actions' before 'name' to match the conceptual order (Mechanics -> Flavor)
  const insertIndex = newFields.findIndex(f => f.fieldName === "name");
  
  const actionsField = { 
      fieldName: "actions", 
      source: "engine", 
      aiAuthority: "SUGGEST_ENGINE", 
      description: "Child Action Entities" 
  };

  if (insertIndex >= 0) {
      newFields.splice(insertIndex, 0, actionsField as any);
  } else {
      newFields.push(actionsField as any);
  }

  const newConfig = {
    ...currentConfig,
    lastUpdated: Date.now(),
    configs: {
        ...currentConfig.configs,
        ITEM: {
            ...currentConfig.configs.ITEM,
            fields: newFields
        }
    }
  };

  await updateDoc(docRef, newConfig as any);
  console.log("Update complete.");
}

run().catch(console.error);
