import { NextResponse } from "next/server";
import { runEngineTests } from "@/lib/game/testEngine";

export async function GET() {
  try {
    const { results, diagnosticLogs } = await runEngineTests();
    const allSuccess = Object.values(results).every(r => r.success);
    
    return NextResponse.json({
      status: allSuccess ? "PASSED" : "FAILED",
      timestamp: new Date().toISOString(),
      diagnosticLogs,
      results
    });
  } catch (error: unknown) {
    const err = error as Error;
    return NextResponse.json({
      status: "ERROR",
      message: err.message,
      stack: err.stack
    }, { status: 500 });
  }
}
