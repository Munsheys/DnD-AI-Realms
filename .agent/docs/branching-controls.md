# World Generation Branching Controls

## Overview

The World Architect now provides fine-grained control over how the scene graph branches and creates alternate paths. These controls work together to create varied and interesting world structures.

## Branching Parameters

### 1. **Branching Density** (0-100%)

- **What it does**: Controls the base chance that any scene node will spawn additional branch paths
- **Default**: 50%
- **Low values (0-30%)**: Linear, straightforward paths with few branches
- **Medium values (40-60%)**: Balanced mix of main path and side content
- **High values (70-100%)**: Highly branched, complex networks with many alternate routes

### 2. **Branch Decay Rate** (10-100%)

- **What it does**: Controls how quickly the branching chance decreases as you go deeper into nested branches
- **Default**: 70%
- **How it works**: Each level of branch depth multiplies the chance by this rate
  - Example: 50% base chance × 70% decay = 35% chance at depth 1, 24.5% at depth 2, etc.
- **Low values (10-40%)**: Branches die out quickly, creating shallow side paths
- **Medium values (50-70%)**: Balanced decay, allows moderate nesting
- **High values (80-100%)**: Branches persist deeply, creating complex nested structures

### 3. **Branch Multiplicity** (1-4)

- **What it does**: Maximum number of branch paths that can spawn from a single node
- **Default**: 2
- **Value 1**: Only one branch per node (simple forks)
- **Value 2-3**: Multiple branches possible (tree-like structure)
- **Value 4**: Maximum complexity (star-like branching)

### 4. **Max Branch Depth** (1-10)

- **What it does**: Hard limit on how many levels deep branches can nest
- **Default**: 3
- **Prevents**: Infinite recursion and overly complex structures
- **Works with**: Branch Decay Rate to control overall complexity

## How They Work Together

### Example Configurations

**Linear Campaign** (Few branches, simple structure):

- Branching Density: 20%
- Branch Decay Rate: 30%
- Branch Multiplicity: 1
- Max Branch Depth: 2

**Balanced Campaign** (Moderate exploration):

- Branching Density: 50%
- Branch Decay Rate: 70%
- Branch Multiplicity: 2
- Max Branch Depth: 3

**Open World** (Maximum exploration):

- Branching Density: 80%
- Branch Decay Rate: 90%
- Branch Multiplicity: 3-4
- Max Branch Depth: 5-7

## Mathematical Formula

For a node at branch depth `d`:

```
Actual Branch Chance = Base Density × (Decay Rate)^d
```

Example with 50% density and 70% decay:

- Depth 0 (main path): 50% × 1.0 = 50%
- Depth 1: 50% × 0.7 = 35%
- Depth 2: 50% × 0.49 = 24.5%
- Depth 3: 50% × 0.343 = 17.15%

## Tips

1. **Start Simple**: Begin with default values and adjust one parameter at a time
2. **Watch Total Nodes**: The stats at the top show how your changes affect graph size
3. **Use Seed**: Lock in a seed to compare different parameter combinations on the same base structure
4. **Decay vs Depth**: Use low decay for shallow-but-wide graphs, high decay for deep-but-narrow graphs
5. **Multiplicity Impact**: Increasing this has exponential effects when combined with high density

## Related Controls

- **Shortcut Chance**: Creates cross-connections between distant nodes (separate from branching)
- **Campaign Length**: Determines main path length (branches add to total node count)
