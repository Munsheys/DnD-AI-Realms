# Architectural Flow & Engine Authority

This document outlines the high-level execution flow of **DnD-AI-Realms**, illustrating how the Engine and AI collaborate without violating the strict "Engine Authority" rules.

## The Core Loop: "Engine First, AI Second"

The fundamental architectural invariant is that **The Engine always precedes the AI**. The AI is a narrator and interpreter, never a mechanic.

```mermaid
sequenceDiagram
    participant User
    participant UI as Client (UI)
    participant Engine as Engine Core
    participant AI as AI Service
    participant DB as Firestore (DB)

    Note over User, DB: PHASE 1: INPUT & INTENT
    User->>UI: Performs Action (e.g. "I attack the goblin")
    UI->>Engine: Submit Action (PLAYER_INPUT)
    Engine->>AI: Request Intent Classification
    AI-->>Engine: Return Intent (COMBAT, TARGET: GOBLIN)
    Engine->>Engine: Validate Intent (Is target valid? Is range valid?)

    Note over User, DB: PHASE 2: RESOLUTION (AUTHORITY)
    Engine->>Engine: Calculate Outcomes (RNG, modifiers)
    Engine->>Engine: Mutate State (HP -5, Inventory changes)
    Engine->>DB: Atomic State Commit (Write locked state)

    Note over User, DB: PHASE 3: NARRATION (INTERPRETATION)
    Engine->>AI: Request Narration (Provide State Diff)
    AI-->>Engine: Return Flavor Text ("You slash the goblin...")

    Note over User, DB: PHASE 4: UPDATE
    Engine->>DB: Save Narration
    DB-->>UI: Realtime Update
    UI->>User: Display Result
```

## Detailed Phase Breakdown

### 1. Intent Evaluation

- **Goal**: Determine _what_ the player wants to do and which mechanical rule applies.
- **Actors**:
  - **AI Classifiers**: Analyze natural language input to map it to structured intents (e.g., `ATTACK`, `MOVE`, `CAST_SPELL`).
  - **Engine Guards**: Validate that the intent is **possible** within the current state (e.g., "You cannot attack a target that is dead or out of range").

### 2. Engine Resolution (The "Black Box")

- **Goal**: Deterministically calculate the outcome of the action.
- **Authority**: **EXCLUSIVE**. The AI has zero input here.
- **Operations**:
  - Dice Rolls (d20, damage dice).
  - Stat modifiers application.
  - HP deduction / State mutation.
  - Item consumption.
- **Output**: A "hard" state update (e.g., `Entity A: HP 10 -> 5`).

### 3. AI Narration

- **Goal**: Translate the mechanical outcome into an immersive story.
- **Authority**: **interpretive**.
- **Input**: The _already resolved_ state changes. The AI is told "The goblin took 5 damage," and it generates "Your blade bites deep into the goblin's shoulder."
- **Constraints**: The AI is strictly forbidden from contradicting the Engine (e.g., it cannot say "The goblin died" if HP is > 0).

### 4. Persistence

- **Goal**: Save the new state safely.
- **Mechanism**: Firestore Transactions.
- **Consistency**: All changes (State + Narration) are committed atomically to prevent "split-brain" states where the narration and numbers disagree.

## Key Services

| Service             | Role                                                 | Authority Level |
| :------------------ | :--------------------------------------------------- | :-------------- |
| **StateMachine**    | Orchestrates the flow between phases.                | ⭐⭐⭐ Highest  |
| **CombatLogic**     | Calculates hits, misses, and damage.                 | ⭐⭐⭐ Highest  |
| **NarratorService** | Calls LLMs to generate text.                         | ⭐ Interpretive |
| **PromptEngine**    | Builds context for the AI, filtering sensitive data. | ⭐⭐ High       |
| **Persistence**     | Saves/Loads state.                                   | ⭐⭐ High       |
