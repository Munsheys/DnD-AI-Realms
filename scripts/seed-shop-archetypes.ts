import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { saveReferenceEntity } from "../lib/db/reference";
import { NPCArchetype } from "../lib/types/commonReference";

function sanitize(obj: any): any {
  return JSON.parse(JSON.stringify(obj));
}

async function seedShopArchetypes() {
  console.log("=== Seeding Shop Archetypes to Reference DB ===");
  console.log("Project ID:", process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);

  const shopArchetypes: NPCArchetype[] = [
    {
      id: "archetype-blacksmith",
      name: "Master Blacksmith",
      occupation: "Blacksmith",
      shopType: "blacksmith",
      personalityTraits: ["Hardworking", "No-nonsense"],
      ideals: ["Quality", "Strength"],
      bonds: ["Their forge", "The village"],
      flaws: ["Stubborn"],
      commonDialogue: ["Quality steel, that's what I offer.", "Need something mended?", "Careful with that blade."],
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "sceneGenerator"] }
    },
    {
      id: "archetype-alchemist",
      name: "Eccentric Alchemist",
      occupation: "Alchemist",
      shopType: "alchemist",
      personalityTraits: ["Scatterbrained", "Obsessive"],
      ideals: ["Discovery", "Knowledge"],
      bonds: ["Their laboratory"],
      flaws: ["Forgetful"],
      commonDialogue: ["Don't touch that! It's volatile.", "A drop of this, a pinch of that...", "Looking for a concoction?"],
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "sceneGenerator"] }
    },
    {
      id: "archetype-doctor",
      name: "Town Healer",
      occupation: "Doctor",
      shopType: "doctor",
      personalityTraits: ["Compassionate", "Steady"],
      ideals: ["Preservation of life"],
      bonds: ["Their patients"],
      flaws: ["Workaholic"],
      commonDialogue: ["Where does it hurt?", "I've seen worse.", "Take this and rest."],
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "sceneGenerator"] }
    },
    {
      id: "archetype-general-merchant",
      name: "Traveling Merchant",
      occupation: "Merchant",
      shopType: "general",
      personalityTraits: ["Affable", "Shrewd"],
      ideals: ["Profit", "Adventure"],
      bonds: ["Their pack mule", "The open road"],
      flaws: ["Greedy"],
      commonDialogue: ["A fine day for a bargain!", "Straight from the capital, this is!", "Anything catch your eye?"],
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "sceneGenerator"] }
    }
  ];

  for (const archetype of shopArchetypes) {
    try {
      await saveReferenceEntity("NPC", sanitize(archetype));
      console.log(`✅ Seeded: ${archetype.name} (${archetype.shopType})`);
    } catch (err) {
      console.error(`❌ Failed to seed ${archetype.id}:`, err);
    }
  }

  console.log("--- Seeding Complete ---");
  process.exit(0);
}

seedShopArchetypes().catch(console.error);
