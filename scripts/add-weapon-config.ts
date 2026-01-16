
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

  if (currentConfig.configs.WEAPON && currentConfig.configs.ARMOR) {
    console.log("WEAPON and ARMOR already exist.");
    // Optionally update itemType for ITEM to be narrower if desired, but we'll leave it as fallback.
    // However, if we want to ensure WEAPON has the actions field and we just locally added it,
    // we should override if it exists or create if not. 
    // Let's assume we want to overwrite/update to match our new definition.
  }

  console.log("Injecting WEAPON and ARMOR configs...");
  
  const newConfig = {
    ...currentConfig,
    lastUpdated: Date.now(),
    configs: {
        ...currentConfig.configs,
        // Redefine ITEM to be generic
        ITEM: {
            entityType: "ITEM",
            fields: [
                { fieldName: "rarity", source: "engine", description: "Mechanical rarity tier" },
                { fieldName: "itemType", source: "engine", description: "Gem/Key/Tool/etc" },
                { fieldName: "weight", source: "engine", description: "Weight in lbs" },
                { fieldName: "cost", source: "engine", description: "Value in gp" },
                { fieldName: "name", source: "ai", description: "Item name" },
                { fieldName: "description", source: "ai", description: "Flavor text" }
            ]
        },
        WEAPON: {
            entityType: "WEAPON",
            fields: [
                { fieldName: "rarity", source: "engine", description: "Mechanical rarity tier" },
                { fieldName: "weaponType", source: "engine", description: "Simple/Martial" },
                { fieldName: "damage", source: "engine", description: "Damage dice (e.g. 1d8)" },
                { fieldName: "damageType", source: "engine", description: "Slashing/Piercing/etc" },
                { fieldName: "properties", source: "engine", description: "Light/Finesse/Heavy" },
                { fieldName: "actions", source: "engine", aiAuthority: "SUGGEST_ENGINE", description: "Child Action Entities" },
                { fieldName: "name", source: "ai", description: "Weapon name" },
                { fieldName: "description", source: "ai", description: "Flavor/Lore" }
            ]
        },
        ARMOR: {
            entityType: "ARMOR",
            fields: [
                { fieldName: "rarity", source: "engine", description: "Mechanical rarity tier" },
                { fieldName: "armorType", source: "engine", description: "Light/Medium/Heavy/Shield" },
                { fieldName: "ac", source: "engine", description: "Armor Class value" },
                { fieldName: "stealthDisadvantage", source: "engine", description: "True/False" },
                { fieldName: "name", source: "ai", description: "Armor name" },
                { fieldName: "description", source: "ai", description: "Visual description" }
            ]
        }
    }
  };

  await updateDoc(docRef, newConfig as any);
  console.log("Update complete.");
}

run().catch(console.error);
