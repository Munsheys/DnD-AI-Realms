export const maxDuration = 30;

// Response types for structured AI signals
export interface AIChatSignals {
  combatTriggered?: boolean;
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

export async function POST(req: Request) {
  const { messages } = await req.json();
  const lastMsg = messages[messages.length - 1];
  const content = lastMsg?.content || "";

  let responseText = "";
  let signals: AIChatSignals = {};

  if (content.toLowerCase().includes("(no roll)")) {
    responseText = `**[MOCK DM]**\n\nYou decide to take a careful approach. As you ${content
      .replace("(No Roll)", "")
      .toLowerCase()
      .trim()}, you notice the goblin shifting its weight nervously. It seems hesitant to fight. (Success - No Roll Needed)`;
  } else if (content.includes("Result of")) {
    // Roll result
    if (content.includes("SUCCESS")) {
      responseText = `**[MOCK DM]**\n\nYour action strikes true! The goblin screeches as your attack connects. (Roll Success)`;
    } else {
      responseText = `**[MOCK DM]**\n\nYou stumble slightly, missing your mark. The goblin snickers at your clumsy attempt. (Roll Failure)`;
    }
  } else if (content.includes("[SYSTEM] Start the campaign")) {
    // Initial campaign start - trigger combat
    responseText = `**[MOCK DM]**\n\nThe air in the dungeon is stale and cold. Shadows dance on the walls as your torch flickers. You see a pair of glowing red eyes in the darkness ahead.\n\nA goblin steps out, brandishing a rusty dagger!`;

    // STRUCTURED SIGNAL: Combat triggered
    signals.combatTriggered = true;
    signals.enemies = [
      {
        name: "Goblin Scout",
        hp: 7,
        maxHp: 7,
        ac: 15,
        stats: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
      },
    ];
  } else if (content.includes("[SYSTEM] It is")) {
    // Enemy Turn Mock
    responseText = `**[MOCK DM]**\n\nThe enemy snarls and lunges at you with its rusty weapon! It tries to find a gap in your defenses. (Enemy Attack)`;
  } else {
    responseText = `**[MOCK DM]**\n\nThe dungeon continues ahead, dark and foreboding.`;
  }

  // Stream narration, then send signals as final JSON
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      // Stream the narration text
      const chunks = responseText.split(" ");
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk + " "));
        await new Promise((r) => setTimeout(r, 50)); // Simulate typing
      }

      // Send signals as final chunk (JSON delimiter)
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
