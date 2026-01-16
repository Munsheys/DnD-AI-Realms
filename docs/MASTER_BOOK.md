# DnD-AI-Realms: The Master Book (Consolidated Documentation)

This document is the consolidated source of truth for the DnD-AI-Realms project. It includes all systems, pages, and critical file documentation.

---

# 🗺️ Project Map & Overview (Index)

Welcome to the authoritative documentation for the DnD-AI-Realms project. This system is maintained by the Living Documentation Authority Agent and serves as the single source of truth for the codebase architecture, engine authority, and system interactions.

## Project Vision

A deterministic D&D-style engine where AI serves as a "constrained narrator," interpreting engine results without ever gaining authority over game state or mechanics.

## Documentation Structure

- **Core Systems**: 9 architectural pillars governing the engine, AI, and persistence.
- **Key Pages**: The primary UI routes and their interaction loops.
- **Source Files**: Detailed breakdowns of critical engine and service logic.

## Safety & Authority

Every component in this repository is classified by its impact on engine authority.

- 🔴 **DO NOT TOUCH**: Hard-coded engine logic. Modifications risk breaking the fundamental game loop.
- 🟡 **MODIFY WITH CARE**: Complex systems with multiple dependencies.
- 🟢 **SAFE TO MODIFY**: UI or stylistic adjustments.

---

# 🛡️ System Audit & Authority Log

This document tracks technical risks, engine authority violations, and significant architectural shifts.

## Current System Health: ✨ OPTIMIZED

_Last Full Audit: 2026-01-15_

### Authority Summary

- **Engine System**: 🟢 Healthy (Fully Documented)
- **AI Narration**: 🟢 Healthy (Fully Documented)
- **Persistence**: 🟢 Healthy (Fully Documented)
- **Entity System**: 🟢 Healthy (Fully Documented)
- **Scene System**: 🟢 Healthy (Fully Documented)
- **Lobby System**: 🟢 Healthy (Fully Documented)
- **Combat System**: 🟢 Healthy (Fully Documented)
- **Auth System**: 🟢 Healthy (Fully Documented)
- **UI System**: 🟢 Healthy (Fully Documented)

## Technical Debt & Risks

| Component         | Risk Level | Description                                                                                  | Status    |
| :---------------- | :--------- | :------------------------------------------------------------------------------------------- | :-------- |
| Concurrency       | 🔵 INFO    | Race conditions resolved in v4.6.2 via Firestore Transactions and Patch-Merge state updates. | RESOLVED  |
| Memory Trimming   | 🟡 MEDIUM  | Rumor Throttling (v4.6.2) implemented to prioritize high-confidence facts in context.        | MITIGATED |
| Signal Validation | 🔵 INFO    | AI Authority Leaks (stats/HP) neutralized via v4.6.2 Authoritative Clamping.                 | RESOLVED  |
| State Mutation    | 🔴 SEVERE  | Engine Config deletion bug (v4.6.7) resolved via immutable state updates.                    | RESOLVED  |
| AI Debugging      | 🔵 INFO    | AI Services Inspector (v4.7.3) reconstructed with Visual Flow Canvas & verified interaction. | RESOLVED  |

## Authority Violation Log

| Date       | File | Risk    | Violation Description                                                           | Resolution |
| :--------- | :--- | :------ | :------------------------------------------------------------------------------ | :--------- |
| 2026-01-12 | ALL  | 🔵 INFO | Initial documentation system setup. Establishing baseline authority boundaries. | COMPLETE   |

## Engine Invariants (The "Redline" Rules)

1. **Facts belong to the Engine.**
2. **Narration belongs to the AI.**
3. **The Engine never reads AI narration to determine state.**
4. **The Engine always precedes the AI in the execution loop.**

## 🔍 Automated Auditing

For comprehensive codebase reviews, use the [Audit Master Prompt](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/AUDIT_PROMPT.md). This prompt is optimized for catching engine authority violations and architectural conflicts.

