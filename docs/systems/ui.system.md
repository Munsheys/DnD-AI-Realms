# UI System

The UI System is the visual and interactive layer of the application. It uses a modern, premium design aesthetic (Glassmorphism, Dark Mode) to immerse the player in the game world while maintaining high functional clarity.

## Purpose and Responsibilities

- **Design System**: Provides consistent tokens (colors, spacing, typography) via TailwindCSS and `globals.css`.
- **Component Library**: Primitive UI elements like `Button`, `Dialog`, `Progress`, and `Tabs`.
- **Game Interaction**: Complex components like `SceneGraph`, `PlayerHud`, and `NarrativeDisplay` that react to the `GameState`.
- **Visual Feedback**: Real-time updates for health bars, turn transitions, and dice roll animations.

## Files Included

- [globals.css](file:///d:/Work/Personal/WebDev/dnd-web-game/app/globals.css) - Core design tokens and global styles.
- `components/ui/` - Shadcn/ui-based primitive components.
- `components/game/` - Domain-specific game interface elements.
- `components/layout/` - Shell and navigation structures.

## Entry Points

- `AppShell.tsx`: The main wrapper for all application pages.
- `GameSession.tsx`: The primary orchestrator for the play screen.

## Exit Points

- Player Actions: Dispatched via standard event handlers to API routes or Server Actions.

## Authority Boundaries

- **Observational Layer**: The UI should never "contain" game logic. It is a projection of the `GameState`.
- **Optimistic UI**: Rare cases where the UI predicts a state change (e.g., character movement), but it MUST reconcile with the Engine's truth.

## AI Involvement Rules

- **Allowed**: AI-generated images (SceneArt) can be displayed in the UI.
- **Narrative Rendering**: The UI is responsible for parsing AI narration into `[ACTION]` and `[RESOLUTION]` blocks for display.

## Failure Modes

- **Hydration Mismatch**: Next.js errors if server-side state differs from client-side state. (Mitigated by careful `useEffect` usage for client-only state).
- **Responsive Breakdown**: UI elements overlapping on small screens. (Mitigated by mobile-first Tailwind breakpoints).

---

## SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: UI
AI Influence: Allowed (Styling)
State Mutation: No (Read-only Projection)
Multiplayer Risk: None

Rules:

- 🔴 NEVER hardcode game logic into React components. Use the `lib/game/` systems.
- Maintain the "Premium Aesthetic" (Gradients, micro-animations, Inter/Outfit typography).
