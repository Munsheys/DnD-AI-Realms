export const maxDuration = 30;

export async function POST(req: Request) {
  const {
    isCombat,
    characterClass,
    characterRace,
    inventory,
    sceneContext,
    recentHistory,
  } = await req.json();

  // Mock Logic - Replace with LLM later
  let choices: string[] = [];

  if (isCombat) {
    // Base combat actions
    choices = [
      "Attack with Dagger (Roll)",
      "Start a Small Talk (No Roll)",
      "Dash (No Roll)",
      "Dodge (No Roll)",
      "Observe Battlefield (No Roll)",
    ];

    // Add class-specific combat actions
    if (characterClass === "Rogue") {
      choices.push("Sneak Attack (Roll)");
    } else if (characterClass === "Wizard" || characterClass === "Mage") {
      choices.push("Cast Fire Bolt (Roll)");
      choices.push("Cast Shield (No Roll)");
    } else if (characterClass === "Fighter" || characterClass === "Warrior") {
      choices.push("Power Attack (Roll)");
      choices.push("Second Wind (No Roll)");
    } else if (characterClass === "Cleric") {
      choices.push("Sacred Flame (Roll)");
      choices.push("Healing Word (No Roll)");
    }

    // Add inventory-based combat actions
    if (inventory?.some((item: any) => item.name === "Potion of Healing")) {
      choices.push("Drink Healing Potion (No Roll)");
    }
    if (inventory?.some((item: any) => item.name === "Thieves Tools")) {
      choices.push("Disarm Trap (Roll)");
    }
  } else {
    // Base exploration actions
    choices = [
      "Investigate the area (Roll)",
      "Talk to nearby NPC (No Roll)",
      "Search for clues (Roll)",
      "Observe surroundings (No Roll)",
      "Rest and recover (No Roll)",
    ];

    // Add class-specific exploration actions
    if (characterClass === "Rogue") {
      choices.push("Search for traps (Roll)");
      choices.push("Pick pocket (Roll)");
    } else if (characterClass === "Wizard" || characterClass === "Mage") {
      choices.push("Detect Magic (No Roll)");
      choices.push("Identify object (Roll)");
    } else if (characterClass === "Cleric") {
      choices.push("Sense evil (No Roll)");
      choices.push("Pray for guidance (No Roll)");
    }

    // Add race-specific actions
    if (characterRace === "Elf") {
      choices.push("Use keen senses (Roll)");
    } else if (characterRace === "Dwarf") {
      choices.push("Examine stonework (Roll)");
    }

    // Add scene-specific actions based on context
    if (sceneContext?.toLowerCase().includes("door")) {
      choices.push("Try to open the door (Roll)");
      if (inventory?.some((item: any) => item.name === "Thieves Tools")) {
        choices.push("Pick the lock (Roll)");
      }
    }
    if (sceneContext?.toLowerCase().includes("chest")) {
      choices.push("Open the chest (Roll)");
    }
    if (
      sceneContext?.toLowerCase().includes("npc") ||
      sceneContext?.toLowerCase().includes("person")
    ) {
      choices.push("Persuade them (Roll)");
      choices.push("Intimidate them (Roll)");
    }

    // Add inventory-based exploration actions
    if (inventory?.some((item: any) => item.name === "Rope")) {
      choices.push("Use rope (No Roll)");
    }
    if (inventory?.some((item: any) => item.name === "Torch")) {
      choices.push("Light torch (No Roll)");
    }
  }

  return Response.json({
    success: true,
    choices,
  });
}
