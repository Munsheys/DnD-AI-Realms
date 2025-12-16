"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  WorldEntity,
  EntityType,
  isItemEntity,
  isNPCEntity,
  isEnemyEntity,
  isLocationEntity,
  isEffectEntity,
  isQuestEntity,
  isSpellEntity,
} from "@/lib/types/entity";

export default function EntityTestPage() {
  const [entities, setEntities] = useState<Record<string, WorldEntity>>({});
  const [selectedType, setSelectedType] = useState<EntityType>("item");
  const [context, setContext] = useState("");
  const [narration, setNarration] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Generate entity via API
  const generateEntity = async (type: EntityType, ctx: string) => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/entity/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: type,
          context: ctx,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // Add entities to registry
        const newEntities = { ...entities };
        data.entities.forEach((entity: WorldEntity) => {
          newEntities[entity.id] = entity;
        });
        setEntities(newEntities);
        setNarration(data.narration);
      } else {
        setNarration(`Error: ${data.error}`);
      }
    } catch (error) {
      setNarration(`Network error: ${error}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Scenario buttons
  const runScenario = async (scenario: string) => {
    switch (scenario) {
      case "dungeon_loot":
        await generateEntity("item", "dark dungeon");
        break;
      case "tavern_npcs":
        await generateEntity("npc", "friendly tavern");
        break;
      case "combat_encounter":
        await generateEntity("enemy", "dark dungeon");
        break;
      case "quest_chain":
        await generateEntity("quest", "rescue mission");
        break;
    }
  };

  // Get entity type color
  const getTypeColor = (type: EntityType) => {
    switch (type) {
      case "item":
        return "bg-blue-600";
      case "npc":
        return "bg-green-600";
      case "enemy":
        return "bg-red-600";
      case "location":
        return "bg-purple-600";
      case "effect":
        return "bg-yellow-600";
      case "quest":
        return "bg-orange-600";
      case "spell":
        return "bg-cyan-600";
    }
  };

  // Get entity type icon
  const getTypeIcon = (type: EntityType) => {
    switch (type) {
      case "item":
        return "⚔️";
      case "npc":
        return "👤";
      case "enemy":
        return "💀";
      case "location":
        return "🗺️";
      case "effect":
        return "✨";
      case "quest":
        return "📜";
      case "spell":
        return "🔮";
    }
  };

  const entityList = Object.values(entities);

  return (
    <div className="min-h-screen bg-slate-950 text-white p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-3xl text-indigo-300">
              🧪 Entity System Test Lab
            </CardTitle>
            <p className="text-slate-200 text-sm">
              Test entity generation and storage. All entities are stored in
              component state only.
            </p>
          </CardHeader>
        </Card>

        {/* Controls */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-xl">Generate Entity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Entity Type Selection */}
            <div className="space-y-2">
              <label className="text-sm text-slate-200 font-semibold">
                Entity Type
              </label>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                {(
                  [
                    "item",
                    "npc",
                    "enemy",
                    "location",
                    "effect",
                    "quest",
                    "spell",
                  ] as EntityType[]
                ).map((type) => (
                  <Button
                    key={type}
                    onClick={() => setSelectedType(type)}
                    variant={selectedType === type ? "default" : "outline"}
                    className={
                      selectedType === type
                        ? getTypeColor(type)
                        : "border-slate-700"
                    }
                  >
                    {getTypeIcon(type)} {type.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>

            {/* Context Input */}
            <div className="space-y-2">
              <label className="text-sm text-slate-200 font-semibold">
                Context (e.g., "dark dungeon", "friendly tavern")
              </label>
              <Input
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Enter context..."
                className="bg-slate-950 border-slate-700"
              />
            </div>

            {/* Generate Button */}
            <Button
              onClick={() => generateEntity(selectedType, context)}
              disabled={isLoading || !context}
              className="w-full bg-indigo-600 hover:bg-indigo-700"
            >
              {isLoading
                ? "Generating..."
                : `Generate ${selectedType.toUpperCase()}`}
            </Button>

            <Separator className="bg-slate-700" />

            {/* Scenario Buttons */}
            <div className="space-y-2">
              <label className="text-sm text-slate-200 font-semibold">
                Quick Scenarios
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={() => runScenario("dungeon_loot")}
                  disabled={isLoading}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  ⚔️ Dungeon Loot
                </Button>
                <Button
                  onClick={() => runScenario("tavern_npcs")}
                  disabled={isLoading}
                  className="bg-green-600 hover:bg-green-700"
                >
                  👤 Tavern NPCs
                </Button>
                <Button
                  onClick={() => runScenario("combat_encounter")}
                  disabled={isLoading}
                  className="bg-red-600 hover:bg-red-700"
                >
                  💀 Combat
                </Button>
                <Button
                  onClick={() => runScenario("quest_chain")}
                  disabled={isLoading}
                  className="bg-orange-600 hover:bg-orange-700"
                >
                  📜 Quest
                </Button>
              </div>
            </div>

            {/* Clear Button */}
            <Button
              onClick={() => {
                setEntities({});
                setNarration("");
              }}
              variant="outline"
              className="w-full border-slate-700"
            >
              Clear All Entities
            </Button>
          </CardContent>
        </Card>

        {/* Narration Display */}
        {narration && (
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg">AI Narration</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-300 italic">{narration}</p>
            </CardContent>
          </Card>
        )}

        {/* Entity Registry */}
        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-xl">
              Entity Registry ({entityList.length} entities)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {entityList.length === 0 ? (
              <div className="text-center text-slate-400 italic py-8">
                No entities generated yet. Use the controls above to create
                some!
              </div>
            ) : (
              <ScrollArea className="h-[600px] pr-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {entityList.map((entity) => (
                    <EntityCard key={entity.id} entity={entity} />
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Entity Card Component
function EntityCard({ entity }: { entity: WorldEntity }) {
  const getTypeColor = (type: EntityType) => {
    switch (type) {
      case "item":
        return "border-blue-600 bg-blue-950/30";
      case "npc":
        return "border-green-600 bg-green-950/30";
      case "enemy":
        return "border-red-600 bg-red-950/30";
      case "location":
        return "border-purple-600 bg-purple-950/30";
      case "effect":
        return "border-yellow-600 bg-yellow-950/30";
      case "quest":
        return "border-orange-600 bg-orange-950/30";
      case "spell":
        return "border-cyan-600 bg-cyan-950/30";
    }
  };

  const getTypeIcon = (type: EntityType) => {
    switch (type) {
      case "item":
        return "⚔️";
      case "npc":
        return "👤";
      case "enemy":
        return "💀";
      case "location":
        return "🗺️";
      case "effect":
        return "✨";
      case "quest":
        return "📜";
      case "spell":
        return "🔮";
    }
  };

  return (
    <Card className={`${getTypeColor(entity.type)} border-2`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{getTypeIcon(entity.type)}</span>
            <div>
              <CardTitle className="text-lg">{entity.name}</CardTitle>
              <Badge variant="outline" className="mt-1 text-xs">
                {entity.type}
              </Badge>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="text-slate-200 italic">{entity.description}</p>

        <Separator className="bg-slate-700" />

        {/* Type-specific details */}
        {isItemEntity(entity) && (
          <div className="space-y-1">
            <div className="text-slate-300">
              Type: <span className="text-white">{entity.data.itemType}</span>
            </div>
            {entity.data.properties?.damage && (
              <div className="text-slate-300">
                Damage:{" "}
                <span className="text-red-300">
                  {entity.data.properties.damage}
                </span>
              </div>
            )}
            {entity.data.properties?.armorClass && (
              <div className="text-slate-300">
                AC:{" "}
                <span className="text-blue-300">
                  {entity.data.properties.armorClass}
                </span>
              </div>
            )}
            {entity.data.properties?.effect && (
              <div className="text-slate-500">
                Effect:{" "}
                <span className="text-green-400">
                  {entity.data.properties.effect}
                </span>
              </div>
            )}
            {entity.data.charges && (
              <div className="text-slate-500">
                Charges:{" "}
                <span className="text-yellow-400">
                  {entity.data.charges}/{entity.data.maxCharges}
                </span>
              </div>
            )}
          </div>
        )}

        {isNPCEntity(entity) && (
          <div className="space-y-1">
            <div className="text-slate-500">
              Occupation:{" "}
              <span className="text-slate-300">
                {entity.data.occupation || "Unknown"}
              </span>
            </div>
            <div className="text-slate-500">
              Relationship:{" "}
              <span
                className={
                  entity.data.relationship === "ally"
                    ? "text-green-400"
                    : entity.data.relationship === "enemy"
                    ? "text-red-400"
                    : "text-yellow-400"
                }
              >
                {entity.data.relationship}
              </span>
            </div>
            <div className="text-slate-500">
              Status:{" "}
              <span
                className={
                  entity.data.isAlive ? "text-green-400" : "text-red-400"
                }
              >
                {entity.data.isAlive ? "Alive" : "Dead"}
              </span>
            </div>
          </div>
        )}

        {isEnemyEntity(entity) && (
          <div className="space-y-1">
            <div className="text-slate-500">
              HP:{" "}
              <span className="text-red-400">
                {entity.data.hp}/{entity.data.maxHp}
              </span>
            </div>
            <div className="text-slate-500">
              AC: <span className="text-blue-400">{entity.data.ac}</span>
            </div>
            <div className="text-slate-500">
              Threat:{" "}
              <span className="text-orange-400">
                {entity.data.threatLevel || "standard"}
              </span>
            </div>
          </div>
        )}

        {isLocationEntity(entity) && (
          <div className="space-y-1">
            <div className="text-slate-500">
              Discovered:{" "}
              <span
                className={
                  entity.data.isDiscovered ? "text-green-400" : "text-slate-400"
                }
              >
                {entity.data.isDiscovered ? "Yes" : "No"}
              </span>
            </div>
            <div className="text-slate-500">
              Features:{" "}
              <span className="text-slate-300">
                {entity.data.features.join(", ")}
              </span>
            </div>
          </div>
        )}

        {isEffectEntity(entity) && (
          <div className="space-y-1">
            <div className="text-slate-500">
              Type:{" "}
              <span
                className={
                  entity.data.effectType === "buff"
                    ? "text-green-400"
                    : entity.data.effectType === "debuff"
                    ? "text-red-400"
                    : "text-yellow-400"
                }
              >
                {entity.data.effectType}
              </span>
            </div>
            <div className="text-slate-500">
              Duration:{" "}
              <span className="text-slate-300">
                {entity.data.duration} rounds
              </span>
            </div>
            {entity.data.mechanicalEffect && (
              <div className="text-slate-500">
                Effect:{" "}
                <span className="text-slate-300">
                  {entity.data.mechanicalEffect}
                </span>
              </div>
            )}
          </div>
        )}

        {isQuestEntity(entity) && (
          <div className="space-y-1">
            <div className="text-slate-500">
              Difficulty:{" "}
              <span
                className={
                  entity.data.difficulty === "easy"
                    ? "text-green-400"
                    : entity.data.difficulty === "medium"
                    ? "text-yellow-400"
                    : entity.data.difficulty === "hard"
                    ? "text-orange-400"
                    : "text-red-400"
                }
              >
                {entity.data.difficulty}
              </span>
            </div>
            <div className="text-slate-500">
              Progress:{" "}
              <span className="text-slate-300">
                {entity.data.completedObjectives.length}/
                {entity.data.objectives.length}
              </span>
            </div>
            <div className="text-slate-500 text-xs">
              Objectives:
              <ul className="list-disc list-inside text-slate-400 mt-1">
                {entity.data.objectives.map((obj, i) => (
                  <li
                    key={i}
                    className={
                      entity.data.completedObjectives.includes(obj)
                        ? "line-through text-green-600"
                        : ""
                    }
                  >
                    {obj}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {isSpellEntity(entity) && (
          <div className="space-y-1">
            <div className="text-slate-300">
              Level:{" "}
              <span className="text-cyan-300">
                {entity.data.level === 0 ? "Cantrip" : entity.data.level}
              </span>
            </div>
            <div className="text-slate-300">
              School: <span className="text-white">{entity.data.school}</span>
            </div>
            <div className="text-slate-300">
              Casting Time:{" "}
              <span className="text-white">{entity.data.castingTime}</span>
            </div>
            <div className="text-slate-300">
              Range: <span className="text-white">{entity.data.range}</span>
            </div>
            <div className="text-slate-300">
              Components:{" "}
              <span className="text-white">
                {entity.data.components.verbal && "V"}
                {entity.data.components.verbal &&
                  entity.data.components.somatic &&
                  ", "}
                {entity.data.components.somatic && "S"}
                {entity.data.components.material && ", M"}
              </span>
            </div>
            {entity.data.components.material && (
              <div className="text-slate-300 text-xs">
                Material:{" "}
                <span className="text-slate-400">
                  {entity.data.components.material}
                </span>
              </div>
            )}
            <div className="text-slate-300">
              Duration:{" "}
              <span className="text-white">{entity.data.duration}</span>
            </div>
            {entity.data.damage && (
              <div className="text-slate-300">
                Damage:{" "}
                <span className="text-red-300">{entity.data.damage}</span>
              </div>
            )}
            {entity.data.savingThrow && (
              <div className="text-slate-300">
                Save:{" "}
                <span className="text-yellow-300">
                  {entity.data.savingThrow.ability.toUpperCase()} (
                  {entity.data.savingThrow.effect})
                </span>
              </div>
            )}
            {entity.data.ritual && (
              <div className="text-slate-300">
                <span className="text-purple-300">✨ Ritual</span>
              </div>
            )}
          </div>
        )}

        <Separator className="bg-slate-700" />

        {/* Metadata */}
        <div className="text-xs text-slate-600 space-y-1">
          <div>ID: {entity.id}</div>
          <div>Created: {new Date(entity.createdAt).toLocaleTimeString()}</div>
          <div>Status: {entity.status}</div>
        </div>
      </CardContent>
    </Card>
  );
}
