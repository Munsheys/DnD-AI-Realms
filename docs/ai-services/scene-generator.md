# Scene Generator Service

**ID**: `scene-generator`  
**Model**: `llama3.3` (or equivalent high-fidelity generator)  
**Type**: Speculative / Generative

## Purpose

The Scene Generator is the visionary architect of the current moment. Its sole responsibility is to ingest the bare mechanical facts of the player's location (Biome, Danger Level, History) and hallucinate a rich, sensory description of the environment.

It operates strictly on **"What Is"** (Static Description), not **"What Happens"** (Narrative Action).

## Technical Implementation

### Input Payload (`requires`)

The service expects a context object containing:

- `LocationEntity`: The mechanical node the player is standing in (e.g., "The Obsidian Spire").
- `BiomeType`: General atmospheric context (e.g., "Tundra", "Cyber-City").
- `DangerLevel`: (1-5) Dictates the hostility of the description.
- `History`: List of previous events in this location.

```typescript
// Conceptual Input
interface SceneContext {
  biome: "forest" | "dungeon" | "city";
  features: string[]; // ["ancient ruins", "waterfall"]
  atmosphere: string; // "oppressive", "serene"
  danger: number;
}
```

### Output Schema (`provides`)

Returns a strict JSON object containing the draft text.

```json
{
  "sceneDraft": "The air here tastes of ozone and copper. Spiraling towers of black obsidian pierce the purple smog...",
  "suggestedAtmosphere": "TENSE"
}
```

## Prompt Strategy

The prompt enforces a "Show, Don't Tell" policy. It is instructed to focusing on 3 senses:

1.  **Sight**: Lighting and Architecture.
2.  **Sound**: Ambient noise.
3.  **Smell/Touch**: Temperature and texture.

## Failure Modes

- **Hallucination**: Describing entities that don't exist yet (this service should describe _space_, not _actors_).
- **Repetition**: Loops visually if the goal description is vague.

## Consumers

- **[Entity Populator](entity-populator.md)**: Uses the visual description to determine what creatures or items logically fit in the shadows.
- **[World Narrator](world-narrator.md)**: Incorporates the sensory details into the final response to the player.
