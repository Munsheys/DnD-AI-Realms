# AI Services Architecture

This directory documents the individual micro-services that power the AI Logic Layer of DnD-AI-Realms. The system uses a modular "Chain of Thought" architecture where specialized models perform specific tasks in a guaranteed sequence.

## Service Registry

The following services are registered in the `AI_SERVICE_REGISTRY`:

| Service ID                                             | Model         | Function                        |
| :----------------------------------------------------- | :------------ | :------------------------------ |
| [Current State & Scene Generation](scene-generator.md) | `llama3.3`    | Creates the visual stage.       |
| [Entity Populator](entity-populator.md)                | `llama3.3`    | Fills the stage with actors.    |
| [Intent Classifier](intent-classifier.md)              | `deepseek-r1` | Understands player desire.      |
| [Rule Interpreter](rule-interpreter.md)                | `deepseek-r1` | Enforces game mechanics.        |
| [NPC Roleplay](npc-roleplay.md)                        | `llama3.3`    | Simulates character dialogue.   |
| [Combat Narrator](combat-narrator.md)                  | `llama3.3`    | Describes violence and tactics. |
| [World Narrator](world-narrator.md)                    | `llama3.3`    | The final storyteller.          |

## Data Flow

Data flows through the system using strictly typed keys defined in `AIDataKey`. A service cannot run until its required keys are present in the `AIContext`.

```mermaid
graph TD
    User[User Input] --> Intent[Intent Classifier]
    Intent --> Rules[Rule Interpreter]

    subgraph "World Generation"
        Scene[Scene Generator] --> Entities[Entity Populator]
    end

    Rules --> Narrator[World Narrator]
    Entities --> Narrator
    Scene --> Narrator

    Entities --> NPC[NPC Roleplay]
    NPC --> Narrator
```
