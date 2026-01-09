import { NextResponse } from "next/server";
import { runVerificationPhase4 } from "@/lib/game/verificationPhase4";

export async function GET() {
  try {
    const results = await runVerificationPhase4();
    return NextResponse.json({ 
      phase: "Phase 4: Persistence & Save Integrity",
      results 
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message, stack: error.stack }, { status: 500 });
  }
}
