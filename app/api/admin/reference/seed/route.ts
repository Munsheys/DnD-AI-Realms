
import { NextResponse } from 'next/server';
import { saveReferenceEntity, clearAllReferenceEntities } from '@/lib/db/reference';
import { promises as fs } from 'fs';
import path from 'path';

const TYPE_MAP: Record<string, any> = {
  weapons: 'weapon',
  armor: 'armor',
  spells: 'spell',
  npcArchetypes: 'npcArchetype',
  enemyArchetypes: 'enemyArchetype',
  conditions: 'condition',
  actions: 'action',
  damageTypes: 'DAMAGE_TYPE',
  sceneTemplates: 'SCENE_TEMPLATE',
  campingSupplies: 'ITEM' // Camping supplies are ITEM entities
};

export async function POST() {
  try {
    // 1. Clear existing DB
    await clearAllReferenceEntities();
    
    const seedPath = path.join(process.cwd(), 'lib/data/reference-seeds.json');
    const fileContent = await fs.readFile(seedPath, 'utf-8');
    const SEED_DATA = JSON.parse(fileContent);

    let totalSeeded = 0;

    for (const [category, items] of Object.entries(SEED_DATA)) {
      const entityType = TYPE_MAP[category];
      
      if (!entityType) {
        console.warn(`Unknown category in seed data: ${category}`);
        continue;
      }

      if (Array.isArray(items)) {
        for (const item of items) {
          await saveReferenceEntity(entityType, item as any);
          totalSeeded++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      count: totalSeeded,
      message: `Successfully seeded ${totalSeeded} entities from JSON`
    });

  } catch (error: any) {
    console.error('Seed error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
