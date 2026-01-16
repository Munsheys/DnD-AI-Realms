import { fetchFullReferenceDB, saveReferenceEntity } from "@/lib/db/reference";
import { WeaponTemplate, ActionTemplate } from "@/lib/types/commonReference";

async function linkActions() {
  console.log("Linking Weapon Actions...");

  // 1. Fetch current weapons (using the full DB fetch to avoid index requirements in script)
  const fullDB = await fetchFullReferenceDB();
  const weapons = fullDB.weapons;
  console.log(`Found ${weapons.length} weapons in DB.`);

  const linkMap: Record<string, { name: string; linkedActionId: string }[]> = {
    "longsword": [
      { name: "Slashing Strike", linkedActionId: "standard_melee_strike" }
    ],
    "greataxe": [
      { name: "Heavy Swing", linkedActionId: "standard_melee_strike" },
      { name: "Cleave", linkedActionId: "cleave_strike" }
    ],
    "dagger": [
      { name: "Fast Stab", linkedActionId: "quick_thrust" },
      { name: "Standard Poke", linkedActionId: "standard_melee_strike" }
    ],
    "longbow": [
      { name: "Aimed Shot", linkedActionId: "standard_ranged_shot" },
      { name: "Arrow Volley", linkedActionId: "volley_shot" }
    ]
  };

  for (const weapon of weapons) {
    const updates = linkMap[weapon.id];
    if (updates) {
      console.log(`Updating weapon: ${weapon.id}`);
      
      // Map basic updates into ActionTemplate objects
      const actions: ActionTemplate[] = updates.map((u, idx) => ({
        id: `${weapon.id}_action_${idx}`,
        name: u.name,
        linkedActionId: u.linkedActionId,
        origin: "core",
        aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] },
        targeting: { scope: "single", targetType: "enemy" }, // Defaults, will be overridden by link logic in engine
        duration: { type: "instantaneous" },
        resourceCosts: [{ type: "action", amount: 1 }],
        description: `Weapon-specific technique: ${u.name}`
      }));

      const updatedWeapon: WeaponTemplate = {
        ...weapon,
        actions: actions
      };

      await saveReferenceEntity("weapon", updatedWeapon);
      // Also save to high-level ITEM type if preferred, but saveReferenceEntity uses type prefix
    }
  }

  console.log("Linking complete.");
}

linkActions().catch(console.error);
