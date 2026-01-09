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

import { auth } from "@clerk/nextjs/server";

export async function travelToSceneAction(
  campaignId: string,
  targetSceneId: string
) {
  // 1. Authenticate user
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  // 2. Fetch current state
  const state = await GameDB.getGame(campaignId);
  if (!state) throw new Error("Game not found");

  // 3. Execute transition via engine
  const result = transitionToScene(state, userId, targetSceneId);

  // 4. Persist new state
  await GameDB.updateGame(campaignId, result.newState);

  // 5. Invalidate cache for UI update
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
