# DnD-AI-Realms Living Documentation

Welcome to the authoritative documentation for the DnD-AI-Realms project. This system is maintained by the Living Documentation Authority Agent and serves as the single source of truth for the codebase architecture, engine authority, and system interactions.

## Project Vision

A deterministic D&D-style engine where AI serves as a "constrained narrator," interpreting engine results without ever gaining authority over game state or mechanics.

## Documentation Map

## 🗺️ Project Map

### 🛠️ Core Systems

- [Engine System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/engine.system.md) - State machine & game loop.
- [AI Narration System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/ai-narration.system.md) - LLM orchestration & signal gating.
- [Persistence System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/persistence.system.md) - DB & Save management.
- [Entity System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/entity.system.md) - Unified world objects.
- [Scene System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/scene.system.md) - World graph & navigation.
- [Combat System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/combat.system.md) - Risk assessment & encounters.
- [Lobby System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/lobby.system.md) - Pre-game & compilation.
- [Auth System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/auth.system.md) - Session & identity.
- [UI System](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/systems/ui.system.md) - Visual & interaction layer.

### 📄 Key Pages

- [Dashboard](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/pages/dashboard.page.md) - Campaign management.
- [Lobby](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/pages/lobby.page.md) - Pre-game configuration.
- [Play Screen](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/pages/play.page.md) - Primary game interaction.
- [Join Page](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/pages/join.page.md) - Invitation gateway.

### 📁 Source Files

- [stateMachine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/files/stateMachine.file.md)
- [entityHelpers.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/files/entityHelpers.file.md)
- [sceneManager.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/files/sceneManager.file.md)
- [combatLogic.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/files/combatLogic.file.md)
- [narratorService.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/files/narratorService.file.md)
- [promptEngine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/files/promptEngine.file.md)

### [Audit & Governance](file:///d:/Work/Personal/WebDev/dnd-web-game/docs/audit.md)

- Real-time log of risks, authority violations, and system updates.

---

## Safety & Authority

Every file in this repository is classified by its impact on engine authority.

- 🔴 **DO NOT TOUCH**: Hard-coded engine logic. Modifications risk breaking the fundamental game loop.
- 🟡 **MODIFY WITH CARE**: Complex systems with multiple dependencies.
- 🟢 **SAFE TO MODIFY**: UI or stylistic adjustments.

Refer to individual file documentation for detailed safety classifications.
