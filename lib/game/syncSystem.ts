import { GameState, GroupActionRequest } from "@/lib/types/game";
import { isPlayerEntity } from "@/lib/types/entity";

/**
 * Checks if a group of players are eligible to perform a synchronized action together.
 * Eligibility: 
 * - Contiguous in the turn order (no enemies or non-participating players between them).
 * - Or current phase is SIMULTANEOUS (non-combat).
 */
export function validateSyncEligibility(
    state: GameState,
    proposingPlayerId: string,
    targetPlayerIds: string[]
): { eligible: boolean; ineligibleIds?: string[]; reason?: string } {
    if (state.phaseType === "SIMULTANEOUS") {
        return { eligible: true };
    }

    // In PRIORITY (combat), we check turn order contiguity
    const activeCombat = Object.values(state.activeCombats).find(c => c.isActive && c.turnOrder.includes(proposingPlayerId));
    if (!activeCombat) {
        return { eligible: true }; // Likely a transition or setup phase
    }

    const order = activeCombat.turnOrder;
    const allInvolved = [proposingPlayerId, ...targetPlayerIds];
    
    // Find relevant range
    const indices = allInvolved.map(id => order.indexOf(id)).sort((a, b) => a - b);
    const min = indices[0];
    const max = indices[indices.length - 1];

    // Check if any non-involved entity exists between the mentioned players
    const ineligibleIds: string[] = [];
    for (let i = min; i <= max; i++) {
        if (!allInvolved.includes(order[i])) {
            ineligibleIds.push(order[i]);
        }
    }

    if (ineligibleIds.length > 0) {
        return {
            eligible: false,
            ineligibleIds,
            reason: `Turn interruption by: ${ineligibleIds.map(id => state.entities[id]?.name || "Unknown").join(", ")}`
        };
    }

    return { eligible: true };
}

/**
 * Initiates a new group action request
 */
export function createGroupActionRequest(
    state: GameState,
    proposerId: string,
    targets: string[],
    actionText: string
): GameState {
    const request: GroupActionRequest = {
        id: `sync-${Date.now()}`,
        proposingPlayerId: proposerId,
        targetPlayerIds: targets,
        acceptedPlayerIds: [proposerId], // Proposer implicitly accepts
        actionText,
        expiresAt: Date.now() + 60000 // 1 minute expiration
    };

    return {
        ...state,
        phase: "GROUP_SYNC",
        groupAction: request
    };
}

/**
 * Processes a player's response to a group action
 * If unanimous -> proceed. If any decline -> fail.
 */
export function resolveSyncResponse(
    state: GameState,
    playerId: string,
    accepted: boolean
): { newState: GameState; resolved: boolean; success: boolean } {
    if (!state.groupAction) return { newState: state, resolved: false, success: false };

    // If anyone declines, the whole thing is off (Unanimous Policy)
    if (!accepted) {
        console.log(`[SYNC] Group action REJECTED by ${playerId}`);
        return {
            newState: { 
                ...state, 
                phase: "PLAYER_INPUT", // Revert
                groupAction: undefined 
            },
            resolved: true,
            success: false
        };
    }

    // Add to accepted list
    const updatedAccepted = [...state.groupAction.acceptedPlayerIds];
    if (!updatedAccepted.includes(playerId)) {
        updatedAccepted.push(playerId);
    }

    const allHaveAccepted = state.groupAction.targetPlayerIds.every(id => updatedAccepted.includes(id)) && 
                           updatedAccepted.includes(state.groupAction.proposingPlayerId);

    if (allHaveAccepted) {
         console.log(`[SYNC] Group action APPROVED unanimously.`);
         return {
             newState: {
                 ...state,
                 phase: "RESOLUTION", // Proceed to resolve the maneuver
                 groupAction: undefined
             },
             resolved: true,
             success: true
         };
    }

    // Still waiting
    return {
        newState: {
            ...state,
            groupAction: {
                ...state.groupAction,
                acceptedPlayerIds: updatedAccepted
            }
        },
        resolved: false,
        success: false
    };
}
