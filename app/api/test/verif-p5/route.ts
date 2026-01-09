import { NextResponse } from "next/server";
import { runVerificationPhase5 } from "@/lib/game/verificationPhase5";

export async function GET() {
  const results = await runVerificationPhase5();
  return NextResponse.json({
    phase: "Phase 5: Memory & Shared Context System",
    results
  });
}
