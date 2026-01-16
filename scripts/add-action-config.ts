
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
  
  console.log("Adding ACTION entity and linking it to WEAPON.actions...");
  
  const updatedConfigs = {
      ...currentConfig.configs,
      ACTION: {
          entityType: "ACTION",
          fields: [
              { fieldName: "damage", source: "engine", description: "Damage formula (e.g. 1d6+2)" },
              { fieldName: "range", source: "engine", description: "Range in feet" },
              { fieldName: "cooldown", source: "engine", description: "Turns before reuse" },
              { fieldName: "name", source: "ai", description: "Action name" },
              { fieldName: "description", source: "ai", description: "Flavor description" }
          ]
      }
  };

  // Update WEAPON.actions to link to ACTION
  if (updatedConfigs.WEAPON) {
      updatedConfigs.WEAPON.fields = updatedConfigs.WEAPON.fields.map(f => {
          if (f.fieldName === "actions") {
              return { ...f, isEntity: true, linkedEntityType: "ACTION" };
          }
          return f;
      });
  }

  const newConfig = {
    ...currentConfig,
    lastUpdated: Date.now(),
    configs: updatedConfigs
  };

  await updateDoc(docRef, newConfig as any);
  console.log("Update complete. ACTION entity added and WEAPON linked.");
}

run().catch(console.error);
