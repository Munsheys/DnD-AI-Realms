# AI Narration System

The AI Narration System (Anti-Gravity) provides the voice and interpretive layer of the project. It translates raw engine results into immersive storytelling while being strictly prohibited from modifying game facts.

## Purpose and Responsibilities

- **Interpretive Description**: Narrates outcomes of engine-calculated actions (Combat, Skill Checks, Movement).
- **Intent Classification**: Analyzes player input in the `INTENT_EVALUATION` phase to help the engine decide which rule to apply.
- **Narrative Continuity**: Proposes `Memories` and `Narrative Anchors` to maintain context across a campaign.
- **Flavor & Dialogue**: Roleplays NPCs and describes environmental details not covered by the engine.

## Files Included

- [narratorService.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/llm/narratorService.ts) - High-level orchestration of AI calls and signal validation.
- [orchestrator.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/llm/orchestrator.ts) - Agnostic adapter for LLM providers (Gemini, GPT, Ollama).
- [promptEngine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/promptEngine.ts) - Logic for compiling strict, deterministic prompts.
- [ai.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/types/ai.ts) - Signal schemas and validation logic.

## Entry Points

- `generateValidatedNarration(...)`: Main interface for generating world descriptions.
- `compilePrompt(...)`: Prepares the context-rich prompt for the LLM.

## Exit Points

- `AIChatSignals`: The JSON payload extracted from LLM responses containing memory proposals or entity suggestions.

## Authority Boundaries

- **Narration Only**: The AI has authority over the _prose_ but zero authority over the _stats_.
- **Signal Gating**: Every signal emitted by the AI must pass through the `validateSignals` gate and be blessed by the Engine's `applyAISignals`.

## AI Involvement Rules

- **Allowed**: Creative descriptions, NPC dialogue, memory proposals (soft canon).
- **Forbidden**: Deciding HP changes, granting items without engine authorization, creating new locations without engine blessing.

## Failure Modes

- **Invalid JSON**: The AI emits malformed `__SIGNALS__`. Handled by automatic retries with a "SYSTEM_NOTE" correction.
- **Hallucination**: AI claims a character is dead when they have 5 HP left. Corrected by the Engine's `applyAISignals` which ignores unauthorized mutations.
- **Context Bloat**: Memories exceeding the 2000-character budget. Corrected by the `promptEngine`'s tiered trimming logic.

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: Allowed
State Mutation: No (Indirect via validated signals)
Multiplayer Risk: Medium

Rules:

- AI narration must always be segmented into `[ACTION]` and `[RESOLUTION]`.
- 🔴 Never allow AI to directly modify the `GameState` object. It must only emit `Signals`.
