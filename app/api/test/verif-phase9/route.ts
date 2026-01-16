import { NextResponse } from "next/server";
import { verifyPhase9 } from "@/lib/game/verificationPhase9";

export async function GET() {
  try {
    const results = await verifyPhase9();
    return NextResponse.json({ 
      success: true, 
      results 
    });
  } catch (error: any) {
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
}
