
import { runVerificationPhase1 } from "./verificationPhase1";
import { runVerificationPhase2 } from "./verificationPhase2";
import { runVerificationPhase3 } from "./verificationPhase3";
import { runVerificationPhase4 } from "./verificationPhase4";
import { runVerificationPhase5 } from "./verificationPhase5";
import { runVerificationPhase6 } from "./verificationPhase6";
import { runVerificationPhase6_5 } from "./verificationPhase6_5";
import { runVerificationPhase6_6 } from "./verificationPhase6_6";
import { runVerificationPhase7 } from "./verificationPhase7";
import { runVerificationPhase8 } from "./verificationPhase8";
import { runVerificationPhase9 } from "./verificationPhase9";
import { runSystemValidation } from "./systemValidation";
import { runEngineTests } from "./testEngine";

async function runAll() {
  console.log("=== STARTING FULL VERIFICATION SUITE ===");
  const failures: string[] = [];
  const warnings: string[] = [];

  try {
    // Phase 1
    console.log("\n--- Phase 1 ---");
    const r1 = await runVerificationPhase1();
    r1.forEach(r => !r.success && failures.push(`Phase 1: ${r.name} - ${r.observed}`));

    // Phase 2
    console.log("\n--- Phase 2 ---");
    const r2 = await runVerificationPhase2();
    r2.forEach(r => !r.success && failures.push(`Phase 2: ${r.name} - ${r.observed}`));

    // Phase 3
    console.log("\n--- Phase 3 ---");
    const r3 = await runVerificationPhase3();
    r3.forEach(r => !r.success && failures.push(`Phase 3: ${r.name} - ${r.observed}`));

    // Phase 4
    console.log("\n--- Phase 4 ---");
    const r4 = await runVerificationPhase4();
    r4.forEach(r => !r.success && failures.push(`Phase 4: ${r.name} - ${r.observed}`));

    // Phase 5
    console.log("\n--- Phase 5 ---");
    const r5 = await runVerificationPhase5();
    r5.forEach(r => !r.success && failures.push(`Phase 5: ${r.name} - ${r.observed}`));

    // Phase 6
    console.log("\n--- Phase 6 ---");
    const r6 = await runVerificationPhase6();
    r6.forEach(r => !r.success && failures.push(`Phase 6: ${r.name} - ${r.observed}`));

    // Phase 6.5
    console.log("\n--- Phase 6.5 ---");
    const r65 = await runVerificationPhase6_5();
    r65.forEach(r => !r.success && failures.push(`Phase 6.5: ${r.name} - ${r.observed}`));

    // Phase 6.6
    console.log("\n--- Phase 6.6 ---");
    const r66 = await runVerificationPhase6_6();
    r66.forEach(r => !r.success && failures.push(`Phase 6.6: ${r.name} - ${r.observed}`));

    // Phase 7
    console.log("\n--- Phase 7 ---");
    const r7 = await runVerificationPhase7();
    r7.forEach(r => !r.success && failures.push(`Phase 7: ${r.name} - ${r.observed}`));

    // Phase 8
    console.log("\n--- Phase 8 ---");
    const r8 = await runVerificationPhase8();
    r8.forEach((r: any) => !r.success && failures.push(`Phase 8: ${r.name} - ${r.observed}`));

    // Phase 9
    console.log("\n--- Phase 9 ---");
    const r9 = await runVerificationPhase9();
    r9.forEach((r: any) => !r.success && failures.push(`Phase 9: ${r.name} - ${r.observed}`));

    // System Validation
    console.log("\n--- System Validation ---");
    const sysVal = await runSystemValidation();
    if (!sysVal.success) {
      Object.entries(sysVal.results).forEach(([k, v]) => {
        if (!v) failures.push(`System Validation: ${k} Failed`);
      });
    }

    // Engine Tests
    console.log("\n--- Engine Tests ---");
    const engineTests = await runEngineTests();
    Object.entries(engineTests.results).forEach(([k, v]) => {
      if (!v.success) failures.push(`Engine Test: ${k} - ${v.message}`);
    });

  } catch (error: any) {
    failures.push(`CRITICAL EXCEPTION: ${error.message}`);
    console.error(error);
  }

  console.log("\n=== SUMMARY ===");
  if (failures.length === 0) {
    console.log("✅ ALL TESTS PASSED");
  } else {
    console.log(`❌ ${failures.length} FAILURES FOUND:`);
    failures.forEach(f => console.log(`- ${f}`));
    process.exit(1);
  }
}

runAll();
