import { LobbyState, CampaignConfig, LobbyPlayer } from "@/lib/types/lobby";
import {
  CharacterOptions,
  createCharacter,
} from "@/lib/game/characterCreation";
import { createStateMachine, StateMachine } from "@/lib/game/stateMachine";
import { WorldEntity } from "@/lib/types/entity";
import { GameState, Character } from "@/lib/types/game";
import { generateSceneGraph } from "@/lib/game/graphGenerator";

/**
 * LobbyManager
 *
 * Acts as the 'Controller' for the pre-game phase.
 * Responsibilities:
 * 1. Managing the Lobby lifecycle (Create, Join, Update, Start)
 * 2. Compiling the 'Draft' state into a valid 'GameState'
 * 3. Preventing invalid transitions (e.g. starting without ready players)
 *
 * NOTE: In a real deployment, this would interact with a database.
 * For this mock/prototype phase, it operates on in-memory or passed structures.
 */
export class LobbyManager {
  private lobby: LobbyState;

  constructor(lobby: LobbyState) {
    this.lobby = lobby;
  }

  /**
   * Factory to create a clean lobby
   */
  static create(
    campaignId: string,
    hostUser: { id: string; username: string },
    config: CampaignConfig
  ): LobbyManager {
    const initialState: LobbyState = {
      campaignId,
      joinCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
      config,
      players: [
        {
          userId: hostUser.id,
          username: hostUser.username,
          isHost: true,
          isReady: false,
        },
      ],
      status: "OPEN",
      createdAt: Date.now(),
      validationErrors: [],
    };

    return new LobbyManager(initialState);
  }

  public getState(): LobbyState {
    return { ...this.lobby };
  }

  /**
   * Adds a player to the lobby
   */
  public join(user: { id: string; username: string }): void {
    if (this.lobby.status !== "OPEN") {
      throw new Error("Lobby is not open for joining");
    }
    if (this.lobby.players.find((p) => p.userId === user.id)) {
      return; // Already joined
    }
    if (this.lobby.players.length >= this.lobby.config.maxPlayers) {
      throw new Error("Lobby is full");
    }

    this.lobby.players.push({
      userId: user.id,
      username: user.username,
      isHost: false,
      isReady: false,
    });
  }

  /**
   * Updates a player's draft character
   */
  public updateDraft(userId: string, draft: CharacterOptions): void {
    const player = this.lobby.players.find((p) => p.userId === userId);
    if (!player) throw new Error("Player not found in lobby");

    // Basic validation could happen here
    player.draftCharacter = draft;

    // Reset ready status strictly on change to prevent "Bait and Switch"
    player.isReady = false;
  }

  /**
   * Updates the campaign configuration
   */
  public updateConfig(config: CampaignConfig): void {
    this.lobby.config = config;
  }

  /**
   * Toggles readiness
   */
  public setReady(userId: string, isReady: boolean): void {
    const player = this.lobby.players.find((p) => p.userId === userId);
    if (!player) throw new Error("Player not found");

    if (isReady && !player.draftCharacter) {
      throw new Error("Cannot be ready without a character draft");
    }

    player.isReady = isReady;
  }

  /**
   * Validates if the campaign can start
   */
  public canStart(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 1. Host must exist
    const host = this.lobby.players.find((p) => p.isHost);
    if (!host) errors.push("No host found");

    // 2. All connected players must be ready
    const unreadyPlayers = this.lobby.players.filter((p) => !p.isReady);
    if (unreadyPlayers.length > 0) {
      errors.push(`${unreadyPlayers.length} players are not ready`);
    }

    // 3. Must have at least one player
    if (this.lobby.players.length === 0) {
      errors.push("Lobby is empty");
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * THE COMPILER
   * Transitions Lobby -> GameState
   * - Freezes the Lobby
   * - Generates WorldEntities from Drafts
   * - Initializes the State Machine
   */
  public startGame(sessionId: string): StateMachine {
    const validation = this.canStart();
    if (!validation.valid) {
      throw new Error(`Cannot start campaign: ${validation.errors.join(", ")}`);
    }

    this.lobby.status = "LAUNCHING";

    // 1. Compile Entities
    const initialEntities: Record<string, WorldEntity> = {};
    const turnOrder: string[] = [];

    this.lobby.players.forEach((p) => {
      if (!p.draftCharacter) return; // Should be caught by validation

      // Generate the entity graph for this player
      const result = createCharacter(p.userId, p.draftCharacter);

      // Inject into the global registry
      initialEntities[result.playerEntity.id] = result.playerEntity;

      result.inventoryEntities.forEach((item) => {
        initialEntities[item.id] = item;
      });

      result.spellEntities.forEach((spell) => {
        initialEntities[spell.id] = spell;
      });

      turnOrder.push(result.playerEntity.id);
    });

    // 2. Generate Scene Graph
    const worldScenes = generateSceneGraph({
      theme: this.lobby.config.theme,
      difficulty: this.lobby.config.combatDifficulty === "STORY" ? "Story" : this.lobby.config.combatDifficulty === "DEADLY" ? "Hardcore" : "Balanced",
      campaignLength: "Medium", // Default length
      maxBranchDepth: 3,
      ...this.lobby.config.worldGenOptions,
    });

    // Merge into initialEntities
    Object.assign(initialEntities, worldScenes);

    // Identify the starting scene (first discovered MAIN_PATH scene)
    const startingSceneId = Object.keys(worldScenes).find(
      (id) =>
        (worldScenes[id].data as any).sceneType === "MAIN_PATH" &&
        (worldScenes[id].data as any).isDiscovered
    );

    // 3. Initialize State Machine
    const machine = createStateMachine(
      this.lobby.campaignId,
      sessionId,
      initialEntities
    );

    // 4. Hydrate Campaign Seed from Config
    const state = machine.getState();

    if (startingSceneId) {
      state.scene.location = startingSceneId;
      state.scene.description =
        (worldScenes[startingSceneId].data as any).description ||
        state.scene.description;
      
      // Initialize player positions
      state.playerPositions = {};
      this.lobby.players.forEach(p => {
        state.playerPositions[p.userId] = startingSceneId;
      });
    }

    state.campaignSeed = {
      theme: this.lobby.config.theme,
      worldTension: this.lobby.config.combatDifficulty === "DEADLY" ? 20 : 5,
      majorNPCs: [],
      questFlags: {},
      worldEvents: ["The party gathers in the lobby..."],
      pvpEnabled: false,
    };

    // Set initial turn order and combats
    state.turnOrder = turnOrder;
    state.activeCharacterId = turnOrder[0];
    state.activeCombats = {};

    // Force update the state with our seed data
    machine.overrideState(state);

    return machine;
  }
}
