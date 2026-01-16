import { NextRequest, NextResponse } from "next/server";
import * as GameDB from "@/lib/db/games";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const campaignId = searchParams.get("campaignId");

  if (!campaignId) {
    return NextResponse.json({ error: "Campaign ID required" }, { status: 400 });
  }

  try {
    const state = await GameDB.getGame(campaignId);
    if (!state) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    const sceneLocks = state.sceneLocks || {};
    
    // Format scene locks for display
    const locks = Object.entries(sceneLocks).map(([sceneId, lock]) => ({
      sceneId,
      sceneName: state.entities[sceneId]?.name || sceneId,
      isLocked: lock.isLocked,
      queueLength: lock.queue?.length || 0,
      queue: lock.queue || []
    }));

    return NextResponse.json({
      locks,
      stats: {
        total: locks.length,
        locked: locks.filter(l => l.isLocked).length,
        unlocked: locks.filter(l => !l.isLocked).length,
        totalQueued: locks.reduce((sum, l) => sum + l.queueLength, 0)
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
