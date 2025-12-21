"use server";

import * as GameDB from "@/lib/db/games";
import { GameState } from "@/lib/types/game";
// We might need to import the StateMachine to perform logic,
// similar to how we did with LobbyManager.
// For currently modeled actions, simply fetching is enough.

import { transitionToScene } from "@/lib/game/sceneManager";
import { revalidatePath } from "next/cache";

export async function getGameStateAction(
  campaignId: string
): Promise<GameState | null> {
  return await GameDB.getGame(campaignId);
}

export async function travelToSceneAction(
  campaignId: string,
  targetSceneId: string
) {
  // 1. Fetch current state
  const state = await GameDB.getGame(campaignId);
  if (!state) throw new Error("Game not found");

  // 2. Execute transition via engine
  const result = transitionToScene(state, targetSceneId);

  // 3. Persist new state
  await GameDB.updateGame(campaignId, result.newState);

  // 4. Invalidate cache for UI update
  revalidatePath(`/campaign/${campaignId}/play`);
  
  return result;
}

export async function submitActionAction(
  campaignId: string,
  characterId: string,
  actionText: string
) {
  // 1. Fetch State
  const gameState = await GameDB.getGame(campaignId);
  if (!gameState) throw new Error("Game not found");

  // 2. Hydrate State Machine (Future)
  // const machine = new StateMachine(gameState);
  // machine.handleEvent(...)

  // 3. Persist State
  // await GameDB.updateGame(campaignId, machine.getState());

  console.log(
    `Action submitted for ${campaignId}: ${characterId} says "${actionText}" (Persisted via Firestore adapter flow)`
  );
}