---

# 🛠️ Core Systems

## Engine System

The Engine System is the "Brain" of DnD-AI-Realms. It enforces the rules of the game, manages state transitions, and serves as the ultimate authority on all mechanical outcomes.

### Purpose and Responsibilities

- **Rule Enforcement**: Calculates combat math, skill checks, and movement constraints.
- **State Management**: Orchestrates the transition between game phases (e.g., `PLAYER_INPUT` -> `RESOLUTION`).
- **Authority Hub (Engine Config)**: v4.6.3+ authoritative metadata layer defining field types, data sources (Engine vs AI), and AI permission levels. Supporting `isEntity` markers and `GenerationStrategy` (Set vs Custom Distribution).
- **Intent Evaluation**: v4.6.2 service that classifies player intent (Combat, Magic, Stealth) before mechanical resolution.
- **Diagnostic Layer**: v4.7.3 **AI Services Inspector** for isolated, sequential testing of AI chains with prompt-level control.Features a **Neural Infrastructure Canvas** with verified "Zoom-to-Cursor" interaction.
- **Deterministic Outcomes**: Ensures that for any given state and action, the engine produces a predictable result.
- **Auth Guard**: Blocks unauthorized state mutations requested by AI or external clients.
- **Atomic Locking**: Ensures only one active turn can modify a scene at a time via Firestore transactions.

### Authority Boundaries

- **Engine-Critical**: The Engine has EXCLUSIVE authority over `hp`, `stats`, `inventory`, `location`, and `dice results`.
- **AI Restricted**: AI can only propose changes via signals; the Engine must validate them against the current state.

### SAFETY CLASSIFICATION

Status: 🔴 DO NOT TOUCH
Authority Level: Engine-Critical
AI Influence: Forbidden
State Mutation: Yes
High Multiplayer Risk

---

## AI Narration System

The AI Narration System (Anti-Gravity) provides the voice and interpretive layer of the project. It translates raw engine results into immersive storytelling while being strictly prohibited from modifying game facts.

### Purpose and Responsibilities

- **Interpretive Description**: Narrates outcomes of engine-calculated actions (Combat, Skill Checks, Movement).
- **Intent Classification**: Analyzes player input in the `INTENT_EVALUATION` phase to help the engine decide which rule to apply.
- **Narrative Continuity**: Proposes `Memories` and `Narrative Anchors` to maintain context across a campaign.

### AI Involvement Rules

- **Allowed**: Creative descriptions, NPC dialogue, memory proposals (soft canon).
- **Forbidden**: Deciding HP changes, granting items without engine authorization, creating new locations without engine blessing.

### Detailed Documentation

- 📘 [AI Services Architecture](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/ai-services/README.md) - Deep dive into each micro-service (Scene Generator, Intent Classifier, etc.).

### SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: Allowed
State Mutation: No (Indirect via validated signals)

---

## Persistence System

The Persistence System manages the long-term storage of `GameState`, `Campaigns`, and `Lobbies` using Google Cloud Firestore.

### Purpose and Responsibilities

- **State Synchronization**: Real-time CRUD for active game states.
- **Atomic Operations**: v4.6.2 transition to `runTransaction`. Ensures multi-field updates (locks, entities, memories) are committed as a single atomic unit.
- **Save Management**: Creates and restores "Save Slots" (Autosaves and Manual saves).
- **Storage Gate**: The Persistence System is the final "sink" for the Engine's authority. Contains ZERO game logic.

### SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: Forbidden
State Mutation: Yes (Authoritative Storage)

---

## Entity System

Unified framework for all objects in the game world (Players, NPCs, Enemies, Items, etc.).

### Purpose and Responsibilities

