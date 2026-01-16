# Intent Classifier Service

**ID**: `intent-classifier`  
**Model**: `deepseek-r1` (Chain-of-Thought)  
**Type**: Analytical / Discriminative

## Purpose

The Intent Classifier is the "Translation Layer" between natural language and game mechanics. It parses the user's free-form input and categorizes it into a specific `ActionIntent` type (e.g., `COMBAT`, `MAGIC`, `MOVEMENT`, `ROLEPLAY`).

It does **not** decide if the action succeeds. It only identifies _what_ the user is trying to do.

## Technical Implementation

### Input Payload (`requires`)

- **`playerInput`**: "I cast Fireball at the goblin!"
- **`visibleEntities`**: List of IDs (so it knows "goblin" refers to `ent_123`).

### Output Schema (`provides`)

Returns a strict JSON object.

```json
{
  "intent": {
    "type": "COMBAT",
    "target": "ent_123", // Normalized ID
    "tool": "spell_fireball", // Normalized ID
    "actionText": "Casting Fireball at the goblin",
    "confidence": 0.95
  }
}
```

### Supported Intent Types

| Type       | Description                     |
| :--------- | :------------------------------ |
| `COMBAT`   | Attack actions.                 |
| `MAGIC`    | Casting spells.                 |
| `MOVEMENT` | Changing location.              |
| `INTERACT` | Using an object.                |
| `ROLEPLAY` | Speaking or emoting.            |
| `SYSTEM`   | Meta commands (save, settings). |

## Failure Modes

- **Ambiguity**: "Use the thing on the guy" -> Low confidence.
- **Target Hallucination**: Identifying a target that isn't in `visibleEntities`.
- **Misclassification**: Confusing `MAGIC` (Casting) with `COMBAT` (Attacking with a magic sword).

## Consumers

- **[Rule Interpreter](rule-interpreter.md)**: Uses the intent to determine which engine subsystem (Combat, Skill Check, Navigation) to invoke.
