// Response schema for action analysis
export interface ActionAnalysis {
  intent: "combat" | "social" | "exploration" | "magic" | "stealth";
  requiresRoll: boolean;
  stat: "str" | "dex" | "con" | "int" | "wis" | "cha";
  difficultyClass: number;
  reason: string;
  consequences?: {
    onSuccess: string;
    onFailure: string;
  };
}

// Helper: Classify action intent
function classifyIntent(text: string): ActionAnalysis["intent"] {
  const lower = text.toLowerCase();
  if (
    lower.includes("attack") ||
    lower.includes("strike") ||
    lower.includes("hit")
  )
    return "combat";
  if (
    lower.includes("persuade") ||
    lower.includes("talk") ||
    lower.includes("convince")
  )
    return "social";
  if (
    lower.includes("cast") ||
    lower.includes("spell") ||
    lower.includes("bolt")
  )
    return "magic";
  if (
    lower.includes("sneak") ||
    lower.includes("hide") ||
    lower.includes("stealth")
  )
    return "stealth";
  return "exploration";
}

// Helper: Infer stat from action text
function inferStat(text: string): ActionAnalysis["stat"] {
  const lower = text.toLowerCase();
  if (
    lower.includes("attack") ||
    lower.includes("force") ||
    lower.includes("break")
  )
    return "str";
  if (
    lower.includes("dodge") ||
    lower.includes("sneak") ||
    lower.includes("dagger")
  )
    return "dex";
  if (
    lower.includes("endure") ||
    lower.includes("resist") ||
    lower.includes("withstand")
  )
    return "con";
  if (
    lower.includes("investigate") ||
    lower.includes("recall") ||
    lower.includes("analyze")
  )
    return "int";
  if (
    lower.includes("perceive") ||
    lower.includes("sense") ||
    lower.includes("observe") ||
    lower.includes("listen")
  )
    return "wis";
  if (
    lower.includes("persuade") ||
    lower.includes("deceive") ||
    lower.includes("charm")
  )
    return "cha";
  return "wis"; // Default
}

export async function POST(req: Request) {
  try {
    const { actionText } = await req.json();

    // Check for explicit no-roll marker
    const explicitNoRoll = actionText.toLowerCase().includes("(no roll)");

    // Classify intent and infer stat
    const intent = classifyIntent(actionText);
    const stat = inferStat(actionText);
    const requiresRoll = !explicitNoRoll;

    // Mock Logic - Replace with LLM call later
    const analysis: ActionAnalysis = {
      intent,
      requiresRoll,
      stat,
      difficultyClass: 12, // Could vary based on intent/context
      reason: requiresRoll
        ? `[MOCK] ${
            intent.charAt(0).toUpperCase() + intent.slice(1)
          } action requires a ${stat.toUpperCase()} check.`
        : "[MOCK] Action can be resolved by DM narrative.",
      consequences: requiresRoll
        ? {
            onSuccess: "You succeed at your action.",
            onFailure: "You fail and face consequences.",
          }
        : undefined,
    };

    return Response.json({ success: true, analysis });
  } catch (error) {
    return Response.json({
      success: false,
      analysis: {
        intent: "exploration",
        requiresRoll: false,
        stat: "wis",
        difficultyClass: 10,
        reason: "Mock Error",
      },
    });
  }
}
