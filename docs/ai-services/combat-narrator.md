# Combat Narrator Service

**ID**: `combat-narrator`  
**Model**: `llama3.3` (Tactical / Descriptive)  
**Type**: Tactical / Descriptive

## Purpose

The Combat Narrator is a specialized storyteller focused on violence, kinetics, and tactical movement. It takes the dry mechanical results of a combat turn (damage dealt, misses, critical hits, status effects) and translates them into visceral action descriptions.

It ensures that combat feels dangerous and dynamic, rather than just a series of math operations.

## Technical Implementation

### Input Payload (`requires`)

- **`combatDraft`**: The dry mechanical reality.
- **`intent`**: "I swing my axe at the Orc's head."
- **`weapon`**: `{ name: "Great Axe", damageType: "SLASHING" }`

### Output Schema (`provides`)

Returns a standard narration string.

```json
{
  "narration": "The heavy blade cleaves through the Orc's wooden shield, embedding itself in his shoulder with a sickening crunch. He howls in rage."
}
```

## Prompt Strategy

The prompt acts as a "Gore/Action Filter". It checks the implementation of damage types:

- **Fire**: Burns, chars, heat.
- **Slashing**: Cuts, blood, severance.
- **Bludgeoning**: Cracks, bruises, impact.

## Failure Modes

- **Mismatch**: Describing a "Clean miss" when the engine reported 1 damage.
- **Tonal Whiplash**: Making a minor scratch sound like a mortal wound.

## Consumers

- **[World Narrator](world-narrator.md)**: Often integrates this text, or the UI displays it directly as the primary feedback for the turn.
