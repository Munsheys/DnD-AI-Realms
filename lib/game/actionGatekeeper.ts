import { ActionIntent, GameState } from "@/lib/types/game";
import { rollDice } from "./diceEngine";

export interface GatekeeperDecision {
    requiresRoll: boolean;
    reason: string;
    suggestedDC?: number;
    skillAbility?: string; // e.g. "Stealth (Dexterity)"
    autoSuccess?: boolean;
    autoFailure?: boolean;
}

export interface ActionEconomyResult {
    allowedIntents: ActionIntent[];
    blockedIntents: { intent: ActionIntent; reason: string }[];
    remainingResources: {
        actions: number;
        bonusActions: number;
        movement: number;
    };
}

/**
 * Action Economy Evaluator
 * Enforces D&D 5e resource constraints on a sequence of granular intents.
 * Flavor actions (e.g. "wink", "taunt") are free and don't count towards the limit.
 */
export function evaluateActionEconomy(
    intents: ActionIntent[],
    gameState: GameState,
    characterId: string
): ActionEconomyResult {
    // Standard D&D 5e resources per turn
    // TODO: Pull these from character stats (e.g. Action Surge, Cunning Action)
    let actionsAvailable = 1;
    let bonusActionsAvailable = 1;
    let movementAvailable = 1; // Used/Not Used abstraction for now

    const allowed: ActionIntent[] = [];
    const blocked: { intent: ActionIntent; reason: string }[] = [];

    for (const intent of intents) {
        if (intent.isFlavor) {
            allowed.push(intent);
            continue;
        }

        // Mechanical Action Gating
        if (intent.intent === "combat" || intent.intent === "magic") {
            if (actionsAvailable > 0) {
                actionsAvailable--;
                allowed.push(intent);
            } else if (bonusActionsAvailable > 0) {
                // Secondary mechanical attempt consumes bonus action
                bonusActionsAvailable--;
                allowed.push(intent);
            } else {
                blocked.push({ 
                    intent, 
                    reason: "Action economy exhausted. You cannot perform another mechanical action this turn." 
                });
            }
        } else if (intent.intent === "movement") {
            if (movementAvailable > 0) {
                movementAvailable--;
                allowed.push(intent);
            } else {
                blocked.push({ intent, reason: "Movement already exhausted for this action sequence." });
            }
        } else {
            // Social/Exploration that requires mechanical resolution (e.g. Lockpicking)
            if (actionsAvailable > 0) {
                actionsAvailable--;
                allowed.push(intent);
            } else {
                blocked.push({ intent, reason: "Primary action resource already consumed." });
            }
        }
    }

    return {
        allowedIntents: allowed,
        blockedIntents: blocked,
        remainingResources: { 
            actions: actionsAvailable, 
            bonusActions: bonusActionsAvailable, 
            movement: movementAvailable 
        }
    };
}

/**
 * Action Gatekeeper: The logical bridge between AI Intent and Engine Mechanics.
 * Decides if an action requires a roll, is an automatic success, or is impossible.
 */
export function evaluateActionNecessity(
    intent: ActionIntent,
    gameState: GameState
): GatekeeperDecision {
    if (intent.isFlavor) {
        return {
            requiresRoll: false,
            reason: "Purely narrative/flavor action.",
            autoSuccess: true
        };
    }

    const { intent: intentType, actionText } = intent;
    const lowerAction = actionText.toLowerCase();

    // 1. Combat Intent: Usually requires attack rolls, unless it's a guaranteed effect
    if (intentType === "combat") {
        if (lowerAction.includes("attack") || lowerAction.includes("hit") || lowerAction.includes("strike")) {
            return {
                requiresRoll: true,
                reason: "Standard combat attack requires a hit roll against AC.",
                skillAbility: "Attack Roll"
            };
        }
        return {
            requiresRoll: true,
            reason: "Combat actions typically require mechanical resolution.",
            skillAbility: "Combat Check"
        };
    }

    // 2. Social Intent: Requires rolls for persuasion/deception/intimidation unless trivial
    if (intentType === "social") {
        if (lowerAction.includes("say hello") || lowerAction.includes("nod") || lowerAction.includes("introduce")) {
            return {
                requiresRoll: false,
                reason: "Simple social pleasantries do not require a roll.",
                autoSuccess: true
            };
        }
        return {
            requiresRoll: true,
            reason: "Influencing an NPC's behavior requires a social check.",
            suggestedDC: 12, // Default DC
            skillAbility: "Persuasion (Charisma)"
        };
    }

    // 3. Stealth/Exploration: Context dependent
    if (intentType === "stealth") {
        return {
            requiresRoll: true,
            reason: "Moving quietly while enemies are nearby requires a Stealth check.",
            suggestedDC: 10 + Math.floor(Math.random() * 8), // Dynamic DC range
            skillAbility: "Stealth (Dexterity)"
        };
    }

    if (intentType === "exploration") {
        if (lowerAction.includes("look around") || lowerAction.includes("observe")) {
            return {
                requiresRoll: true,
                reason: "Searching for hidden details requires a Perception check.",
                suggestedDC: 10,
                skillAbility: "Perception (Wisdom)"
            };
        }
        return {
            requiresRoll: false,
            reason: "Simple movement or exploration of safe areas is auto-summarized.",
            autoSuccess: true
        };
    }

    // Default: Auto-allow simple roleplay/flavor
    return {
        requiresRoll: false,
        reason: "Generic narrative action with no mechanical conflict.",
        autoSuccess: true
    };
}
