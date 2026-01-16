# Auth System

The Auth System manages user identification, session persistence, and access control for protected routes (e.g., Dashboard, Active Games).

## Purpose and Responsibilities

- **User Authentication**: Sign-in and Sign-up flows.
- **Session Management**: Maintaining the authenticated state across page refreshes.
- **Identity Provider**: Linking a `userId` to a `Character` within a campaign.

## Files Included

- [firebase.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/firebase.ts) - SDK initialization.
- `app/(auth)/sign-in/page.tsx` - User login interface.
- `app/(auth)/sign-up/page.tsx` - New account creation.

## Entry Points

- `/sign-in`: Primary entry for existing users.
- `/sign-up`: Primary entry for new users.

## Exit Points

- `userId`: The unique identifier used by the `Persistence System` to associate users with their characters.

## Authority Boundaries

- **Identity Authority**: The Auth system is the sole source of truth for "who" is playing.
- **Access Control**: Determines which campaigns a user is allowed to join or host.

## AI Involvement Rules

- **Forbidden**: AI has no interaction with authentication or user credentials.

## Failure Modes

- **SDK Timeout**: Failure to initialize Firebase on slow connections.
- **Session Expiry**: User being kicked from an active game if their token expires. (Mitigated by Next.js middleware or persistent SDK listeners).

---

## SAFETY CLASSIFICATION

Status: 🟢 SAFE TO MODIFY
Authority Level: UI
AI Influence: Forbidden
State Mutation: No (Identity only)
Multiplayer Risk: None

Rules:

- 🔴 ALWAYS ensure the `userId` passed to the `Lobby System` is verified and current.
