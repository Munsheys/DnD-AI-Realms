import { openai } from "@ai-sdk/openai";
import { generateText } from "ai";

export const maxDuration = 30;

interface ActionRequest {
  characterId: string;
  characterName: string;
  characterClass: string;
  characterRace: string;
  sceneContext: string;
  recentHistory: string[];
}

export async function POST(req: Request) {
  try {
    const body: ActionRequest = await req.json();
    const {
      characterName,
      characterClass,
      characterRace,
      sceneContext,
      recentHistory,
    } = body;

    const systemPrompt = `You are an AI assistant that generates D&D action choices for a specific character.

Character Context:
- Name: ${characterName}
- Class: ${characterClass}
- Race: ${characterRace}

Current Scene:
${sceneContext}

Recent Events:
${recentHistory.slice(-3).join("\n")}

TASK: Generate exactly 4 action choices that this character could take.
- Each choice should reflect the character's class, race, and personality
- Use race/class as FLAVOR, not explicit stats (e.g., "[Rogue] Slip into the shadows" not "Use your stealth stat")
- Choices should be varied: combat, stealth, diplomacy, exploration
- Keep each choice under 60 characters

OUTPUT FORMAT (strict JSON):
{
  "choices": [
    "Action 1 description",
    "Action 2 description", 
    "Action 3 description",
    "Action 4 description"
  ]
}`;

    const result = await generateText({
      model: openai("gpt-4o"),
      prompt: systemPrompt,
      temperature: 0.7,
    });

    // Parse AI response
    const parsed = JSON.parse(result.text);

    if (!parsed.choices || parsed.choices.length !== 4) {
      throw new Error("Invalid AI response format");
    }

    return Response.json({
      success: true,
      choices: parsed.choices,
    });
  } catch (error) {
    console.error("Action generation error:", error);
    return Response.json(
      {
        success: false,
        error: "Failed to generate actions",
        choices: ["Attack", "Defend", "Investigate", "Retreat"], // Fallback generic choices
      },
      { status: 500 }
    );
  }
}
