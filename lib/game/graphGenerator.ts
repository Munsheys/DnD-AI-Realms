import { WorldEntity, LocationData } from "@/lib/types/entity";
import { Random } from "@/lib/utils/seed-random";

export interface GraphOptions {
  theme: string;
  difficulty: "Story" | "Balanced" | "Hardcore";
  campaignLength: "Short" | "Short-Medium" | "Medium" | "Long-Medium" | "Long";
  campaignLengthConfig?: Record<string, { base: number; var: number }>;
  maxBranchDepth: number;
  // Path Momentum (Continuation)
  branchContinueChance?: number;
  branchContinueDecay?: number;
  // Forking Logic (Branch Creation)
  mainPathBranchChance?: number;
  mainPathBranchDecay?: number;
  branchForkChance?: number;
  branchForkDecay?: number;
  // Spatial & Topology
  nodeSpacing?: number;
  distVariance?: number;
  nonlinearRotation?: boolean;
  mainPathNonlinear?: boolean;
  mainPathWobble?: number;
  avoidIntersections?: boolean;
  pathAvoidanceWidth?: number; // Distance nodes must keep from existing edges
  // World Fate
  globalTensionScale?: number;
  
  shortcutChance?: number;
  shortcutDecay?: number;
  shortcutMaxRange?: number;
  maxSprouts?: number;
  dangerScale?: number;
  sidePathRiskModifier?: number; // 0.5 = 50% safer, 1.5 = 50% more dangerous
  seed?: number;
}

/**
 * Generates a full scene graph for a campaign
 */
