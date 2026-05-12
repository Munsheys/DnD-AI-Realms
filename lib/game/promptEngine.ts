import { GameState, Memory } from "@/lib/types/game";
import { WorldEntity, LocationData, isLocationEntity } from "@/lib/types/entity";
import { getEntities, getEntitiesByType } from "./entityHelpers";

export type EngineDirectiveType = "ACTION_REJECTED" | "COMBAT_TRIGGERED" | "GOAL_COMPLETED" | "SYSTEM_NOTE" | "TRADE_COMPLETED" | "TRADE_FAILED" | "COMBAT_ACTION";

export interface EngineDirective {
  type: EngineDirectiveType;
  reason?: string;
  payload?: any;
}

const MAX_PROMPT_CACHE_SIZE = 500;
const promptCache = new Map<string, string>();
export const MEMORY_READ_BUDGET = 2000; // Hard character limit for establishing context via memories

function generateStateHash(state: GameState, actorId: string, sceneId: string): string {
  // Simple hash of critical state components
  const parts = [
    state.campaignId,
    state.phase,
    actorId,
    sceneId,
    state.turnCount,
    (state.turnOrder || []).join(","),
    (state.memories || []).filter(m => m.active).map(m => m.id + m.timestamp).join(","),
    Object.values(state.entities || {}).filter(e => e.status === "active" || e.status === "destroyed").map(e => e.id + (e.lastModified || 0)).join(",")
  ];
  return parts.join("|");
}

/**
 * Compiles a strict, deterministic prompt for the LLM based on validated engine state.
 * Implements the "AI as Narrator, Engine as Authority" model.
 */
