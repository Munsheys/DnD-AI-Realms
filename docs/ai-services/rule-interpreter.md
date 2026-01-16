# Rule Interpreter Service

**ID**: `rule-interpreter`  
**Model**: `deepseek-r1` (Chain-of-Thought)  
**Type**: Analytical / Deterministic Logic

## Purpose

The Rule Interpreter acts as the "Dungeon Master's Brain." It takes the intent identified by the classifier and applies the strict rules of the Engine to determine the outcome. It calculates DC checks, resolves damage, and validates constraints.

This service is unique because it outputs an **Engine Directive**, which is a formal instruction set for the Game State Machine, rather than prose description.

## Technical Implementation

### Input Payload (`requires`)

- **`intent`**: "COMBAT using Spell(Fireball) on Entity(Goblin)"
- **`GameState`**: Access to current entity stats, locations, and inventory.

### Output Schema (`provides`)

Returns an `EngineDirective` structure.

```typescript
type DirectiveType =
  | "ACTION_REJECTED"
  | "COMBAT_TRIGGERED"
  | "GOAL_COMPLETED"
  | "SYSTEM_NOTE";

interface EngineDirective {
  type: DirectiveType;
  outcome: "SUCCESS" | "FAILURE" | "PARTIAL";
  reason: string; // The "Ruling"
  payload?: {
    hpDelta?: number;
    stateTransition?: string; // e.g., "COMBAT"
  };
}
```

```json
{
  "engineDirective": {
    "type": "COMBAT_TRIGGERED",
    "outcome": "SUCCESS",
    "reason": "Fireball connects. Dexterity save failed.",
    "payload": {
      "hpDelta": -24,
      "stateTransition": "COMBAT_RESOLUTION"
    }
  }
}
```

## Prompt Strategy

The system prompt for this service is heavily loaded with "Engine Invariants" - rules that _cannot_ be broken (e.g., "A player cannot fly without a flight speed"). It uses Chain-of-Thought to verify prerequisites before issuing a ruling.

## Failure Modes

- **Rule Hallucination**: Inventing a mechanic that doesn't exist (e.g., "Flanking Bonus" in a system that doesn't support it).
- **Math Error**: Incorrectly calculating damage dice (mitigated by using `diceEngine` for actual rolls, this service mostly _validates_).

## Consumers

- **[World Narrator](world-narrator.md)**: Translates the mechanical `engineDirective` (e.g., "Hit for 5 damage") into narrative text (e.g., "Your blade bites deep, drawing blood").
- **[Combat Narrator](combat-narrator.md)**: Uses the directives for specialized combat descriptions.