export function generateSceneGraph(options: GraphOptions): Record<string, WorldEntity> {
  const entities: Record<string, WorldEntity> = {};
  const { 
    campaignLength, 
    maxBranchDepth,
    branchContinueChance = 0.8,
    branchContinueDecay = 0.1,
    mainPathBranchChance = 0.4,
    mainPathBranchDecay = 0.1,
    branchForkChance = 0.2,
    branchForkDecay = 0.05,
    shortcutChance = 0.3,
    shortcutDecay = 0.1,
    shortcutMaxRange = 4,
    maxSprouts = 3,
    dangerScale = 1.0,
    sidePathRiskModifier = 1.0,
    // Spatial & Topology Defaults
    nodeSpacing = 120,
    distVariance = 0.2,
    nonlinearRotation = false,
    mainPathNonlinear = true,
    mainPathWobble = 0.5,
    avoidIntersections = false,
    pathAvoidanceWidth = 40, // Default path clearance
    globalTensionScale = 1.0,
    seed = Math.floor(Math.random() * 1000000)
  } = options;

  const rng = new Random(seed);
  const MAX_TOTAL_NODES = 120;
  const CANVAS_CENTER = 2500;
  
  // 0. Generate Areas (Thematic Regions)
  const areas: Record<string, WorldEntity> = {};
  const templates: Record<string, WorldEntity> = {};
  
  const areaThematics: Record<string, { themes: string[], descriptions: string[], tags: string[][] }> = {
    "Jungle": {
      themes: ["Ancient Ruins", "Hidden Grove", "Jagged Cliffs", "Tribal Settlement"],
      descriptions: ["Ancient stone covered in vines.", "A sun-dappled clearing.", "Dangerous cliffs overlooking the canopy.", "A small cluster of mud huts."],
      tags: [["ancient", "mysterious"], ["lush", "peaceful"], ["rugged", "wide-view"], ["social", "wild"]]
    },
    "Dungeon": {
      themes: ["Torture Chamber", "Grand Library", "Ritual Altar", "Collapsed Hall"],
      descriptions: ["Rusted chains hang from the ceiling.", "Shelves of rotting scrolls.", "A stone slab stained with dry blood.", "Rubble blocks the path."],
      tags: [["dark", "grim"], ["arcane", "dusty"], ["holy", "ominous"], ["ruined", "trapped"]]
    },
    "City": {
      themes: ["Busy Market", "Noble Estate", "Dockside Tavern", "Shady Alleyway"],
      descriptions: ["Crowds jostle between colorful stalls.", "White marble and manicured gardens.", "The smell of salt and ale.", "Dark corners and dripping pipes."],
      tags: [["social", "noisy"], ["wealthy", "guarded"], ["lively", "maritime"], ["urban", "crime"]]
    }
  };

  const areaThemes = Object.keys(areaThematics);
  const numAreas = 3 + (campaignLength === "Long" ? 2 : campaignLength === "Medium" ? 1 : 0);
  
  for (let i = 0; i < numAreas; i++) {
    const themeIdx = i % areaThemes.length;
    const themeName = areaThemes[themeIdx];
    const themeData = areaThematics[themeName];
    const areaId = `area-${i + 1}`;
    
    areas[areaId] = {
      id: areaId,
      type: "area",
      name: `${themeName} Region`,
      description: `A vast region characterized by its ${themeName.toLowerCase()} environment.`,
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        name: `${themeName} Region`,
        theme: themeName,
        description: `Coherent thematic region: ${themeName}`,
        sceneIds: [],
        connectedAreaIds: i > 0 ? [`area-${i}`] : [],
        isUnlocked: i === 0,
        themeTags: [themeName.toLowerCase()]
      } as any
    };
    
    if (i > 0) {
      (areas[`area-${i}`].data as any).connectedAreaIds.push(areaId);
    }

    // Generate 4 SceneTemplates per Area
    for (let t = 0; t < 4; t++) {
      const templateId = `${areaId}-template-${t + 1}`;
      templates[templateId] = {
        id: templateId,
        type: "sceneTemplate",
        name: themeData.themes[t],
        description: themeData.descriptions[t],
        createdAt: Date.now(),
        createdBy: "system",
        status: "active",
        persistence: "persistent",
        lastModified: Date.now(),
        data: {
          areaId,
          baseDescription: themeData.descriptions[t],
          possibleFeatures: themeData.tags[t],
          difficultyRange: { min: 1, max: 20 }
        } as any
      };
    }
  }

  // Track branch-level data
  const branchRegistry: Record<string, { totalForks: number; maxDepth: number }> = {};

  // Spatial Utilities
  const getDistance = (x1: number, y1: number, x2: number, y2: number) => {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
  };

  const distToSegment = (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => {
    const l2 = Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2);
    if (l2 === 0) return getDistance(px, py, x1, y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return getDistance(px, py, x1 + t * (x2 - x1), y1 + t * (y2 - y1));
  };

  const isIntersecting = (p1: {x:number, y:number}, p2: {x:number, y:number}, p3: {x:number, y:number}, p4: {x:number, y:number}) => {
    const det = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
    if (det === 0) return false;
    const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / det;
    const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / det;
    return t > 0.05 && t < 0.95 && u > 0.05 && u < 0.95; // Buffer to allow shared endpoints
  };

  const checkCollision = (newX: number, newY: number, parentId: string) => {
    const parentPos = (entities[parentId]?.data as LocationData);
    
    // 1. Node-Node Overlap
    for (const eid in entities) {
        if (entities[eid].type !== "location") continue;
        const data = entities[eid].data as LocationData;
        if (getDistance(newX, newY, data.x, data.y) < nodeSpacing) return true;
    }

    // 2. Node-Edge Proximity (Path "Width" Avoidance)
    if (pathAvoidanceWidth > 0) {
      for (const eid in entities) {
        if (entities[eid].type !== "location") continue;
        const data = entities[eid].data as LocationData;
        for (const neighborId of data.connectedLocationIds) {
          // Optimization: Only check each edge once (eid < neighborId)
          if (eid >= neighborId) continue;
          
          // Skip edges connected to the parent to allow proximity to the starting point
          if (eid === parentId || neighborId === parentId) continue;
          
          const neighbor = entities[neighborId]?.data as LocationData;
          if (!neighbor) continue;
          
          if (distToSegment(newX, newY, data.x, data.y, neighbor.x, neighbor.y) < pathAvoidanceWidth) return true;
        }
      }
    }

    // 3. Edge-Edge Intersection (Line Crossing)
    if (avoidIntersections && parentPos) {
        const p1 = { x: parentPos.x, y: parentPos.y };
        const p2 = { x: newX, y: newY };
        
        for (const eid in entities) {
            if (entities[eid].type !== "location") continue;
            const data = entities[eid].data as LocationData;
            for (const neighborId of data.connectedLocationIds) {
                const neighbor = entities[neighborId]?.data as LocationData;
                if (!neighbor) continue;
                if (isIntersecting(p1, p2, {x: data.x, y: data.y}, {x: neighbor.x, y: neighbor.y})) return true;
            }
        }
    }
    return false;
  };

  // ... (lengthMap logic stays the same)
  const defaultLengthMap = {
    "Short": { base: 10, var: 4 },
    "Short-Medium": { base: 20, var: 6 },
    "Medium": { base: 30, var: 8 },
    "Long-Medium": { base: 45, var: 10 },
    "Long": { base: 60, var: 12 }
  };

  const lengthMap = options.campaignLengthConfig || defaultLengthMap;
  const config = lengthMap[campaignLength] || defaultLengthMap["Medium"];
  const { base, var: variance } = config;
  const mainPathLength = rng.int(Math.max(1, base - variance), base + variance + 1);
  
  let nextId = 1;
  const genId = () => `loc-${nextId++}`;

  // 1. Generate Main Path (The Spine)
  const mainPathIds: string[] = [];

  for (let i = 0; i < mainPathLength; i++) {
    const sceneId = genId();
    
    // Depth-based danger logic with Tension Scale
    const baseDanger = (0.1 + (i / mainPathLength) * 0.4);
    const dangerLevel = Math.min(1.0, baseDanger * dangerScale * globalTensionScale);

    const areaIdx = Math.min(numAreas - 1, Math.floor((i / mainPathLength) * numAreas));
    const areaId = `area-${areaIdx + 1}`;
    
    // Pick a random template from this area
    const areaTemplates = Object.values(templates).filter(t => (t.data as any).areaId === areaId);
    const template = areaTemplates[rng.int(0, areaTemplates.length)];

    let newX: number, newY: number;

    if (i === 0) {
      // Starting node at "center-left"
      newX = CANVAS_CENTER - ((mainPathLength * nodeSpacing) / 4);
      newY = CANVAS_CENTER;
    } else {
      const prevId = mainPathIds[i - 1];
      const prevData = entities[prevId].data as LocationData;
      
      // Spatial Placement with Natural Variance
      // We want a general "Eastward" momentum (0 radians is East)
      // Wobble between -30 and +30 degrees if mainPathNonlinear is true
      const distance = nodeSpacing * (1 + (rng.next() * 2 - 1) * distVariance);
      const angle = mainPathNonlinear ? (rng.next() * mainPathWobble * 2 - mainPathWobble) : 0; 

      newX = prevData.x + Math.cos(angle) * distance;
      newY = prevData.y + Math.sin(angle) * distance;

      // Brute-force collision avoidance
      if (checkCollision(newX, newY, prevId)) {
        let placed = false;
        for (let attempt = 0; attempt < 15; attempt++) {
          // Try different angles but still generally forward
          const altAngle = (rng.next() * 2.0 - 1.0); // Wider angle but still forward-ish
          newX = prevData.x + Math.cos(altAngle) * distance;
          newY = prevData.y + Math.sin(altAngle) * distance;
          if (!checkCollision(newX, newY, prevId)) {
            placed = true;
            break;
          }
        }
        // If still blocked after 15 attempts, we just place it and hope for the best 
        // (to avoid breaking the main path chain)
      }
    }

    entities[sceneId] = {
      id: sceneId,
      type: "location",
      name: i === 0 ? "Entry Point" : template.name,
      description: i === 0 ? "The beginning of your journey." : template.description,
      createdAt: Date.now(),
      createdBy: "system",
      status: "active",
      persistence: "persistent",
      lastModified: Date.now(),
      data: {
        sceneType: "MAIN_PATH",
        pathDepth: i,
        branchTier: 0,
        branchDepth: 0,
        continuationAttempts: 0,
        branchForkAttempts: 0,
        x: newX,
        y: newY,
        turnCounter: 0,
        maxDifficultyReached: 0,
        startingDangerLevel: dangerLevel,
        dangerLevel: dangerLevel,
        difficultyRating: Math.round((i + 1) * dangerScale * globalTensionScale),
        isDiscovered: i === 0,
        features: i === 0 ? [] : (template.data as any).possibleFeatures,
        connectedLocationIds: [],
        childEntityIds: [],
        areaId,
        templateId: template?.id, // Link to template
        goal: {
          description: i === 0 ? "Explore the surroundings and find a way forward." : `Complete the objective in ${template.name}.`,
          status: "PENDING",
          requiredByEngine: i > 0
        }
      } as LocationData
    };

    (areas[areaId].data as any).sceneIds.push(sceneId);

    mainPathIds.push(sceneId);

    // Linear connections for the Spine as we go
    if (i > 0) {
      const currentScene = entities[sceneId].data as LocationData;
      const prevScene = entities[mainPathIds[i - 1]].data as LocationData;
      currentScene.connectedLocationIds.push(mainPathIds[i - 1]);
      prevScene.connectedLocationIds.push(sceneId);
    }
  }

  // 2. Momentum-Based Branching Logic
  const generateRecursiveBranch = (parentId: string, branchId?: string) => {
    const parentNode = entities[parentId];
    const parentData = parentNode.data as LocationData;
    const currentBranchId = branchId || `branch-${parentId}-${rng.int(0, 1000)}`;

    if (!branchRegistry[currentBranchId]) {
        branchRegistry[currentBranchId] = { totalForks: 0, maxDepth: 0 };
    }

    if (parentData.branchDepth >= maxBranchDepth || Object.keys(entities).length >= MAX_TOTAL_NODES) return;

    const isSpine = parentData.sceneType === "MAIN_PATH";

    // PHASE 1: PATH CONTINUATION (Forward Momentum)
    const contChance = isSpine ? 1.0 : branchContinueChance;
    const contDecay = isSpine ? 0 : branchContinueDecay;
    const pContinue = Math.max(0, contChance - (parentData.branchDepth * contDecay));

    if (isSpine || rng.chance(pContinue)) {
        if (!isSpine) {
            const newNodeId = genId();
            
            // Tension-Difficulty Scaling
            const branchDangerBonus = (parentData.branchDepth * 0.05) + (parentData.branchTier * 0.1);
            const danger = Math.min(1.0, (parentData.dangerLevel * sidePathRiskModifier + branchDangerBonus) * globalTensionScale);
            
            // Spatial Placement (Linear or Non-linear)
            const angle = nonlinearRotation ? (rng.next() * Math.PI * 2) : (parentData.y > CANVAS_CENTER ? 0.5 * Math.PI : -0.5 * Math.PI);
            const distance = nodeSpacing * (1 + (rng.next() * 2 - 1) * distVariance);
            
            let newX = parentData.x + Math.cos(angle) * distance;
            let newY = parentData.y + Math.sin(angle) * distance;

            // Simple brute-force collision avoidance (3 attempts)
            if (checkCollision(newX, newY, parentId)) {
                for (let attempt = 0; attempt < 12; attempt++) {
                    const altAngle = rng.next() * Math.PI * 2;
                    newX = parentData.x + Math.cos(altAngle) * distance;
                    newY = parentData.y + Math.sin(altAngle) * distance;
                    if (!checkCollision(newX, newY, parentId)) break;
                    if (attempt === 11) return; // Fail to place
                }
            }

            // Pick a random template from the parent's area
            const areaId = (entities[parentId].data as LocationData).areaId;
            const areaTemplates = Object.values(templates).filter(t => (t.data as any).areaId === areaId);
            const template = areaTemplates[rng.int(0, areaTemplates.length)];

            entities[newNodeId] = {
                id: newNodeId,
                type: "location",
                name: template.name,
                description: template.description,
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "persistent",
                lastModified: Date.now(),
                data: {
                    sceneType: "BRANCH",
                    pathDepth: parentData.pathDepth + 1,
                    branchId: currentBranchId,
                    branchTier: parentData.branchTier,
                    branchDepth: parentData.branchDepth + 1,
                    continuationAttempts: parentData.continuationAttempts + 1,
                    branchForkAttempts: 0,
                    x: newX,
                    y: newY,
                    turnCounter: 0,
                    maxDifficultyReached: 0,
                    startingDangerLevel: danger,
                    dangerLevel: danger,
                    difficultyRating: Math.max(1, Math.round(parentData.difficultyRating * sidePathRiskModifier * (1 + branchDangerBonus))),
                    isDiscovered: false,
                    features: (template.data as any).possibleFeatures,
                    connectedLocationIds: [parentId],
                    childEntityIds: [],
                    areaId,
                    templateId: template.id,
                    goal: {
                        description: `Complete the exploration of ${template.name}.`,
                        status: "PENDING",
                        requiredByEngine: true
                    }
                } as LocationData
            };
            if (areas[areaId]) {
                (areas[areaId].data as any).sceneIds.push(newNodeId);
            }
            parentData.connectedLocationIds.push(newNodeId);
            branchRegistry[currentBranchId].maxDepth = Math.max(branchRegistry[currentBranchId].maxDepth, parentData.branchDepth + 1);
            generateRecursiveBranch(newNodeId, currentBranchId);
        }
    }

    // PHASE 2: BRANCH FORKING (Side Sprouting)
    const attemptFork = () => {
        const forkChance = isSpine ? mainPathBranchChance : branchForkChance;
        const forkDecay = isSpine ? mainPathBranchDecay : branchForkDecay;
        const existingForks = isSpine ? parentData.branchForkAttempts : branchRegistry[currentBranchId].totalForks;
        const pFork = Math.max(0, forkChance - (existingForks * forkDecay));

        if (rng.chance(pFork)) {
            const newBranchId = `branch-${parentId}-${rng.int(0, 1000)}`;
            const newNodeId = genId();
            
            // Tension-Difficulty Scaling
            const branchDangerBonus = 0.1 * (parentData.branchTier + 1);
            const danger = Math.min(1.0, (parentData.dangerLevel * sidePathRiskModifier + branchDangerBonus) * globalTensionScale);

            const distance = nodeSpacing * (1 + (rng.next() * 2 - 1) * distVariance);
            let newX = 0, newY = 0;

            // Brute force placement for forks (wider search)
            let placed = false;
            for (let attempt = 0; attempt < 24; attempt++) {
                const angle = rng.next() * Math.PI * 2;
                newX = parentData.x + Math.cos(angle) * distance;
                newY = parentData.y + Math.sin(angle) * distance;
                if (!checkCollision(newX, newY, parentId)) {
                    placed = true;
                    break;
                }
            }
            if (!placed) return;

            // Pick a random template from the parent's area
            const areaId = (entities[parentId].data as LocationData).areaId;
            const areaTemplates = Object.values(templates).filter(t => (t.data as any).areaId === areaId);
            const template = areaTemplates[rng.int(0, areaTemplates.length)];

            entities[newNodeId] = {
                id: newNodeId,
                type: "location",
                name: template.name,
                description: template.description,
                createdAt: Date.now(),
                createdBy: "system",
                status: "active",
                persistence: "persistent",
                lastModified: Date.now(),
                data: {
                    sceneType: "BRANCH",
                    pathDepth: parentData.pathDepth + 1,
                    branchId: newBranchId,
                    branchTier: parentData.branchTier + 1,
                    branchDepth: 1,
                    continuationAttempts: 0,
                    branchForkAttempts: 0,
                    x: newX,
                    y: newY,
                    turnCounter: 0,
                    maxDifficultyReached: 0,
                    startingDangerLevel: danger,
                    dangerLevel: danger,
                    difficultyRating: Math.max(1, Math.round(parentData.difficultyRating * sidePathRiskModifier * (1 + branchDangerBonus))),
                    isDiscovered: false,
                    features: (template.data as any).possibleFeatures,
                    connectedLocationIds: [parentId],
                    childEntityIds: [],
                    areaId,
                    templateId: template.id,
                    goal: {
                        description: `Discover the secrets of ${template.name}.`,
                        status: "PENDING",
                        requiredByEngine: false
                    }
                } as LocationData
            };
            if (areas[areaId]) {
                (areas[areaId].data as any).sceneIds.push(newNodeId);
            }
            
            parentData.connectedLocationIds.push(newNodeId);
            parentData.branchForkAttempts++;
            if (!isSpine) branchRegistry[currentBranchId].totalForks++;

            generateRecursiveBranch(newNodeId, newBranchId);
            if (parentData.branchForkAttempts < maxSprouts) {
                attemptFork();
            }
        }
    };
    attemptFork();
  };

  // 3. Initiate Branching from Spine
  for (let i = 1; i < mainPathIds.length - 1; i++) {
    generateRecursiveBranch(mainPathIds[i]);
  }

  // 3. Shortcut Logic (Linear Decay + X-Path-Distance)
  const getNodesInRange = (startId: string, maxSteps: number): string[] => {
    const inRange: Set<string> = new Set();
    const queue: { id: string; dist: number }[] = [{ id: startId, dist: 0 }];
    const visited: Set<string> = new Set([startId]);

    while (queue.length > 0) {
        const { id, dist } = queue.shift()!;
        if (dist > 1) inRange.add(id); // dist > 1 to avoid immediate neighbors
        if (dist >= maxSteps) continue;

        const data = entities[id].data as LocationData;
        for (const neighborId of data.connectedLocationIds) {
            if (!visited.has(neighborId)) {
                visited.add(neighborId);
                queue.push({ id: neighborId, dist: dist + 1 });
            }
        }
    }
    return Array.from(inRange);
  };

  // Proper Seeded Fisher-Yates Shuffle for unbiased processing order
  const shuffledIds = Object.keys(entities);
  for (let i = shuffledIds.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
  }
  
  shuffledIds.forEach(id => {
    const nodeData = entities[id].data as LocationData;
    const baseConnections = nodeData.sceneType === "MAIN_PATH" ? 2 : 1;
    
    const attemptShortcut = () => {
        const currentShortcuts = Math.max(0, nodeData.connectedLocationIds.length - baseConnections);
        const pLink = Math.max(0, shortcutChance - (currentShortcuts * shortcutDecay));

        if (rng.chance(pLink)) {
            const potentialTargets = getNodesInRange(id, shortcutMaxRange).filter(tId => 
                !nodeData.connectedLocationIds.includes(tId)
            );

            if (potentialTargets.length > 0) {
                // Biased pick to break the "Spearhead" triangle and enforce Mesh Topology
                const targetId = rng.weightedPick(potentialTargets, (tId) => {
                    const tData = entities[tId].data as LocationData;
                    
                    // Spatial validation for the potential shortcut
                    const p1 = { x: nodeData.x, y: nodeData.y };
                    const p2 = { x: tData.x, y: tData.y };

                    // 1. Intersection Check
                    if (avoidIntersections) {
                        for (const eid in entities) {
                            const eData = entities[eid].data as LocationData;
                            for (const nId of eData.connectedLocationIds) {
                                if (eid >= nId) continue;
                                const nData = entities[nId].data as LocationData;
                                if (!nData) continue;
                                if (isIntersecting(p1, p2, {x: eData.x, y: eData.y}, {x: nData.x, y: nData.y})) return 0; // Invalid
                            }
                        }
                    }

                    // 2. Node Clearance Check
                    if (pathAvoidanceWidth > 0) {
                        for (const eid in entities) {
                            // Don't check the endpoints themselves
                            if (eid === id || eid === tId) continue;
                            const eData = entities[eid].data as LocationData;
                            if (distToSegment(eData.x, eData.y, p1.x, p1.y, p2.x, p2.y) < pathAvoidanceWidth) return 0; // Too close
                        }
                    }

                    let weight = 1.0;

                    // 1. Backward Bias (Strongest fix for leftward connectivity)
                    if (tData.pathDepth < nodeData.pathDepth) weight *= 5.0;

                    // 2. Lateral Bias (Encourages horizontal bridges/webbing at same depth)
                    if (Math.abs(tData.pathDepth - nodeData.pathDepth) <= 1) weight *= 3.0;

                    // 3. Branch Affinity (Reinforced zones of side-content)
                    if (nodeData.sceneType === "BRANCH" && tData.sceneType === "BRANCH") weight *= 4.0;

                    // 4. Spine Preservation (Avoid collapsing everything back to center)
                    if (nodeData.sceneType === "BRANCH" && tData.sceneType === "MAIN_PATH") weight *= 0.5;

                    return weight;
                });

                nodeData.connectedLocationIds.push(targetId);
                (entities[targetId].data as LocationData).connectedLocationIds.push(id);
                attemptShortcut(); // Multi-shortcut attempt
            }
        }
    };
    attemptShortcut();
  });

  // Merge areas and templates into entities
  Object.assign(entities, areas);
  Object.assign(entities, templates);

  return entities;
}

