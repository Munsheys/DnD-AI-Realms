import { NextResponse } from "next/server";
import { runVerificationPhase3 } from "@/lib/game/verificationPhase3";

export async function GET() {
  try {
    const results = await runVerificationPhase3();
    return NextResponse.json({ 
      phase: "Phase 3: AI Narration, Multiplayer Consistency & State Integrity",
      results 
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
