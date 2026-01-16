# NPC Roleplay Service

**ID**: `npc-roleplay`  
**Model**: `llama3.3` (Simulation/Persona)  
**Type**: Persona Simulation / Generative

## Purpose

The NPC Roleplay service is responsible for "inhabiting" the non-player characters in the scene. It generates dialogue, reactions, and micro-behaviors based on the NPC's persona, the current situation, and the player's direct address.

It allows for distinct voices and personalities separate from the neutral narrator.

## Technical Implementation

### Input Payload (`requires`)

- **`npcProfile`**: `{ name: "Gorr", trait: "Gruff", goal: "Sell sword" }`
- **`conversationHistory`**: Previous lines of dialogue.
- **`context`**: Player just said "Can I get a discount?"

### Output Schema (`provides`)

Returns a structured dialogue object.

```json
{
  "npcDialogue": {
    "speakerId": "npc_blacksmith_01",
    "text": "Discount? *spits* Iron ain't free, lad.",
    "tone": "HOSTILE",
    "action": "Spits on floor"
  }
}
```

## Prompt Strategy

The prompt injects the specific "Persona" of the target NPC. It instructs the model to _stay in character_ regardless of what the player says (preventing "jailbreaks" where the NPC admits they are an AI).

## Failure Modes

- **Persona Drift**: Losing the distinct voice of the character (e.g., a peasant speaking like a professor).
- **Knowledge Leak**: NPC knowing things they shouldn't (e.g., the villain's secret plan).

## Consumers

- **[World Narrator](world-narrator.md)**: Incorporates the dialogue into the final output block (e.g., _The merchant sneers, "No refunds, traveler."_).
- **Frontend UI**: Can render bubbling chat above the NPC's head in a 2D/3D view.
