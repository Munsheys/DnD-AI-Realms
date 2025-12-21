import { LobbyManager } from "./lobbyManager";

/**
 * In-memory store for active lobbies.
 * Lobbies are ephemeral and exist only in server RAM.
 * When a lobby starts, it creates a Campaign in the database.
 */
const globalForLobby = globalThis as unknown as {
  lobbyStore: Map<string, LobbyManager> | undefined;
};

export const LobbyStore =
  globalForLobby.lobbyStore ?? new Map<string, LobbyManager>();

if (process.env.NODE_ENV !== "production") {
  globalForLobby.lobbyStore = LobbyStore;
}

export default LobbyStore;
