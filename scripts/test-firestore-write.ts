import { saveEngineConfig } from "../lib/db/engineConfig";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

async function main() {
  console.log("Testing minimal Firestore write...");
  
  const minimalConfig: any = {
    configs: {},
    lastUpdated: Date.now()
  };

  try {
      await saveEngineConfig(minimalConfig);
      console.log("Minimal write success!");
      process.exit(0);
  } catch (e: any) {
      console.error("Minimal write failed:", e);
      process.exit(1);
  }
}

main();
