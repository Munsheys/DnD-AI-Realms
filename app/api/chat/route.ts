export const maxDuration = 30;

import { GameState } from "@/lib/types/game";

import { EntitySignals } from "@/lib/types/entity";
import * as GameDB from "@/lib/db/games";
import { processPlayerAction } from "@/lib/game/sceneManager";
import { createDefaultEnemy } from "@/lib/game/enemyGeneration";
import { startCombat } from "@/lib/game/combatLogic";
import { saveGame } from "@/lib/db/saveManager";

// Response types for structured AI signals
export interface AIChatSignals extends EntitySignals {
  requestCombatCheck?: boolean; // AI requests engine to check combat probability
  enemies?: Array<{
    name: string;
    hp: number;
    maxHp: number;
    ac: number;
    stats: {
      str: number;
      dex: number;
      con: number;
      int: number;
      wis: number;
      cha: number;
    };
  }>;
}

export interface AIChatResponse {
  narration: string;
  signals?: AIChatSignals;
}

/**
 * Validates AI signals against current engine state
 */
export function validateSignals(signals: AIChatSignals, _state: GameState): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 1. Validate enemies
  if (signals.enemies) {
    signals.enemies.forEach((enemy, i) => {
      if (enemy.hp <= 0) errors.push(`Enemy ${i} cannot have 0 or negative HP.`);
      if (enemy.ac < 0) errors.push(`Enemy ${i} cannot have negative AC.`);
    });
  }

  // 2. Validate entity creation
  if (signals.createEntities) {
    signals.createEntities.forEach((entity, i) => {
      if (!entity.name) errors.push(`Entity ${i} must have a name.`);
    });
  }

  return { valid: errors.length === 0, errors };
}

export async function POST(req: Request) {
  const { messages, campaignId } = await req.json();
  const lastMsg = messages[messages.length - 1];
  const content = lastMsg?.content || "";

  // 1. Fetch Game State if campaignId is provided
  let gameState = campaignId ? await GameDB.getGame(campaignId) : null;
  
  let responseText = "";
  let signals: AIChatSignals = {};
  let combatInitiated = false;

  // 2. Perform Engine Logic if we have state
  if (gameState && lastMsg.role === "user") {
    // Check if AI should be asked to roll for combat
    const shouldCheckCombat = 
      content.toLowerCase().includes("attack") || 
      content.toLowerCase().includes("search") || 
      content.toLowerCase().includes("open");

    const result = processPlayerAction(gameState, content, shouldCheckCombat);
    gameState = result.newState;
    
    if (result.combatTriggered) {
      combatInitiated = true;
      
      // MOCK: Generate enemies if combat triggered
      const orc = createDefaultEnemy("Orc Raider", 3);
      // Update state for combat
      const characterIds = gameState.turnOrder
        .filter(id => gameState!.entities[id].type === "player");
      
      gameState = startCombat(gameState, characterIds, [orc.id]);
      
      // Update signals to notify client of new enemies
      signals.enemies = [(orc.data as any)];
    }
    
    // Persist state updates (danger levels, phase changes, etc.)
    await GameDB.createGame(gameState); 
    
    // Perform autosave
    const saveSlot = combatInitiated ? "autosave_scene" : "autosave_turn";
    await saveGame(gameState.campaignId, saveSlot, gameState, `After: ${content.substring(0, 30)}...`);
  }

  // 3. Narrative Generation (Mock)
  if (content.toLowerCase().includes("(no roll)")) {
    responseText = `**[MOCK DM]**\n\nYou decide to take a careful approach. As you ${content
      .replace("(No Roll)", "")
      .toLowerCase()
      .trim()}, you notice the surroundings carefully. The atmosphere is tense but quiet. (Success - No Roll Needed)`;
  } else if (content.includes("Result of")) {
    if (content.includes("SUCCESS")) {
      responseText = `**[MOCK DM]**\n\nYour action strikes true! Your effort pays off. (Roll Success)`;
    } else {
      responseText = `**[MOCK DM]**\n\nYou stumble slightly, your attempt falls short. (Roll Failure)`;
    }
  } else if (content.includes("[SYSTEM] Start the campaign")) {
    responseText = `**[MOCK DM]**\n\nThe air in the dungeon is stale and cold. Shadows dance on the walls as your torch flickers. You step cautiously into the darkness, your senses alert for any sign of danger.\n\nThe stone corridor stretches ahead, ancient and foreboding.`;
    signals.requestCombatCheck = true;
  } else if (combatInitiated) {
    responseText = `**[MOCK DM]**\n\nSuddenly, the shadows cohere into a physical form! An **Orc Raider** lunges from the darkness, weapon brandished! Prepare for combat!`;
  } else if (content.includes("[SYSTEM] It is")) {
    responseText = `**[MOCK DM]**\n\nThe enemy snarls and lunges at you with its weapon! It tries to find a gap in your defenses. (Enemy Attack)`;
  } else {
    responseText = `**[MOCK DM]**\n\nYou continue through the dungeon. The shadows seem to shift around you, and you hear distant echoes in the darkness.`;
  }

  // 4. Stream response
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      // 4. Validate Signals before sending
      const validation = validateSignals(signals, gameState!);
      if (!validation.valid) {
        console.error("AI Signal Hallucination Detected:", validation.errors);
        // In a real scenario, we would retry or sanitze. 
        // For this implementation, we'll strip invalid signals.
        signals = {}; 
        responseText += "\n\n*[Engine Note: AI signals were rejected due to hallucination]*";
      }

      const chunks = responseText.split(" ");
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk + " "));
        await new Promise((r) => setTimeout(r, 50));
      }
      controller.enqueue(
        encoder.encode("\n__SIGNALS__\n" + JSON.stringify(signals))
      );
      controller.close();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
