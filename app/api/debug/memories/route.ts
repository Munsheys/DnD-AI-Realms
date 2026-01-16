import { NextRequest, NextResponse } from "next/server";
import * as GameDB from "@/lib/db/games";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const campaignId = searchParams.get("campaignId");
  const scope = searchParams.get("scope"); // "player" | "scene" | "global"

  if (!campaignId) {
    return NextResponse.json({ error: "Campaign ID required" }, { status: 400 });
  }

  try {
    const state = await GameDB.getGame(campaignId);
    if (!state) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    let memories = state.memories || [];

    // Filter by scope if specified
    if (scope) {
      memories = memories.filter(m => m.scope === scope);
    }

    // Separate active and suppressed
    const active = memories.filter(m => m.active);
    const suppressed = memories.filter(m => !m.active);

    return NextResponse.json({
      active,
      suppressed,
      stats: {
        total: memories.length,
        active: active.length,
        suppressed: suppressed.length,
        hardCanon: memories.filter(m => m.canon === "hard").length,
        softCanon: memories.filter(m => m.canon === "soft").length
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
