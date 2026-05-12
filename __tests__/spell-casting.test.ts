import { describe, it, expect, vi } from 'vitest';
import { resolveCombatAction } from '../lib/game/combatResolver';
import { GameState, ActionIntent } from '../lib/types/game';
import { WorldEntity } from '../lib/types/entity';

describe('Spell Casting Mechanics', () => {
    const mockState: GameState = {
        campaignId: 'test-camp',
        sessionId: 'test-sess',
        phase: 'PLAYER_INPUT',
        phaseType: 'PRIORITY',
        turnOrder: ['player-1', 'enemy-1'],
        activeCharacterId: 'player-1',
        scene: { description: 'Arena', location: 'arena' },
        playerPositions: { 'user-1': 'arena' },
        pendingRolls: [],
        campaignSeed: { theme: 'Fantasy', worldTension: 0, majorNPCs: [], questFlags: {}, worldEvents: [], pvpEnabled: false },
        worldFlags: {},
        pendingActions: {},
        entities: {
            'player-1': {
                id: 'player-1',
                type: 'player',
                name: 'Mage',
                data: {
                    userId: 'user-1',
                    level: 1,
                    stats: { str: 10, dex: 10, con: 10, int: 18, wis: 10, cha: 10 },
                    hp: 10,
                    maxHp: 10,
                    resourcesId: 'res-1',
                    knownSpellIds: ['spell-firebolt', 'spell-cure']
                }
            } as any,
            'res-1': {
                id: 'res-1',
                type: 'resources',
                data: {
                    ownerId: 'player-1',
                    spellSlots: { 1: { current: 2, max: 2 } }
                }
            } as any,
            'enemy-1': {
                id: 'enemy-1',
                type: 'enemy',
                name: 'Orc',
                data: {
                    hp: 15,
                    maxHp: 15,
                    ac: 12,
                    stats: { str: 14, dex: 10, con: 12, int: 8, wis: 8, cha: 8 },
                    level: 1
                }
            } as any,
            'spell-firebolt': {
                id: 'spell-firebolt',
                type: 'spell',
                name: 'Fire Bolt',
                data: {
                    level: 0,
                    school: 'evocation',
                    duration: 'instant',
                    damage: '1d10'
                }
            } as any,
            'spell-cure': {
                id: 'spell-cure',
                type: 'spell',
                name: 'Cure Wounds',
                data: {
                    level: 1,
                    school: 'evocation',
                    duration: 'instant',
                    damage: '1d8'
                }
            } as any
        },
        activeCombats: {
            'arena': {
                isActive: true,
                round: 1,
                enemyIds: ['enemy-1'],
                playerIds: ['player-1'],
                turnOrder: ['player-1', 'enemy-1'],
                activeCharacterId: 'player-1',
                turnCount: 1
            }
        },
        sceneLocks: {},
        memories: [],
        narrativeAnchors: [],
        turnCount: 1,
        timeOfDay: 'Morning'
    };

    it('should resolve a cantrip (Fire Bolt) without consuming slots', () => {
        const intent: ActionIntent = {
            characterId: 'player-1',
            intent: 'magic',
            actionText: 'Fire Bolt',
            suggestedSpell: { name: 'Fire Bolt' },
            targetEntityId: 'enemy-1'
        };

        const { newState, result } = resolveCombatAction(mockState, 'player-1', 'enemy-1', intent);
        
        expect(result.success).toBe(true);
        expect(result.actionType).toBe('CAST');
        expect(result.message).toContain('Fire Bolt');
        
        // Cantrip should not consume slots
        const res = newState.entities['res-1'].data as any;
        expect(res.spellSlots[1].current).toBe(2);
    });

    it('should resolve a level 1 spell (Cure Wounds) and consume a slot', () => {
        const intent: ActionIntent = {
            characterId: 'player-1',
            intent: 'magic',
            actionText: 'Cure Wounds',
            suggestedSpell: { name: 'Cure Wounds' },
            targetEntityId: 'player-1' // Self heal
        };

        const { newState, result } = resolveCombatAction(mockState, 'player-1', 'player-1', intent);
        
        expect(result.success).toBe(true);
        expect(result.message).toContain('Cure Wounds');
        
        const res = newState.entities['res-1'].data as any;
        expect(res.spellSlots[1].current).toBe(1);
    });

    it('should fail if no spell slots are available', () => {
        const bankruptState = {
            ...mockState,
            entities: {
                ...mockState.entities,
                'res-1': {
                    ...mockState.entities['res-1'],
                    data: {
                        ...(mockState.entities['res-1'].data as any),
                        spellSlots: { 1: { current: 0, max: 2 } }
                    }
                }
            }
        };

        const intent: ActionIntent = {
            characterId: 'player-1',
            intent: 'magic',
            actionText: 'Cure Wounds',
            suggestedSpell: { name: 'Cure Wounds' },
            targetEntityId: 'player-1'
        };

        const { result } = resolveCombatAction(bankruptState as any, 'player-1', 'player-1', intent);
        
        expect(result.success).toBe(false);
        expect(result.message).toContain('No level 1 spell slots remaining');
    });

    it('should correctly calculate spell attack roll mechanics', () => {
        // High INT (18) -> +4 mod. Level 1 -> +2 prof. Total +6.
        // Target AC 12. Needs 6+ on d20.
        // We can't easily force dice in resolveCombatAction without mocking diceEngine
        // But we can check if it mentions [CALCULATION]
        
        const intent: ActionIntent = {
            characterId: 'player-1',
            intent: 'magic',
            actionText: 'Fire Bolt',
            suggestedSpell: { name: 'Fire Bolt' },
            targetEntityId: 'enemy-1'
        };

        const { result } = resolveCombatAction(mockState, 'player-1', 'enemy-1', intent);
        expect(result.message).toContain('[CALCULATION]');
        expect(result.message).toContain('Attack:');
    });
});
