
import { saveReferenceEntity } from "@/lib/db/reference";
import { ActionTemplate, WeaponTemplate } from "@/lib/types/commonReference";

async function seed() {
  console.log("Starting Weapon Action Seeding...");

  const actions: ActionTemplate[] = [
    {
      id: "standard_melee_strike",
      name: "Standard Melee Strike",
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] },
      targeting: { scope: "single", targetType: "enemy" },
      duration: { type: "instantaneous" },
      damageInstances: [{ formula: "1d8", type: "slashing", context: "primary" }],
      resourceCosts: [{ type: "action", amount: 1 }],
      description: "A standard physical attack with a melee weapon."
    },
    {
      id: "standard_ranged_shot",
      name: "Standard Ranged Shot",
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] },
      targeting: { scope: "single", targetType: "enemy" },
      duration: { type: "instantaneous" },
      damageInstances: [{ formula: "1d8", type: "piercing", context: "primary" }],
      resourceCosts: [{ type: "action", amount: 1 }],
      description: "A standard physical attack with a ranged weapon."
    },
    {
      id: "cleave_strike",
      name: "Cleave",
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] },
      targeting: { scope: "multiple", targetType: "enemy", count: 2 },
      duration: { type: "instantaneous" },
      damageInstances: [{ formula: "1d12", type: "slashing", context: "cleave" }],
      resourceCosts: [{ type: "action", amount: 1 }],
      description: "Swing with Great Force to hit multiple adjacent enemies."
    },
    {
      id: "quick_thrust",
      name: "Quick Thrust",
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] },
      targeting: { scope: "single", targetType: "enemy" },
      duration: { type: "instantaneous" },
      damageInstances: [{ formula: "1d4", type: "piercing", context: "finesse" }],
      resourceCosts: [{ type: "bonus action", amount: 1 }],
      description: "A lightning-fast follow-up strike."
    },
    {
      id: "volley_shot",
      name: "Volley",
      origin: "core",
      aiVisibility: { allowed: true, services: ["entityPopulator", "ruleInterpreter"] },
      targeting: { scope: "multiple", targetType: "enemy", count: 3 },
      duration: { type: "instantaneous" },
      damageInstances: [{ formula: "1d8", type: "piercing", context: "volley" }],
      resourceCosts: [{ type: "action", amount: 1 }],
      description: "Fire a hail of arrows at multiple targets."
    }
  ];

  for (const action of actions) {
    console.log(`Saving Action: ${action.id}`);
    await saveReferenceEntity("ACTION", action);
  }

  // Update Weapons
  const weaponUpdates: Partial<Record<string, { actions: Partial<ActionTemplate>[] }>> = {
    "longsword": {
      actions: [{ name: "Slashing Strike", linkedActionId: "standard_melee_strike" }]
    },
    "greataxe": {
      actions: [
        { name: "Heavy Swing", linkedActionId: "standard_melee_strike" },
        { name: "Cleave", linkedActionId: "cleave_strike" }
      ]
    },
    "dagger": {
      actions: [
        { name: "Fast Stab", linkedActionId: "quick_thrust" },
        { name: "Standard Poke", linkedActionId: "standard_melee_strike" }
      ]
    },
    "longbow": {
      actions: [
        { name: "Aimed Shot", linkedActionId: "standard_ranged_shot" },
        { name: "Arrow Volley", linkedActionId: "volley_shot" }
      ]
    }
  };

  // Note: For now we'll just log or assume we're updating existing ones if they exist.
  // In a real script we'd fetch first, but saveReferenceEntity overwrites if ID matches.
  // BUT we need the FULL weapon object to save it. 
  // Let's just create the ACTIONs first.
  
  console.log("Seeding complete.");
}

seed().catch(console.error);
