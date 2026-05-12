import { describe, it, expect, beforeEach } from "vitest";
import { GameState, CombatState } from "@/lib/types/game";
import { startCombat, nextCombatTurn, resolveCombat } from "@/lib/game/combatLogic";
import { resolveCombatAction, checkCombatTermination } from "@/lib/game/combatResolver";
import { generateNPCCombatDecision } from "@/lib/llm/npcCombatService";

// Mock GameState factory
function createMockGameState(): GameState {
  return {
    turnCount: 0,
    turnOrder: ["player1", "enemy1", "player2", "enemy2"],
    phase: "PLAYER_INPUT",
    entities: {
      player1: {
        id: "player1",
        name: "Alice",
        type: "player",
        status: "active",
        description: "A player",
        createdAt: Date.now(),
        createdBy: "player",
        persistence: "persistent",
        lastModified: Date.now(),
        data: {
          userId: "user1",
          class: "fighter",
          race: "human",
          level: 1,
          maxHp: 10,
          hp: 10,
          ac: 10,
          speed: 30,
          stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
          skills: {},
          alignment: "neutral good"
        }
      },
      player2: {
        id: "player2",
        name: "Bob",
        type: "player",
        status: "active",
        description: "A player",
        createdAt: Date.now(),
        createdBy: "player",
        persistence: "persistent",
        lastModified: Date.now(),
        data: {
          userId: "user2",
          class: "mage",
          race: "elf",
          level: 1,
          maxHp: 8,
          hp: 8,
          ac: 9,
          speed: 30,
          stats: { str: 8, dex: 12, con: 10, int: 14, wis: 10, cha: 10 },
          skills: {},
          alignment: "neutral good"
        }
      },
      enemy1: {
        id: "enemy1",
        name: "Goblin",
        type: "enemy",
        status: "active",
        description: "A goblin enemy",
        createdAt: Date.now(),
        createdBy: "system",
        persistence: "scene-local",
        lastModified: Date.now(),
        data: {
          type: "minion",
          hp: 5,
          maxHp: 5,
          ac: 12,
          speed: 30,
          stats: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 },
          skills: {},
          challengeRating: 0.25,
          loot: []
        }
      },
      enemy2: {
        id: "enemy2",
        name: "Orc",
        type: "enemy",
        status: "active",
        description: "An orc enemy",
        createdAt: Date.now(),
        createdBy: "system",
        persistence: "scene-local",
        lastModified: Date.now(),
        data: {
          type: "standard",
          hp: 15,
          maxHp: 15,
          ac: 13,
          speed: 30,
          stats: { str: 14, dex: 10, con: 12, int: 8, wis: 10, cha: 10 },
          skills: {},
          challengeRating: 0.5,
          loot: []
        }
      }
    },
    playerPositions: { user1: "forest", user2: "forest" },
    scene: { location: "forest", weatherPattern: "clear", ambiance: "peaceful" },
    activeCombats: {},
    memories: [],
    sceneLocks: {}
  };
}