/**
 * Procedural growth: Adds a new scene dynamicly based on AI intent
 * Triggers on exploration actions when a path doesn't exist
 */
export function addDynamicScene(
    state: Record<string, WorldEntity>,
    parentId: string,
    templateId: string,
    edgeName?: string,
    rng: Random = new Random(Date.now())
): Record<string, WorldEntity> {
    const parent = state[parentId];
    if (!parent || parent.type !== "location") return state;
    
    const template = state[templateId];
    if (!template || template.type !== "sceneTemplate") return state;

    const parentData = parent.data as LocationData;
    const timestamp = Date.now();
    const newId = `loc-dyn-${timestamp}`;

    // Simple offset for placement
    const angle = rng.next() * Math.PI * 2;
    const distance = 120;
    const newX = parentData.x + Math.cos(angle) * distance;
    const newY = parentData.y + Math.sin(angle) * distance;

    const newScene: WorldEntity = {
        id: newId,
        type: "location",
        name: template.name,
        description: template.description,
        createdAt: timestamp,
        createdBy: "ai",
        status: "active",
        persistence: "persistent",
        lastModified: timestamp,
        data: {
            sceneType: "BRANCH",
            pathDepth: parentData.pathDepth + 1,
            branchId: `dyn-${parentId}`,
            branchTier: parentData.branchTier + 1,
            branchDepth: 1,
            x: newX,
            y: newY,
            turnCounter: 0,
            dangerLevel: parentData.dangerLevel,
            startingDangerLevel: parentData.dangerLevel,
            difficultyRating: parentData.difficultyRating,
            isDiscovered: true,
            features: (template.data as any).possibleFeatures,
            connectedLocationIds: [parentId],
            childEntityIds: [],
            areaId: (template.data as any).areaId,
            templateId,
            goal: { description: "Explore this new area.", status: "PENDING", requiredByEngine: false }
        } as any
    };

    const newState = { ...state, [newId]: newScene };
    (newState[parentId].data as LocationData).connectedLocationIds.push(newId);
    
    // Update Area index
    const areaId = (template.data as any).areaId;
    if (newState[areaId]) {
        (newState[areaId].data as any).sceneIds.push(newId);
    }

    return newState;
}
