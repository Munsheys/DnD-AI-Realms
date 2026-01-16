# Entity Populator Service

**ID**: `entity-populator`  
**Model**: `llama3.3`  
**Type**: Speculative / Generative

## Purpose

The Entity Populator acts as the "Casting Director" and "Prop Master." It reads the atmospheric description provided by the Scene Generator and populates the space with logical, context-aware entities (Creatures, NPCs, Loot, Interactable Objects).

It produces **Entity Proposals**, which are essentially "Engine Signals" that must still be validated and clamped by the Engine Logic before becoming real.

## Technical Implementation

### Input Payload (`requires`)

- **`sceneDraft`**: The text from the scene generator.
- **`GraphOptions`**: Configuration settings (e.g., `monsterDensity: 0.5`).

### Output Schema (`provides`)

Returns a JSON array of `EntityProposal` objects.

```typescript
interface EntityProposal {
  name: string;
  type: "CREATURE" | "ITEM" | "INTERACTABLE";
  description: string;
  rarity: "COMMON" | "RARE";
  stats?: {
    // Optional, engine may override
    hp: number;
    ac: number;
  };
}
```

```json
{
  "entitiesResolved": [
    {
      "name": "Rust-Eater Beetle",
      "type": "CREATURE",
      "description": "A small metallic carapace scuttling in the debris.",
      "stats": { "hp": 5, "ac": 13 }
    }
  ]
}
```

## Failure Modes

- **Overpopulation**: Generating too many entities for a small scene.
- **Theme Mismatch**: Spawning a "Snow Golem" in a "Volcano".
- **Invalid Stats**: Proposing HP/AC values that violate game balance (Engine Clamping handles this).

## Consumers

- **[NPC Roleplay](npc-roleplay.md)**: Requires the list of entities to know _who_ can speak.
- **[World Narrator](world-narrator.md)**: Describes the entities to the player (e.g., "You see a goblin huddled in the corner").
