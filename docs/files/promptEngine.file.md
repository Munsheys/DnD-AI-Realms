# File: promptEngine.ts

**Path**: `lib/game/promptEngine.ts`

## Purpose

The `promptEngine` is responsible for building the strict, deterministic context sent to the LLM. It ensures the AI is aware of only the necessary state and follows the "Constraint" model of engine authority.

## Architectural Role

**Reality Contextualizer**: Filters the massive `GameState` into a "Human-Narratable" prompt.

## Interactions

- **AI Narration System**: Core component.
- **Narrative Anchors**: Injects persistent world facts (e.g., "The king is dead") into every prompt.
- **Memory System**: Selects and summarizes recent events to fit within the LLM's context window.

## Function Breakdown

### `compilePrompt(state, options)`

**Description**: The main assembly line for the LLM prompt.
**Logic**:

1. Injects **Engine Directives** (e.g., "You must resolve this combat").
2. Appends **World Facts** (Scene description, location).
3. Injects **Ranked Memories** (Last 5-10 events).
4. Adds **Active Entities** (What the player sees).
5. Appends **Identity Guidance** (Tone, style).

### `rankMemories(memories, budget)`

**Description**: Prioritizes which past events are most important for the current context.
**Logic**: Scores memories based on recency, relevance to the current scene, and critical "Anchor" status.

## Execution Flow (Plain English)

1. The game state is huge (dozens of characters, hundreds of items).
2. The `promptEngine` looks at the player's current room.
3. It finds the 3 NPCs in that room.
4. It finds the last 5 things said in chat.
5. it finds the 2 items the player is holding.
6. It ignores everything else in the world to keep the AI focused.
7. It stitches these pieces into a single text block.
8. It adds a "Seal of Authority": "DO NOT INVENT NEW HEROES. DO NOT CHANGE PLAYER HP."
9. This consolidated context is what the LLM receives.

---

## SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: High (Context Bias)
State Mutation: No
Multiplayer Risk: None

Rules:

- 🔴 ALWAYS maintain a strict memory budget (e.g., 4000 tokens) to prevent context bloat and hallucination.
- 🔴 NEVER remove the "Engine Directives" block; it is the primary way we enforce rules on a non-deterministic LLM.