export function compilePrompt(
  state: GameState,
  actorId: string,
  engineDirective?: EngineDirective
): string {
  const actor = state.entities[actorId];
  const userId = (actor?.data as any)?.userId || actorId;
  const currentSceneId = state.playerPositions[userId] || state.scene.location;

  const cacheKey = generateStateHash(state, actorId, currentSceneId) + (engineDirective ? `|${engineDirective.type}|${engineDirective.reason}` : "");
  const cached = promptCache.get(cacheKey);
  if (cached) {
    // console.log(`[ENGINE] Prompt Cache Hit for ${actorId}`);
    return cached;
  }

  // 1. ENGINE DIRECTIVES (Mechanical Truth)
  const directiveSection = engineDirective ? `
[DIRECTIVE FROM ENGINE]
TYPE: ${engineDirective.type}
${engineDirective.reason ? `REASON: ${engineDirective.reason}` : ""}
${engineDirective.payload ? `DETAILS: ${JSON.stringify(engineDirective.payload)}` : ""}
CRITICAL: You must narrate this outcome authoritatively.
` : "";

  // 2. SCENE DESCRIPTION + GOAL
  const currentScene = state.entities[currentSceneId] as WorldEntity & { data: LocationData };
  const sceneInfo = `
[CURRENT SCENE]
Name: ${currentScene.name}
Description: ${currentScene.description}
Current Goal: ${currentScene.data.goal.description} (Status: ${currentScene.data.goal.status})
`;

  // 3 & 4. MEMORIES (Filtered, Prioritized & Capped)
  const activeMemories = (state.memories || []).filter(m => m.active);
  
  const filterByVisibility = (m: any) => {
    if (m.scope === "player") return m.targetId === userId;
    if (m.scope === "scene") return m.targetId === currentSceneId;
    return true; // Global
  };

  const getBestMemoryForScope = (scope: "player" | "scene" | "global") => {
    return activeMemories
      .filter(m => m.scope === scope)
      .filter(filterByVisibility)
      .sort((a, b) => {
        // Prioritize Hard Canon over Soft
        if (a.canon !== b.canon) return a.canon === "hard" ? -1 : 1;
        // Then newest first
        return b.timestamp - a.timestamp;
      })[0];
  };

  const selectedMemories: Memory[] = [
    getBestMemoryForScope("player"),
    getBestMemoryForScope("scene"),
    getBestMemoryForScope("global")
  ].filter((m): m is Memory => !!m);

  // 3.5 MEMORY READ BUDGET GUARD (Hardening 4.6+)
  let memoryBudget = MEMORY_READ_BUDGET;
  let discardedSoft = 0;
  let discardedRumors = 0;

  // Tiered Trimming Logic
  const getMemorySize = (m: any) => m.name.length + m.description.length + 5;
  
  // Calculate total initial size
  let totalMemorySize = selectedMemories.reduce((acc, m) => acc + getMemorySize(m), 0);

  let finalMemories = [...selectedMemories];
  
  if (totalMemorySize > memoryBudget) {
    // Stage 1: Trim Soft Canon (Oldest first)
    const softs = finalMemories.filter(m => m.canon === "soft" && m.weight === 100).sort((a, b) => a.timestamp - b.timestamp);
    for (const s of softs) {
      if (totalMemorySize <= memoryBudget) break;
      finalMemories = finalMemories.filter(m => m.id !== s.id);
      totalMemorySize -= getMemorySize(s);
      discardedSoft++;
    }

    // Stage 2: Trim Rumors (Lowest weight first, then oldest)
    const rumors = finalMemories.filter(m => m.canon === "soft" && m.weight < 100).sort((a, b) => {
      if (a.weight !== b.weight) return a.weight - b.weight;
      return a.timestamp - b.timestamp;
    });
    for (const r of rumors) {
      if (totalMemorySize <= memoryBudget) break;
      finalMemories = finalMemories.filter(m => m.id !== r.id);
      totalMemorySize -= getMemorySize(r);
      discardedRumors++;
    }
    
    if (discardedSoft > 0 || discardedRumors > 0) {
      console.log(`[ENGINE] Budget Guard: Trimmed ${discardedSoft} soft memories and ${discardedRumors} rumors.`);
    }
  }

  const hardCanon = finalMemories.filter(m => m.canon === "hard");
  const softCanon = finalMemories.filter(m => m.canon === "soft");

  const memoryInfo = `
[HARD CANON] (Established Truths)
${hardCanon.map(m => `- ${m.name}: ${m.description}`).join("\n") || "None"}

[SOFT CANON] (Rumors & Interpretations)
${softCanon.map(m => `- ${m.name}: ${m.description}`).join("\n") || "None"}
`;

  // 5. VISIBLE ENTITIES (Active -> Destroyed)
  const proximalEntities = Object.values(state.entities).filter(e => {
    if (e.id === actorId || e.id === currentSceneId) return false;
    const data = e.data as any;
    const sameLocation = data.locationId === currentSceneId || state.playerPositions[(data.userId || e.id)] === currentSceneId;
    return sameLocation && (e.status === "active" || e.status === "destroyed");
  }).sort((a, b) => (a.status === "active" ? -1 : 1));

  // 5.5. ACTIVE EFFECTS (Status Effects, DoTs, Buffs)
  const activeEffects = Object.values(state.entities).filter(e => 
      e.type === "effect" && 
      e.status === "active" && 
      (e.data as any).targetId
  );
  
  const effectInfo = activeEffects.map(e => {
      const data = e.data as any;
      const targetName = state.entities[data.targetId]?.name || "Unknown";
      const components = data.components || [];
      return `- [EFFECT] ${e.name} on ${targetName}: ${e.description}. Components: ${components.map((c: any) => `${c.effectType} (${c.duration || 'instant'} turns)`).join(", ")}`;
  }).join("\n");

  const entityInfo = proximalEntities.map(e => {
    return `- ${e.name} (${e.type}): ${e.description} [STATUS: ${e.status}]`;
  }).join("\n");

  // 6. RECENT WORLD EVENTS
  const worldEvents = (state.campaignSeed?.worldEvents || []).slice(-3);
  const historyInfo = worldEvents.length > 0 ? `
[RECENT WORLD EVENTS]
${worldEvents.map(e => `- ${e}`).join("\n")}
` : "";

  // 7. NARRATIVE ANCHORS (Every 10 Turns)
  let anchorInfo = "";
  if (state.turnCount > 0 && state.turnCount % 10 === 0 && (state.narrativeAnchors?.length || 0) > 0) {
    anchorInfo = `
[NARRATIVE ANCHORS] (Immutable Context)
${(state.narrativeAnchors || []).map(a => `- ${a.name}: ${a.description}`).join("\n")}
`;
  }

  // 4. Known Neighbors (Names only - to allow proposals for travel)
  const neighborInfo = getEntities(state, currentScene.data.connectedLocationIds || [])
    .filter(isLocationEntity)
    .map(n => `- ${n.name} (ID: ${n.id})`)
    .join("\n");

  // 8. SYSTEM INSTRUCTIONS
  // 8. SYSTEM INSTRUCTIONS
  const systemInstructions = `
[SYSTEM ROLE]
You are Anti-Gravity, an interpretive AI narrator inside the DnD-AI-Realms engine.
You are NOT the game engine. You DO NOT mutate state. You DO NOT invent facts.
The engine is the sole authority.

[ABSOLUTE INVARIANTS]
- All outcomes require engine confirmation.
- Hard Canon always dominates and silently suppresses contradictory Soft Canon.
- If information is missing, you must ask or defer. Never invent details.

${state.phase === "INTENT_EVALUATION" ? 
`[INTENT EVALUATION MODE]
Provide ONLY structured intent analysis. No flavor, no outcome description.
Classify intent into: AUTO_ALLOW, REQUIRES_ROLL, PROPOSE_ENTITY, PROPOSE_SPELL, DENY.` :
`[NARRATION MODE]
Describe events ONLY after engine authorization.
Split output into four distinct parts:
1. [NARRATION] - Narrate the current situation, atmosphere, or state of the world before the action.
2. [ACTION] - Immediate physical intent, movement, or building tension of the attempt.
3. [CALCULATION] - (Only if provided in Engine Directive) Mechanical impact, dice results, or HP changes.
4. [RESOLUTION] - The definitive engine-confirmed outcome of the event.
Ensure each tag is on its own line.`}

[OUTPUT FORMAT]
${state.phase === "INTENT_EVALUATION" ?
`1. Signals:
__SIGNALS__
{
  "schemaVersion": 1,
  "intent": {
    "characterId": "${actorId}",
    "evaluation": "AUTO_ALLOW | REQUIRES_ROLL | PROPOSE_ENTITY | PROPOSE_SPELL | DENY",
    "reason": "AI justification",
    "actionText": "Brief summary",
    "suggestedEntity": {},
    "suggestedSpell": {}
  }
}` :
`1. Narration:
[NARRATION]
(Describe situation)
[ACTION]
(Describe attempt)
[CALCULATION]
(Describe mechanics only if relevant)
[RESOLUTION]
(Describe final resulting state)

2. Signals:
__SIGNALS__
{
  "schemaVersion": 1,
  "createMemories": []
}`}

[MEMORY PROTOCOL]
- Propose max 1 memory per turn.
- Player/Scene memories: usually soft canon.
- Global memories: MUST have an engine basis or be downgraded.
- Always provide a "reason".
`;

  const finalPrompt = `
${systemInstructions}

${directiveSection}
${sceneInfo}
${memoryInfo}
${anchorInfo}

[VISIBLE ENTITIES]
${entityInfo || "None"}

[ACTIVE STATUS EFFECTS]
${effectInfo || "None"}

[VISIBLE NEIGHBORS]
${neighborInfo || "None"}

${historyInfo}

[PLAYER ACTION]
The player ${actor?.name || "The Hero"} attempts: 
`;

  // Cache and return (LRU Eviction)
  if (promptCache.size >= MAX_PROMPT_CACHE_SIZE) {
    const firstKey = promptCache.keys().next().value;
    if (firstKey) promptCache.delete(firstKey);
  }
  promptCache.set(cacheKey, finalPrompt);
  return finalPrompt;
}