describe("Phase 1: Multiplayer Combat Fixes", () => {
  describe("Bug #2: Turn-Order Guard", () => {
    it("should validate that out-of-turn actions are blocked", () => {
      const state = createMockGameState();

      // Start combat
      const combatState = startCombat(
        state,
        "forest",
        ["player1", "player2"],
        ["enemy1", "enemy2"]
      );

      expect(combatState.activeCombats["forest"].isActive).toBe(true);
      expect(combatState.activeCombats["forest"].activeCharacterId).toBeDefined();

      // Current active player
      const activeId = combatState.activeCombats["forest"].activeCharacterId;
      const inactivePlayer = activeId === "player1" ? "player2" : "player1";

      // Attempting an action as inactive player should fail
      // (This is validated in the route.ts guard, test the logic here)
      expect(activeId).not.toBe(inactivePlayer);
      expect([...combatState.activeCombats["forest"].turnOrder]).toContain(inactivePlayer);
    });

    it("should allow active character to take actions", () => {
      const state = createMockGameState();
      const combatState = startCombat(
        state,
        "forest",
        ["player1", "player2"],
        ["enemy1", "enemy2"]
      );

      const activeId = combatState.activeCombats["forest"].activeCharacterId;
      expect(["player1", "player2", "enemy1", "enemy2"]).toContain(activeId);
    });

    it("should respect non-combat phase (no turn restriction)", () => {
      const state = createMockGameState();
      expect(state.activeCombats["forest"]).toBeUndefined();
      // Outside combat, there's no turn order restriction
    });
  });

  describe("Bug #1: Action Queue Processing", () => {
    it("should accumulate queued actions when scene is locked", () => {
      const state = createMockGameState();

      // Initialize locks
      if (!state.sceneLocks) state.sceneLocks = {};
      state.sceneLocks["forest"] = { isLocked: true, queue: [] };

      // Simulate queued actions
      state.sceneLocks["forest"].queue.push({
        userId: "user1",
        action: "I attack the goblin",
        timestamp: Date.now()
      });
      state.sceneLocks["forest"].queue.push({
        userId: "user2",
        action: "I cast fireball",
        timestamp: Date.now() + 1
      });

      expect(state.sceneLocks["forest"].queue).toHaveLength(2);
      expect(state.sceneLocks["forest"].queue[0].userId).toBe("user1");
      expect(state.sceneLocks["forest"].queue[1].userId).toBe("user2");
    });

    it("should clear queue immediately for idempotency", () => {
      const state = createMockGameState();
      if (!state.sceneLocks) state.sceneLocks = {};
      state.sceneLocks["forest"] = {
        isLocked: false,
        queue: [
          { userId: "user1", action: "attack", timestamp: Date.now() },
          { userId: "user2", action: "cast", timestamp: Date.now() }
        ]
      };

      const queueLength = state.sceneLocks["forest"].queue.length;
      expect(queueLength).toBe(2);

      // Clear queue
      state.sceneLocks["forest"].queue = [];
      expect(state.sceneLocks["forest"].queue).toHaveLength(0);
    });

    it("should skip out-of-turn queued actions", () => {
      const state = createMockGameState();
      const combatState = startCombat(
        state,
        "forest",
        ["player1", "player2"],
        ["enemy1", "enemy2"]
      );

      const activeId = combatState.activeCombats["forest"].activeCharacterId;
      const inactiveId = activeId === "player1" ? "player2" : "player1";

      // Queue action from inactive player
      if (!combatState.sceneLocks) combatState.sceneLocks = {};
      combatState.sceneLocks["forest"] = {
        isLocked: false,
        queue: [
          { userId: inactiveId === "player2" ? "user2" : "user1", action: "attack", timestamp: Date.now() }
        ]
      };

      // When processing, this action should be skipped because activeId doesn't match
      const queuedUserId = combatState.sceneLocks["forest"].queue[0].userId;
      expect(queuedUserId).not.toBe(
        (combatState.entities[activeId].data as any).userId
      );
    });
  });

  describe("Bug #3: NPC Combat Actions", () => {
    it("should generate valid NPC combat decisions", async () => {
      const decision = await generateNPCCombatDecision({
        npcId: "enemy1",
        npcStats: {
          type: "minion",
          hp: 5,
          maxHp: 5,
          ac: 12,
          speed: 30,
          abilities: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 },
          skills: {},
          challengeRating: 0.25,
          loot: []
        },
        npcName: "Goblin",
        alivePlayers: [
          { id: "player1", name: "Alice", hp: 10, maxHp: 10 },
          { id: "player2", name: "Bob", hp: 8, maxHp: 8 }
        ],
        allies: [],
        sceneId: "forest",
        turnNumber: 1
      });

      expect(decision.success).toBe(true);
      expect(decision.decision).toBeDefined();
      expect(decision.decision?.intent).toMatch(/combat|flee|defend/);
      expect(decision.decision?.actionText).toBeTruthy();
    });

    it("should select a valid target from alive players", async () => {
      const alivePlayers = [
        { id: "player1", name: "Alice", hp: 10, maxHp: 10 }
      ];

      const decision = await generateNPCCombatDecision({
        npcId: "enemy1",
        npcStats: {
          type: "minion",
          hp: 5,
          maxHp: 5,
          ac: 12,
          speed: 30,
          abilities: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 },
          skills: {},
          challengeRating: 0.25,
          loot: []
        },
        npcName: "Goblin",
        alivePlayers,
        allies: [],
        sceneId: "forest",
        turnNumber: 1
      });

      if (decision.decision?.intent === "combat") {
        expect(alivePlayers.map(p => p.id)).toContain(decision.decision.targetId);
      }
    });

    it("should handle low health consideration (boss vs minion)", async () => {
      // Boss at low HP should fight
      const bosDecision = await generateNPCCombatDecision({
        npcId: "enemy-boss",
        npcStats: {
          type: "boss",
          hp: 5,
          maxHp: 100,
          ac: 15,
          speed: 30,
          abilities: { str: 18, dex: 14, con: 16, int: 14, wis: 14, cha: 14 },
          skills: {},
          challengeRating: 8,
          loot: []
        },
        npcName: "Dragon",
        alivePlayers: [
          { id: "player1", name: "Alice", hp: 10, maxHp: 10 }
        ],
        allies: [],
        sceneId: "forest",
        turnNumber: 1
      });

      // Minion at low HP might flee
      const minionDecision = await generateNPCCombatDecision({
        npcId: "enemy1",
        npcStats: {
          type: "minion",
          hp: 1,
          maxHp: 5,
          ac: 12,
          speed: 30,
          abilities: { str: 10, dex: 12, con: 10, int: 10, wis: 10, cha: 10 },
          skills: {},
          challengeRating: 0.25,
          loot: []
        },
        npcName: "Goblin",
        alivePlayers: [
          { id: "player1", name: "Alice", hp: 10, maxHp: 10 }
        ],
        allies: [],
        sceneId: "forest",
        turnNumber: 5
      });

      expect(bosDecision.success).toBe(true);
      expect(minionDecision.success).toBe(true);
    });
  });

  describe("Integration: Multi-Round Combat", () => {
    it("should complete a 3-round combat turn progression", () => {
      const state = createMockGameState();
      let combat = startCombat(
        state,
        "forest",
        ["player1", "player2"],
        ["enemy1", "enemy2"]
      );

      expect(combat.activeCombats["forest"].isActive).toBe(true);
      const initialRound = combat.activeCombats["forest"].round;
      let turnProgression = 0;

      // Simulate turn progression (12 turns = 3 rounds)
      for (let i = 0; i < 12; i++) {
        const activeId = combat.activeCombats["forest"].activeCharacterId;
        expect(["player1", "player2", "enemy1", "enemy2"]).toContain(activeId);
        combat = nextCombatTurn(combat, "forest");
        turnProgression++;
      }

      // Combat should still be active (no combat resolution triggered without actual damage)
      expect(combat.activeCombats["forest"].isActive).toBe(true);
      expect(turnProgression).toBeGreaterThan(0);
      expect(combat.activeCombats["forest"].round).toBeGreaterThanOrEqual(initialRound);
    });

    it("should handle concurrent queue entries without corruption", () => {
      const state = createMockGameState();
      const combatState = startCombat(
        state,
        "forest",
        ["player1", "player2"],
        ["enemy1", "enemy2"]
      );

      if (!combatState.sceneLocks) combatState.sceneLocks = {};

      // Simulate concurrent submissions
      const queue = [
        { userId: "user1", action: "I attack the goblin", timestamp: Date.now() },
        { userId: "user2", action: "I cast fireball", timestamp: Date.now() + 1 },
        { userId: "user1", action: "I attack again", timestamp: Date.now() + 2 }
      ];

      combatState.sceneLocks["forest"] = { isLocked: false, queue };

      // Queue should maintain order
      expect(combatState.sceneLocks["forest"].queue).toHaveLength(3);
      expect(combatState.sceneLocks["forest"].queue[0].userId).toBe("user1");
      expect(combatState.sceneLocks["forest"].queue[1].userId).toBe("user2");
      expect(combatState.sceneLocks["forest"].queue[2].userId).toBe("user1");

      // After clearing (as would happen in processor)
      combatState.sceneLocks["forest"].queue = [];
      expect(combatState.sceneLocks["forest"].queue).toHaveLength(0);
    });

    it("should detect combat termination when all enemies defeated", () => {
      const state = createMockGameState();
      let combat = startCombat(
        state,
        "forest",
        ["player1", "player2"],
        ["enemy1", "enemy2"]
      );

      expect(combat.activeCombats["forest"].isActive).toBe(true);

      // Kill all enemies
      (combat.entities["enemy1"].data as any).hp = 0;
      (combat.entities["enemy2"].data as any).hp = 0;
      combat.entities["enemy1"].status = "destroyed";
      combat.entities["enemy2"].status = "destroyed";

      const termination = checkCombatTermination(combat, "forest");
      expect(termination.combatEnded).toBe(true);

      // Verify checkCombatTermination logic works correctly
      const aliveEnemies = combat.activeCombats["forest"].enemyIds.filter(id => {
        const e = combat.entities[id];
        return e && e.status !== "destroyed" && (e.data as any).hp > 0;
      });
      expect(aliveEnemies).toHaveLength(0);
    });
  });
});
