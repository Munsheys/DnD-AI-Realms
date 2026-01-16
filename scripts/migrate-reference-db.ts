
import fs from 'fs';
import path from 'path';
import { saveEngineConfig } from "@/lib/db/engineConfig";
import { DEFAULT_ENGINE_CONFIG } from "@/lib/types/engineConfig";
import { fetchFullReferenceDB, saveReferenceEntity } from "@/lib/db/reference";
import { createInventory } from "@/lib/game/entityHelpers";
import { BaseCharacterData, InventoryData } from "@/lib/types/entity";

// Helper to strip undefined values (Firestore rejects them)
function sanitize(obj: any): any {
  return JSON.parse(JSON.stringify(obj));
}

async function migrate_v4_8_2() {
  console.log("=== Starting Migration v4.8.2: Reference DB & Engine Config ===");

  const cleanConfig = sanitize(DEFAULT_ENGINE_CONFIG);

  // 1a. Update Local JSON Fallback (Critical if DB script fails)
  console.log("\n[1a] Syncing local lib/data/engine-gen-config.json...");
  try {
     const jsonPath = path.join(process.cwd(), "lib/data/engine-gen-config.json");
     fs.writeFileSync(jsonPath, JSON.stringify(cleanConfig, null, 2));
     console.log("✅ Local JSON config updated.");
  } catch (err) {
     console.error("⚠️ Failed to update local JSON:", err);
  }

  // 1b. Update Engine Config in DB
  console.log("\n[1b] Updating Engine Configuration in Firestore...");
  try {
    // Attempt save of full config
    await saveEngineConfig(cleanConfig);
    console.log("✅ Engine Config updated to latest schema (v" + DEFAULT_ENGINE_CONFIG.version + ")");
  } catch (error) {
    console.error("❌ Failed to update Engine Config in DB (Check .env vars):", error);
    // Don't exit, proceed to reference migration as it might work if read-only works?
    // Actually if save failed, likely write fails generally.
  }

  // 2. Migrate Reference Entities
  console.log("\n[2/2] Migrating Reference Entities (Inventory Structure)...");
  try {
    const db = await fetchFullReferenceDB();
    
    const relevantTypes = ["NPC", "ENEMY", "PLAYER"];
    const entitiesToMigrate: any[] = [];

    // Collect candidates
    relevantTypes.forEach(type => {
      // Access property dynamically based on type mapping from fetchFullReferenceDB
      // CommonReferenceDB keys match ReferenceEntityType for direct engine types
      const entities = (db as any)[type] || [];
      entities.forEach((entity: any) => {
        // Check if migration is needed (missing inventoryId)
        // AND check if they are "instances" that *should* have inventory
        // (Usually checking if they have 'data' which implies WorldEntity structure, 
        // OR checking root fields if they are ReferenceTemplates. 
        // Engine Authority Hub usually stores full Entity structure flat or nested?)
        
        // Let's assume Reference Entities stored as matching WorldEntity or equivalent Template structure.
        // Existing code suggests they are just bags of data.
        // If they have `inventory: string[]` (legacy) inside them, we migrate.
        // If they assume implicit inventory, we ensure they have inventoryId.

        // Check for legacy inventory array or missing inventoryId
        const hasLegacyInventory = Array.isArray(entity.inventory) || (entity.data && Array.isArray(entity.data.inventory));
        const missingId = !entity.inventoryId && (!entity.data || !entity.data.inventoryId);

        if (missingId) {
            entitiesToMigrate.push({ type, entity });
        }
      });
    });

    console.log(`Found ${entitiesToMigrate.length} entities requiring migration.`);

    let migratedCount = 0;
    for (const { type, entity } of entitiesToMigrate) {
      const entityName = entity.name || entity.id;
      console.log(`   Migrating [${type}] ${entityName}...`);

      // 2a. Determine Legacy Items
      // Some entities might store data at root (ReferenceTemplate) or in .data (WorldEntity style)
      // The Reference DB usually stores Templates (root fields), BUT `NPCArchetype` has specific fields.
      // However, for "Direct Engine Types" (NPC, ENEMY, PLAYER mapped to WorldEntity), they likely have .data or root fields matching WorldEntity.
      
      // We will support both: Root or .data wrapper
      const isWrapped = !!entity.data;
      const dataObj = isWrapped ? entity.data : entity;

      const legacyItems: string[] = Array.isArray(dataObj.inventory) ? dataObj.inventory : [];
      const entityId = entity.id;

      // 2b. Create Inventory Entity
      // We reuse the createInventory helper logic but adapted for Reference Template structure
      const inventoryId = `inv-ref-${entityId}`;
      
      const inventoryData: InventoryData = {
        ownerId: entityId,
        items: legacyItems, // Transfer items
        capacity: 100,
        currentWeight: 0
      };

      // Construct the Inventory Reference Entity
      // It must satisfy BaseReferenceTemplate + InventoryData (merged or wrapped?)
      // Reference Entities are stored flat in Firestore with `entityType`.
      // The `ReferenceTemplate` interfaces don't nesting usually.
      // But `createInventory` returns a WorldEntity.
      // We will create a flat object for the Reference DB.
      
      const inventoryEntity = {
        id: inventoryId,
        name: `${entityName}'s Inventory`,
        origin: "core", // Assuming core for reference db
        aiVisibility: { allowed: true, services: ["entityPopulator"] },
        ...inventoryData // Spread data properties to root for Reference Template style
      };

      // 2c. Update Character Entity
      // Add inventoryId, remove inventory array
      if (isWrapped) {
         entity.data.inventoryId = inventoryId;
         delete entity.data.inventory; // Cleanup
      } else {
         entity.inventoryId = inventoryId;
         delete entity.inventory;
      }

      // 2d. Save Both
      // Save Inventory
      await saveReferenceEntity("INVENTORY", sanitize(inventoryEntity));
      
      // Save Character Update
      await saveReferenceEntity(type, sanitize(entity));

      migratedCount++;
    }

    console.log(`✅ Successfully migrated ${migratedCount} entities.`);

  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  }

  console.log("\n=== Migration Complete ===");
  process.exit(0);
}

migrate_v4_8_2();
