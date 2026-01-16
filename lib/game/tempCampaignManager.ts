// Authoritative manager for ephemeral sandbox campaigns
import { GameState } from "@/lib/types/game";
import { v4 as uuidv4 } from "uuid";

// In-memory store for ephemeral campaigns
// In a real seamless cluster this would be Redis with TTL
const tempCampaigns = new Map<string, GameState>();

const EXPIRATION_MS = 24 * 60 * 60 * 1000; // 24 hours

interface TempCampaignMeta {
    state: GameState;
    createdAt: number;
    lastAccessed: number;
}

const campaignMeta = new Map<string, TempCampaignMeta>();

export const TempCampaignManager = {
    create(baseState?: Partial<GameState>): GameState {
        const id = `sandbox-${uuidv4()}`;
        const newState: GameState = {
            id,
            activeCharacterId: "player-1",
            turnOrder: ["player-1"],
            entities: {},
            scene: {
                id: "start",
                name: "Loading...",
                description: "", // Empty to trigger generation
                location: "void" // DEPRECATED: Retained for compat
                // exits: [] // Removed or adapted if needed by GameState
            },
            phase: "NARRATION", // Fixed case
            phaseType: "SIMULTANEOUS", // Added required field
            turnCount: 1,
            timeOfDay: "Morning",
            campaignSeed: {
                theme: "Fantasy",
                worldTension: 0,
                majorNPCs: [],
                questFlags: {},
                worldEvents: [],
                pvpEnabled: false
            },
            pendingRolls: [],
            mode: "SANDBOX_BOOTSTRAP",
            playerPositions: {},
            memories: [],
            narrativeAnchors: [],
            activeCombats: {},
            worldFlags: {},
            pendingActions: {},
            sceneLocks: {},
            ...baseState,
            campaignId: id, // Explicitly set campaignId for GameState compat
            sessionId: "session-" + id
        } as GameState; // Cast to avoid partial mismatch if optional fields overlap

        campaignMeta.set(id, {
            state: newState,
            createdAt: Date.now(),
            lastAccessed: Date.now()
        });
        
        return newState;
    },

    get(id: string): GameState | undefined {
        const meta = campaignMeta.get(id);
        if (meta) {
            meta.lastAccessed = Date.now();
            return meta.state;
        }
        return undefined;
    },

    update(id: string, partial: Partial<GameState>) {
        const meta = campaignMeta.get(id);
        if (meta) {
            meta.state = { ...meta.state, ...partial };
            meta.lastAccessed = Date.now();
        }
    },

    destroy(id: string) {
        campaignMeta.delete(id);
    },

    // Cleanup for maintenance
    prune() {
        const now = Date.now();
        for (const [id, meta] of campaignMeta.entries()) {
            if (now - meta.lastAccessed > EXPIRATION_MS) {
                campaignMeta.delete(id);
            }
        }
    }
};
