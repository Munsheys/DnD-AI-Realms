# World Narrator Service

**ID**: `world-narrator`  
**Model**: `llama3.3` (Narrative/Creative)  
**Type**: Creative / Synthesizing

## Purpose

The World Narrator is the final voice of the game. It aggregates all upstream data—the visual scene, the entities present, the player's intent, and the engine's mechanical ruling—and weaves them into a cohesive, immersive response.

It is responsible for maintaining the tone, style, and continuity of the adventure. It must respect "Hard Canon" (Engine Facts) while creatively expanding on "Soft Canon" (Flavor).

## Technical Implementation

### Input Payload (`requires`)

- **`sceneDraft`**: "A dark, dripping cave..."
- **`entitiesResolved`**: List of monsters/items visible.
- **`engineDirective`**: `{ type: "COMBAT_TRIGGERED", reason: "Attack hit" }`
- **`history`**: Last 5 turns of conversation.

### Output Schema (`provides`)

Returns a JSON object with both text and signals.

```json
{
  "narration": "Your sword connects with a wet thud. The goblin screeches...",
  "signals": {
    "schemaVersion": 1,
    "createMemories": [
      // Soft Canon proposals
      {
        "name": "Goblin Grudge",
        "description": "The goblin tribe remembers your face.",
        "scope": "scene"
      }
    ]
  }
}
```

## Prompt Strategy

The system prompt enforces a "Narrative Hierarchy":

1.  **Engine Truth**: If the engine says you missed, you missed.
2.  **Player Agency**: Respect the intent (unless blocked).
3.  **Atmosphere**: Use the scene draft's sensory details.

## Failure Modes

- **Canon Conflict**: Describing an outcome (e.g., "You kill the goblin") that contradicts the engine (Goblin has 5 HP left).
- **Repetition**: Falling into loops if the player performs repetitive actions (e.g., "You check the door" x10).

## Consumers

- **User UI**: The final reference point. The `narration` field is streamed directly to the frontend chat window.
