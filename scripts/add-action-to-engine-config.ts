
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
  console.log("Current keys:", Object.keys(currentConfig.configs));

  if (currentConfig.configs.ACTION) {
    console.log("ACTION already exists.");
    return;
  }

  console.log("Injecting ACTION config...");
  const newConfig = {
    ...currentConfig,
    lastUpdated: Date.now(),
    configs: {
        ...currentConfig.configs,
        ACTION: {
            entityType: "ACTION",
            fields: [
                { fieldName: "name", source: "ai", aiAuthority: "FULL_AUTHORITY", description: "Action name" },
                { fieldName: "description", source: "ai", aiAuthority: "FULL_AUTHORITY", description: "Thematic description" },
                { fieldName: "level", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Power Tier / Spell Level" },
                { fieldName: "targeting", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Range and Scope" },
                { fieldName: "duration", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Time spans" },
                { fieldName: "damageInstances", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Damage formulas" },
                { fieldName: "resourceCosts", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Action/Bonus Action cost" }
            ]
        }
    }
  };

  // The type of AIAuthority is "SUGGEST_ENGINE" | "FULL_AUTHORITY" | "SUGGEST_PLAYER".
  // Cast needed because we constructed object literally? No, should be fine if matches interface.
  // Actually, let's just cast to any for safety in script to avoid TS strictness blocking deployment if minor mismatch.
  await updateDoc(docRef, newConfig as any);
  console.log("Update complete.");
}

run().catch(console.error);
