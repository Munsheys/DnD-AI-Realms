
import { db } from "../lib/firebase";
import { doc, getDoc, updateDoc, setDoc } from "firebase/firestore";
import { EngineAIConfig } from "../lib/types/engineConfig";
import { DamageTypeTemplate } from "../lib/types/commonReference";

const CONFIG_DOC_PATH = "system_configs/engine_ai_protocol";
const COLLECTION_NAME = "reference_entities";

async function run() {
  console.log("Fetching current Engine AI Config...");
  const docRef = doc(db, CONFIG_DOC_PATH);
  const snap = await getDoc(docRef);

  if (!snap.exists()) {
    console.error("Config doc not found!");
    process.exit(1);
  }

  const currentConfig = snap.data() as EngineAIConfig;
  
  console.log("Updating Engine Config with DAMAGE_TYPE...");
  
  const updatedConfigs = {
      ...currentConfig.configs,
      DAMAGE_TYPE: {
          entityType: "DAMAGE_TYPE",
          fields: [
              { fieldName: "name", source: "ai", description: "Damage type name" },
              { fieldName: "isElemental", source: "engine", description: "Elemental vs Physical" },
              { fieldName: "resistanceMultiplier", source: "engine", description: "Standard resistance mod" },
              { fieldName: "description", source: "ai", description: "Flavor description" }
          ]
      }
  };

  // Update WEAPON and ACTION to link to DAMAGE_TYPE
  if (updatedConfigs.WEAPON) {
      updatedConfigs.WEAPON.fields = updatedConfigs.WEAPON.fields.map(f => {
          if (f.fieldName === "damageType") {
              return { ...f, isEntity: true, linkedEntityType: "DAMAGE_TYPE" };
          }
          return f;
      });
  }

  if (updatedConfigs.ACTION) {
      // Check if damageType already exists or add it
      const hasDamageType = updatedConfigs.ACTION.fields.some(f => f.fieldName === "damageType");
      if (!hasDamageType) {
          updatedConfigs.ACTION.fields.push({
              fieldName: "damageType",
              source: "engine",
              isEntity: true,
              linkedEntityType: "DAMAGE_TYPE",
              description: "Type of damage dealt"
          });
      } else {
          updatedConfigs.ACTION.fields = updatedConfigs.ACTION.fields.map(f => {
              if (f.fieldName === "damageType") {
                  return { ...f, isEntity: true, linkedEntityType: "DAMAGE_TYPE" };
              }
              return f;
          });
      }
  }

  const newConfig = {
    ...currentConfig,
    lastUpdated: Date.now(),
    configs: updatedConfigs
  };

  await updateDoc(docRef, newConfig as any);
  console.log("Engine Config updated.");

  console.log("Seeding Damage Types...");
  const damageTypes: DamageTypeTemplate[] = [
      {
          id: "fire",
          name: "Fire",
          origin: "core",
          isElemental: true,
          resistanceMultiplier: 1,
          description: "Searing heat that can ignite flammable objects.",
          aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] }
      },
      {
          id: "cold",
          name: "Cold",
          origin: "core",
          isElemental: true,
          resistanceMultiplier: 1,
          description: "Bone-chilling frost that can slow or freeze.",
          aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] }
      },
      {
          id: "slashing",
          name: "Slashing",
          origin: "core",
          isElemental: false,
          resistanceMultiplier: 1,
          description: "Physical damage from sharp edges.",
          aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] }
      },
      {
          id: "piercing",
          name: "Piercing",
          origin: "core",
          isElemental: false,
          resistanceMultiplier: 1,
          description: "Physical damage from sharp points.",
          aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] }
      },
      {
          id: "bludgeoning",
          name: "Bludgeoning",
          origin: "core",
          isElemental: false,
          resistanceMultiplier: 1,
          description: "Physical damage from heavy impacts.",
          aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] }
      },
      {
          id: "necrotic",
          name: "Necrotic",
          origin: "core",
          isElemental: true,
          resistanceMultiplier: 1,
          description: "Corruptive energy that withers living tissue.",
          aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] }
      }
  ];

  for (const dt of damageTypes) {
      const docId = `DAMAGE_TYPE_${dt.id}`;
      const dtRef = doc(db, COLLECTION_NAME, docId);
      await setDoc(dtRef, { ...dt, entityType: "DAMAGE_TYPE", lastModified: Date.now() });
      console.log(`Seeded Damage Type: ${dt.name}`);
  }

  console.log("Seeding complete.");
}

run().catch(console.error);
