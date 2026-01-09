import { NextResponse } from "next/server";
import { runVerificationPhase6 } from "@/lib/game/verificationPhase6";

export async function GET() {
  const results = await runVerificationPhase6();
  const allSuccess = results.every(r => r.success);
  
  return NextResponse.json({
    phase: 6,
    version: "1.0.1", // Increment to verify reload
    success: allSuccess,
    results
  });
}
