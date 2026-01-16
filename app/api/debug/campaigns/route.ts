import { NextRequest, NextResponse } from "next/server";
import * as GameDB from "@/lib/db/games";



export async function GET(req: NextRequest) {
  try {
    const allGames = await GameDB.getAllGames();
    
    const campaigns = allGames.map(game => ({
      id: game.campaignId,
      name: game.campaignSeed?.theme || "Unnamed Campaign",
      turnCount: game.turnCount || 0,
      phase: game.phase || "UNKNOWN",
      lastModified: game.entities?.[Object.keys(game.entities || {})[0]]?.lastModified || Date.now()
    }));

    // Sort by last modified (most recent first)
    campaigns.sort((a, b) => b.lastModified - a.lastModified);

    return NextResponse.json({ campaigns });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