- **Unified Registry**: Manages a flat map of all entities in the `GameState`.
- **Schema Enforcement**: Defines strict interfaces and AI authority via the **Engine Config**.
- **Reference Librarian Layer**: v4.6.3 system that separates schema definition (Config) from content blueprints (Reference DB).
- **Action Isolation**: Standalone `ACTION` entities that serve as reusable mechanical blueprints for items and enemies.
- **Entity Clamping**: v4.6.2 protection layer that authoritatively constrains AI-proposed stats to engine-safe ranges.
- **Procedural Generation**: Simulates the creation of new entities while prioritizing **Linking** to existing Reference DB templates.
- **Damage Type Entities**: v4.6.5 formalization of damage types as first-class entities with metadata (e.g., `isElemental`, `resistanceMultiplier`).
- **RESTRICTED FIELDS**: AI is strictly blocked from modifying `hp`, `stats`, or `ac`.

### SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Backend
AI Influence: Allowed (Proposals)
State Mutation: Yes

---

## Scene System

Manages the world's topology, navigation rules, and spatial logic.

### Purpose and Responsibilities

- **World Generation**: Procedurally generates a non-linear graph of scenes.
- **Navigation Management**: Validates transitions between connected scenes.
- **Turn Gating**: The Engine strictly enforces the 3-turn minimum stay in a scene.

### SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Engine
AI Influence: Allowed (Proposals)
State Mutation: Yes (Topology & Location)

---

## Combat System

Governs the transition from exploration to conflict using a stochastic "Dual-Dice" probability model.

### Purpose and Responsibilities

- **Conflict Triggering**: Calculates probability using `dangerRoll` vs `safetyRoll`.
- **Risk Assessment**: Analyzes player action text to increment scene danger levels.
- **Initiative Management**: Determines turn order based on DEX modifiers and d20 rolls.

### SAFETY CLASSIFICATION

Status: 🟡 MODIFY WITH CARE
Authority Level: Engine
AI Influence: Forbidden
State Mutation: Yes

---

## Lobby System

Manages the pre-game lifecycle where players gather and configure the campaign.

### Purpose and Responsibilities

- **Draft Management**: Tracks player character choices before they are committed.
- **State Compilation**: Transitions the session from `LOBBY` to `ACTIVE` game state.

### SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: Backend
AI Influence: Forbidden
State Mutation: Yes (Transient)

---

## Auth System

Manages user identification and session persistence.

### SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: UI
AI Influence: Forbidden
State Mutation: No (Identity only)

---

## UI System

Visual and interactive layer using Glassmorphism and Dark Mode.

### SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: UI
AI Influence: Allowed (Styling)
State Mutation: No (Read-only Projection)

---

# 📄 Key Pages

## Dashboard Page

The central hub for users to view active campaigns and create new ones.
Route Path: `/dashboard`

## Lobby Page

Where players prepare for a campaign, configure settings, and draft characters.
Route Path: `/campaign/[id]/lobby`

## Play Page (Game Session)

The primary interface for playing the game, orchestrating Engine and AI interactions.
Route Path: `/campaign/[id]/play`

## Join Page

Gateway for players invited to a campaign via a direct link.
Route Path: `/campaign/[id]/join`

---

# 📁 Source File Deep Dives

## stateMachine.ts

**Path**: `lib/game/stateMachine.ts`
Core orchestrator of the game's lifecycle. Ensures deterministic transitions through phases.

## entityHelpers.ts

**Path**: `lib/game/entityHelpers.ts`
Authoritative logic for managing `WorldEntity` objects. Contains the critical `applyAISignals` authority gate.

## sceneManager.ts

**Path**: `lib/game/sceneManager.ts`
Handles navigation through the world graph and validates movement intents.

## combatLogic.ts

**Path**: `lib/game/combatLogic.ts`
The "Mechanical Heart" for conflict initiation and initiative rolls.

## narratorService.ts

**Path**: `lib/llm/narratorService.ts`
High-level orchestrator for AI calls, signal extraction, and proposal validation.

## promptEngine.ts

**Path**: `lib/game/promptEngine.ts`
Builds the strict, deterministic context sent to the LLM. Enforces the "Constraint" model.

---

**End of Consolidated Documentation**
