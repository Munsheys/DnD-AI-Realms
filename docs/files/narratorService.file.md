# File: narratorService.ts

**Path**: `lib/llm/narratorService.ts`

## Purpose

The `narratorService` is the high-level orchestrator for AI narration. It handles prompt compilation, LLM communication, signal extraction, and validation of AI proposals.

## Architectural Role

**AI/Engine Bridge**: Ensures that the AI's "Creative Narratives" are always grounded in "Engine Truths."

## Interactions

- **LLM Orchestrator**: Sends agnostic requests to the chosen AI provider.
- **Prompt Engine**: Compiles the strict system instructions.
- **AI Narration System**: Core implementation of the system.
- **Entity Helpers**: Calls `validateSignals` and `applyAISignals` to process state changes.

## Function Breakdown

### `generateValidatedNarration(campaignId, state, actorId, ...)`

**Description**: The primary entry point for chat actions.
**Logic**:

1. Compiles a prompt using the current engine state.
2. Calls the LLM and waits for a response.
3. Cleans the response (removes think tags, etc.).
4. Extracts `__SIGNALS__` from the JSON payload.
5. Validates signals against the engine schema.
6. Returns the narrative text and the validated signals for the engine to apply.

## Execution Flow (Plain English)

1. The engine decides the AI needs to speak.
2. `narratorService` takes the current world state (HP, location, items).
3. It builds a prompt that tells the AI: "You are in the forest. You have 10HP. You found a sword. Describe this, and emit a signal if the player takes the sword."
4. The AI responds with: "You pick up the rusted blade... [SIGNAL: add_item]".
5. `narratorService` looks at the signal. It asks the engine: "Can the AI add an item?"
6. If the item definition is valid, it passes the signal back to the engine.
7. If the AI tried to say "You pick up a sword that does 10,000 damage", the engine validation will reject the damage stat, and the `narratorService` will filter it out.

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: High (Controlled)
State Mutation: Indirect
Multiplayer Risk: Medium

Rules:

- 🔴 ALWAYS ensure the `__SIGNALS__` marker is present in the prompt to guide the AI.
- 🔴 NEVER allow raw AI text to be interpreted as state changes; use only the structured signals.
- If JSON parsing fails, the service must retry at least once with a "correction" prompt before failing gracefully.
