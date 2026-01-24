import { saveEngineConfig } from "../lib/db/engineConfig";
import { DEFAULT_ENGINE_CONFIG } from "../lib/types/engineConfig";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

async function main() {
  console.log("Syncing Engine Config from code to database...");
  
  // Use the exported constant
  const config = DEFAULT_ENGINE_CONFIG;
  
  // Mark update time
  config.lastUpdated = Date.now();

  // Firestore does not accept undefined, must be null or removed
  const sanitize = (obj: any): any => {
    return JSON.parse(JSON.stringify(obj, (key, value) => {
        return value === undefined ? null : value;
    }));
  };

  const sanitizedConfig = sanitize(config);
  
  const fs = require('fs');
  fs.writeFileSync('debug-config.json', JSON.stringify(sanitizedConfig, null, 2));
  console.log("Wrote debug-config.json");

  try {
      await saveEngineConfig(sanitizedConfig);
      console.log("Engine Config synced successfully!");
      process.exit(0);
  } catch (e: any) {
      console.error("Sync failed:", e);
      console.error(JSON.stringify(e, null, 2));
      process.exit(1);
  }
}
main().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});
