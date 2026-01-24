"use client";

import React, { useState, useEffect } from "react";
import { 
  ReferenceEntityType, 
  BaseReferenceTemplate, 
  CommonReferenceDB, 
  ReferenceOrigin,
  ResourceCost,
  ActionTemplate
} from "@/lib/types/commonReference";
import { subscribeToFullReferenceDB } from "@/lib/db/reference";
import { EngineAIConfig, NESTED_ENGINE_CONFIG_EXPORT, EntityGenConfig } from "@/lib/types/engineConfig";
import { subscribeToEngineConfig } from "@/lib/db/engineConfig";
import { Search } from "lucide-react";

export default function AdminReferenceDBPage() {
    const [db, setDb] = useState<CommonReferenceDB | null>(null);
    const [activeType, setActiveType] = useState<ReferenceEntityType>("weapon");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editData, setEditData] = useState<string>("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<"editor" | "form" | "ai-preview">("form");
    const [engineConfig, setEngineConfig] = useState<EngineAIConfig | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedItemTypeFilter, setSelectedItemTypeFilter] = useState<string | null>(null);

    const ITEM_TYPES = ["weapon", "armor", "consumable", "tool", "quest", "accessory", "camping_supply"];

    // Mappings for DB lookups
    const DB_COLLECTION_MAPPING: Record<string, keyof CommonReferenceDB> = {
        "ACTION": "actions",
        "WEAPON": "weapons",
        "ARMOR": "armor",
        "SPELL": "spells",
        "CLASS": "classes",
        "RACE": "races",
        "FEAT": "feats",
        "ITEM": "items",
        "NPC": "npcs",
        "ENEMY": "enemies",
        "INVENTORY": "inventory",
        "DAMAGE_TYPE": "damageTypes",
        "CAMPING_SUPPLY": "items"
    };

    // Normalization Map: Normalize everything to the keys used in CommonReferenceDB
    // Config Key (UPPER) -> DB Key (camelCase/lower)
    const TYPE_MAPPING: Record<string, string> = {
        "WEAPON": "weapon",
        "ARMOR": "armor",
        "SPELL": "spell",
        "RACE": "race",
        "CLASS": "class",
        "NPC": "npcArchetype",
        "ENEMY": "enemyArchetype",
        "SCENE_TEMPLATE": "bgTemplate", // Approximate match
        "ACTION": "action",
        "EFFECT": "condition"
    };

    const INHERITANCE_MAP: Record<string, string[]> = {
        "WEAPON": ["ITEM"],
        "ARMOR": ["ITEM"],
    };

    const ITEM_CATEGORIES_MAP: Record<string, string> = {
        "POTION": "consumable",
        "TOOL": "tool",
        // CAMPING_SUPPLY removed (now distinct entity)
        "CONSUMABLE": "consumable",
        "QUEST_ITEM": "quest",
        "ACCESSORY": "accessory",
        "VEHICLE": "vehicle",
        "MISC": "generic"
    };

    const ENTITY_GROUPS = {
        "Items & Equipment": ["WEAPON", "ARMOR", "POTION", "TOOL", "CAMPING_SUPPLY", "CONSUMABLE", "QUEST_ITEM", "ACCESSORY", "MISC"],
        "Characters & Entities": ["NPC", "ENEMY", "PLAYER"],
        "Mechanics & World": ["SPELL", "ACTION", "RACE", "CLASS", "AREA", "LOCATION", "QUEST", "EFFECT", "DAMAGE_TYPE"],
        "System Models": ["ITEM", "INVENTORY"]
    };

    // Reverse map for display (DB Key -> Config Key High Level)
    const REVERSE_MAPPING: Record<string, string> = Object.entries(TYPE_MAPPING).reduce((acc, [k, v]) => ({...acc, [v]: k}), {});

    const getNormalizedType = (type: string) => TYPE_MAPPING[type] || type.toLowerCase();

    // Dynamic Options State
    const [options, setOptions] = useState({
        damageType: ["slashing", "piercing", "bludgeoning", "fire", "cold", "lightning", "poison", "psychic", "necrotic", "radiant", "force", "acid", "thunder"],
        weaponType: ["simple", "martial"],
        armorType: ["light", "medium", "heavy", "shield"],
        size: ["tiny", "small", "medium", "large", "huge", "gargantuan"],
        school: ["abjuration", "conjuration", "divination", "enchantment", "evocation", "illusion", "necromancy", "transmutation"],
        alignment: ["lawful good", "neutral good", "chaotic good", "lawful neutral", "true neutral", "chaotic neutral", "lawful evil", "neutral evil", "chaotic evil", "unaligned"],
        savingThrow: ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"],
        spellScope: ["self", "single", "multiple", "all"],
        targetType: ["enemy", "ally", "any"],
        durationType: ["instantaneous", "turns"],
        resourceType: ["action", "bonus action", "reaction", "spell slot"],
        itemType: ["weapon", "armor", "consumable", "tool", "quest", "accessory", "camping_supply"],
        shopType: ["blacksmith", "alchemist", "doctor", "general", "innkeeper", "magic_shop"]
    });

    const handleAddNewOption = (category: keyof typeof options, newVal: string) => {
        if (!newVal) return;
        setOptions(prev => ({
            ...prev,
            [category]: Array.from(new Set([...prev[category], newVal.toLowerCase()]))
        }));
    };

    const fetchDB = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/admin/reference");
            const json = await res.json();
            if (json.success) {
                setDb(json.data);
            } else {
                setError(json.error);
            }
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDB();

        // Subscribe to real-time changes
        const unsubscribe = subscribeToFullReferenceDB((newDb) => {
            setDb(newDb);
            setIsLoading(false);
        });

        // Sync with Engine Config
        const unsubscribeEngine = subscribeToEngineConfig((newConfig) => {
            setEngineConfig(newConfig);
        });

        return () => {
            unsubscribe();
            unsubscribeEngine();
        };
    }, []);

    const handleSeed = async () => {
        if (!confirm("Seed DB from JSON files? (Overwrite existing core entries)")) return;
        setIsLoading(true);
        try {
            const res = await fetch("/api/admin/reference/seed", { method: "POST" });
            const json = await res.json();
            if (json.success) {
                setMessage(`Seeded ${json.count} entities.`);
                fetchDB();
            } else {
                setError(json.error);
            }
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const getList = () => {
        if (!db) return [];
        
        let list = [];
        // 1. Try direct access (for simple keys)
        if ((db as any)[activeType]) {
            list = (db as any)[activeType];
        } else {
            // 2. Try normalized access
            const normalized = getNormalizedType(activeType);
            
            // Handle specific legacy mappings if getNormalizedType missed any or if strict mapping is needed
            switch (normalized) {
                case "weapon": list = db.weapons || []; break;
                case "armor": list = db.armor || []; break;
                case "spell": list = db.spells || []; break;
                case "race": list = db.races || []; break;
                case "class": list = (db as any).classes || []; break;
                case "npcArchetype": list = db.npcArchetypes || []; break;
                case "enemyArchetype": list = db.enemyArchetypes || []; break;
                case "bgTemplate": list = db.backgrounds || []; break;
                case "action": list = db.actions || []; break;
                default: list = (db as any)[normalized] || []; break;
            }
        }

        // Apply itemType sub-filtering if activeType is ITEM (or its normalized forms)
        if (activeType === "ITEM") {
            if (selectedItemTypeFilter) {
                list = list.filter((item: any) => item.itemType === selectedItemTypeFilter);
            }
        }

        // Deduplicate by ID to prevent key collisions
        const seen = new Set();
        return list.filter((entity: any) => {
            if (!entity.id || seen.has(entity.id)) return false;
            seen.add(entity.id);
            return true;
        });
    };

    const handleSelect = (entity: any) => {
        setSelectedId(entity.id);
        setEditData(JSON.stringify(entity, null, 2));
        setIsEditing(true);
        setError(null);
    };

    const handleSave = async () => {
        try {
            const data = JSON.parse(editData);
            const res = await fetch("/api/admin/reference", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: activeType, data })
            });
            const json = await res.json();
            if (json.success) {
                setMessage("Saved successfully.");
                fetchDB();
            } else {
                setError(json.error);
            }
        } catch (err: any) {
            setError("Invalid JSON format: " + err.message);
        }
    };

    const handleDelete = async () => {
        if (!selectedId || !confirm("Delete this entity?")) return;
        try {
            const res = await fetch(`/api/admin/reference?type=${activeType}&id=${selectedId}`, {
                method: "DELETE"
            });
            const json = await res.json();
            if (json.success) {
                setSelectedId(null);
                setEditData("");
                setIsEditing(false);
                fetchDB();
            } else {
                setError(json.error);
            }
        } catch (err: any) {
            setError(err.message);
        }
    };

    const handleCreateNew = () => {
        // Find high-level type mapping
        const templateType = getNormalizedType(activeType);

        const skeleton: any = {
            id: `new-${templateType}-${Date.now().toString().slice(-4)}`,
            name: "New Entity",
            origin: "custom",
            entityType: activeType, // Official engine type
            aiVisibility: {
                allowed: true,
                services: ["entityPopulator"]
            }
        };

        // If we have an itemType filter active, apply it to the new skeleton
        if (activeType === "ITEM" && selectedItemTypeFilter) {
            skeleton.itemType = selectedItemTypeFilter;
        }

        // Add skeleton defaults based on templateType
        if (templateType === "weapon" || templateType === "ITEM") {
            skeleton.damage = "1d6";
            skeleton.damageType = "slashing";
            skeleton.type = "simple";
            skeleton.category = "melee";
            skeleton.properties = [];
        } else if (templateType === "spell" || templateType === "SPELL") {
            skeleton.level = 1;
            skeleton.school = "evocation";
            skeleton.damageInstances = [
                { formula: "1d6", type: "fire", context: "initial" }
            ];
            skeleton.targeting = { scope: "single", targetType: "enemy" };
            skeleton.duration = { type: "instantaneous" };
            skeleton.resourceCosts = [{ type: "action", amount: 1 }];
            skeleton.description = "New spell description";
        } else if (templateType === "enemyArchetype" || templateType === "ENEMY") {
            skeleton.cr = 1;
            skeleton.stats = { hp: 10, ac: 10, speed: 30 };
            skeleton.abilities = [];
            skeleton.actions = [];
        } else if (templateType === "npcArchetype" || templateType === "NPC") {
            skeleton.occupation = "Villager";
            skeleton.personalityTraits = ["Friendly"];
            skeleton.ideals = [];
            skeleton.bonds = [];
            skeleton.flaws = [];
            skeleton.commonDialogue = ["Hello there!"];
            // Optional: shopType and stockInventoryId are added if user fills them, 
            // but we can init empty to hint structure if desired.
            // skeleton.shopType = "general"; 
        } else if (templateType === "action" || templateType === "ACTION") {
            skeleton.targeting = { scope: "single", targetType: "enemy" };
            skeleton.duration = { type: "instantaneous" };
            skeleton.resourceCosts = [{ type: "action", amount: 1 }];
            skeleton.description = "New global action template";
        }
        
        setEditData(JSON.stringify(skeleton, null, 2));
        setSelectedId(null);
        setIsEditing(true);
    };

    // --- FORM EDITOR COMPONENTS ---
    

    const EditableSelect = ({ label, value, optionsList, onChange, category }: { 
        label: string, 
        value: string, 
        optionsList: string[], 
        onChange: (val: string) => void,
        category: keyof typeof options
    }) => {
        return (
            <div className="flex flex-col space-y-1">
                <div className="flex items-center">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{label}</label>
                </div>
                <select 
                    value={value ?? ""} 
                    onChange={(e) => {
                        if (e.target.value === "ADD_NEW") {
                            const custom = prompt(`Enter new ${label}:`);
                            if (custom) {
                                handleAddNewOption(category, custom);
                                onChange(custom.toLowerCase());
                            }
                        } else {
                            onChange(e.target.value);
                        }
                    }}
                    className="bg-slate-900 border border-slate-700 rounded px-3 py-2 text-xs text-slate-200 outline-none focus:ring-1 focus:ring-blue-500"
                >
                    {optionsList.map(opt => (
                        <option key={opt} value={opt}>{opt.toUpperCase()}</option>
                    ))}
                    <option value="ADD_NEW" className="text-blue-400 font-bold">+ NEW TYPE...</option>
                </select>
            </div>
        );
    };

    const FormInput = ({ label, value, type = "text", onChange }: { 
        label: string, 
        value: any, 
        type?: string, 
        onChange: (val: any) => void
    }) => (
        <div className="flex flex-col space-y-1">
            <div className="flex items-center">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{label}</label>
            </div>
            <input 
                type={type} 
                value={value ?? (type === "number" ? 0 : "")} 
                onChange={(e) => onChange(type === "number" ? parseFloat(e.target.value) : e.target.value)} 
                className="bg-slate-900 border border-slate-700 rounded px-3 py-2 text-xs text-slate-200 outline-none focus:ring-1 focus:ring-blue-500"
            />
        </div>
    );

    const DamageInput = ({ label, value, onChange }: { 
        label: string, 
        value: string, 
        onChange: (val: string) => void
    }) => {
        const parts = (value || "1d4").split("d");
        const count = parseInt(parts[0]) || 1;
        const die = parseInt(parts[1]) || 4;
        const updateDamage = (newCount: number, newDie: number) => { onChange(`${newCount}d${newDie}`); };

        return (
            <div className="flex flex-col space-y-1">
                <div className="flex items-center">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{label}</label>
                </div>
                <div className="flex items-center space-x-2">
                    <input type="number" value={count} onChange={(e) => updateDamage(parseInt(e.target.value) || 0, die)} className="w-16 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-xs text-slate-200 outline-none focus:ring-1 focus:ring-blue-500" />
                    <span className="text-slate-600 font-black text-[10px]">ROLLS</span>
                    <span className="text-blue-500 font-black text-xs">d</span>
                    <input type="number" value={die} onChange={(e) => updateDamage(count, parseInt(e.target.value) || 0)} className="w-16 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-xs text-slate-200 outline-none focus:ring-1 focus:ring-blue-500" />
                    <span className="text-slate-600 font-black text-[10px]">SIDES</span>
                </div>
            </div>
        );
    };

    const ResourceCostEditor = ({ costs, onChange }: { 
        costs: ResourceCost[], 
        onChange: (newCosts: ResourceCost[]) => void
    }) => {
        return (
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <div className="flex items-center">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Resource Costs</label>
                    </div>
                    <button 
                        onClick={() => onChange([...costs, { type: "action", amount: 1 }])}
                        className="text-[9px] font-bold text-blue-400 hover:text-blue-300 uppercase"
                    >
                        + Add Cost
                    </button>
                </div>
                <div className="space-y-2">
                    {costs.map((cost, idx) => (
                        <div key={idx} className="flex items-center space-x-2 bg-slate-950/30 p-2 rounded border border-slate-800/50">
                            <input 
                                type="number" 
                                value={cost.amount} 
                                onChange={(e) => {
                                    const next = [...costs];
                                    next[idx].amount = parseInt(e.target.value);
                                    onChange(next);
                                }}
                                className="w-12 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 outline-none"
                            />
                            <EditableSelect 
                                label="" 
                                value={cost.type} 
                                optionsList={options.resourceType} 
                                category="resourceType" 
                                onChange={(val) => {
                                    const next = [...costs];
                                    next[idx].type = val;
                                    onChange(next);
                                }} 
                            />
                            <button 
                                onClick={() => onChange(costs.filter((_, i) => i !== idx))}
                                className="text-slate-600 hover:text-red-500 transition-colors"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                        </div>
                    ))}
                    {costs.length === 0 && <div className="text-[10px] text-slate-600 italic">No cost (Free Action)</div>}
                </div>
            </div>
        );
    };

    const ActionEditor = ({ 
        action, 
        onUpdate, 
        onDelete,
        availableGlobalActions,
        label = "Action"
    }: { 
        action: ActionTemplate, 
        onUpdate: (updated: ActionTemplate) => void,
        onDelete: () => void,
        availableGlobalActions?: ActionTemplate[],
        label?: string
    }) => {
        return (
            <div className="bg-slate-900/80 border border-slate-700/50 rounded-lg p-4 space-y-4 relative">
                <button onClick={onDelete} className="absolute top-2 right-2 text-slate-600 hover:text-red-500 transition-colors">✕</button>
                <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-1">
                        <FormInput label={`${label} Name`} value={action.name} onChange={(v) => onUpdate({ ...action, name: v })} />
                    </div>
                    <div className="col-span-1">
                        <FormInput label="Power Level/Tier" type="number" value={action.level || 0} onChange={(v) => onUpdate({ ...action, level: v })} />
                    </div>
                    
                    <div className="col-span-2 grid grid-cols-2 gap-4 bg-slate-950/20 p-4 rounded-lg border border-slate-800">
                        <h3 className="col-span-2 text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                            Targeting & Scope
                        </h3>
                        <EditableSelect label="Scope" value={action.targeting?.scope} optionsList={options.spellScope} category="spellScope" onChange={(v) => onUpdate({ ...action, targeting: { ...action.targeting, scope: v as any } })} />
                        <EditableSelect label="Target Types" value={action.targeting?.targetType} optionsList={options.targetType} category="targetType" onChange={(v) => onUpdate({ ...action, targeting: { ...action.targeting, targetType: v as any } })} />
                        {action.targeting?.scope === "multiple" && (
                            <div className="col-span-2">
                                <FormInput label="Max Target Count" type="number" value={action.targeting?.count || 1} onChange={(v) => onUpdate({ ...action, targeting: { ...action.targeting, count: v } })} />
                            </div>
                        )}
                    </div>

                    <div className="col-span-2 grid grid-cols-2 gap-4 bg-slate-950/20 p-4 rounded-lg border border-slate-800">
                        <h3 className="col-span-2 text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                            Duration Control
                        </h3>
                        <div className="col-span-1">
                            <EditableSelect label="Type" value={action.duration?.type} optionsList={options.durationType} category="durationType" onChange={(v) => onUpdate({ ...action, duration: { ...action.duration, type: v as any } })} />
                        </div>
                        {action.duration?.type === "turns" && (
                            <div className="col-span-1">
                                <FormInput label="Turns" type="number" value={action.duration?.turns || 1} onChange={(v) => onUpdate({ ...action, duration: { ...action.duration, turns: v } })} />
                            </div>
                        )}
                    </div>

                    <div className="col-span-2 bg-blue-900/10 p-4 rounded-lg border border-blue-800/20">
                        <div className="flex items-center mb-2">
                             <h3 className="text-[10px] font-black text-blue-400 uppercase tracking-widest flex items-center">
                                 🔗 Linked Global Template
                             </h3>
                        </div>
                        <select 
                            value={action.linkedActionId || ""} 
                            onChange={(e) => {
                                const id = e.target.value;
                                if (!id) {
                                    onUpdate({ ...action, linkedActionId: undefined });
                                } else {
                                    const template = availableGlobalActions?.find(a => a.id === id);
                                    if (template) {
                                        onUpdate({ 
                                            ...action, 
                                            linkedActionId: id,
                                            name: (action.name === "New Action" || action.name === "Special Strike") ? template.name : action.name,
                                            description: !action.description ? template.description : action.description
                                        });
                                    }
                                }
                            }}
                            className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-2 text-xs text-blue-300 outline-none focus:ring-1 focus:ring-blue-500/50 transition-all font-medium"
                        >
                            <option value="">-- No Link (Isolated Action) --</option>
                            {availableGlobalActions?.map(ga => (
                                <option key={ga.id} value={ga.id}>{ga.name} ({ga.id})</option>
                            ))}
                        </select>
                        <p className="mt-2 text-[9px] text-slate-500 italic">
                            Linking to a Global Action allows this entity to share mechanical stats and scaling with other entities.
                        </p>
                    </div>

                    <div className="col-span-2 space-y-4 bg-slate-950/50 p-4 rounded-lg border border-slate-800">
                        <div className="flex justify-between items-center">
                            <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest flex items-center">
                                Damage Instances
                            </h3>
                            <button 
                                onClick={() => {
                                    const current = action.damageInstances || [];
                                    onUpdate({ ...action, damageInstances: [...current, { formula: "1d6", type: "fire", context: "initial" }] });
                                }}
                                className="text-[9px] font-black text-blue-400 hover:text-blue-300 uppercase"
                            >
                                + Add Instance
                            </button>
                        </div>
                        <div className="space-y-3">
                            {(action.damageInstances || []).map((inst: any, idx: number) => (
                                <div key={idx} className="p-3 bg-slate-900/50 rounded border border-slate-800 space-y-3 relative">
                                    <button 
                                        onClick={() => {
                                            const next = action.damageInstances?.filter((_: any, i: number) => i !== idx);
                                            onUpdate({ ...action, damageInstances: next });
                                        }}
                                        className="absolute top-2 right-2 text-slate-700 hover:text-red-500 text-[10px]"
                                    >✕</button>
                                    <div className="grid grid-cols-2 gap-4">
                                        <DamageInput 
                                            label={`Component #${idx + 1}`} 
                                            value={inst.formula} 
                                            onChange={(v) => {
                                                const next = [...(action.damageInstances || [])];
                                                next[idx] = { ...next[idx], formula: v };
                                                onUpdate({ ...action, damageInstances: next });
                                            }} 
                                        />
                                        <EditableSelect 
                                            label="Type" 
                                            value={inst.type} 
                                            optionsList={options.damageType} 
                                            category="damageType" 
                                            onChange={(v) => {
                                                const next = [...(action.damageInstances || [])];
                                                next[idx] = { ...next[idx], type: v };
                                                onUpdate({ ...action, damageInstances: next });
                                            }} 
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="col-span-2">
                        <ResourceCostEditor costs={action.resourceCosts || []} onChange={(costs) => onUpdate({ ...action, resourceCosts: costs })} />
                    </div>

                    <div className="col-span-2 border-t border-slate-800 pt-4">
                        <div className="flex items-center mb-1">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Description</label>
                        </div>
                        <textarea 
                            value={action.description || ""} 
                            onChange={(e) => onUpdate({ ...action, description: e.target.value })} 
                            placeholder="Describe what this action does in natural language..."
                            className="w-full bg-slate-950/50 border border-slate-700/50 rounded-lg p-3 text-xs text-slate-300 min-h-[100px] outline-none focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all"
                        />
                    </div>
                </div>
            </div>
        );
    };

    const [showEntitySelector, setShowEntitySelector] = useState<{
        open: boolean;
        targetField: string;
        targetIndex?: number; // For arrays
        entityType: string;
    }>({ open: false, targetField: "", entityType: "" });

    // Helper to get list for selector
    const getSelectorList = (type: string) => {
        if (!db) return [];
        
        // 1. Try Mapped Key (e.g. ACTION -> actions)
        const mappedKey = DB_COLLECTION_MAPPING[type] || DB_COLLECTION_MAPPING[type.toUpperCase()];
        if (mappedKey && (db as any)[mappedKey] && (db as any)[mappedKey].length > 0) {
            return (db as any)[mappedKey] as any[];
        }

        // 2. Try Direct Key Upper (e.g. ACTION)
        if ((db as any)[type.toUpperCase()] && (db as any)[type.toUpperCase()].length > 0) {
             return (db as any)[type.toUpperCase()] as any[];
        }

        // 3. Try Direct Key Lower (e.g. action)
        if ((db as any)[type.toLowerCase()] && (db as any)[type.toLowerCase()].length > 0) {
             return (db as any)[type.toLowerCase()] as any[];
        }

        return [];
    };

    const renderEntitySelectorModal = () => {
        if (!showEntitySelector.open) return null;
        
        const list = getSelectorList(showEntitySelector.entityType);

        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-8" onClick={() => setShowEntitySelector({ ...showEntitySelector, open: false })}>
                <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                    <div className="p-4 border-b border-slate-700 bg-slate-950 flex justify-between items-center">
                        <h3 className="text-xl font-bold text-white">Select {showEntitySelector.entityType}</h3>
                        <button onClick={() => setShowEntitySelector({ ...showEntitySelector, open: false })} className="text-slate-500 hover:text-white">✕</button>
                    </div>
                    <div className="p-4 overflow-y-auto flex-1 space-y-2">
                         <input 
                            placeholder="Search..." 
                            className="w-full bg-slate-800 border-slate-700 rounded px-3 py-2 text-sm text-slate-200 mb-2 focus:ring-2 focus:ring-blue-500 outline-none"
                            autoFocus
                            onChange={(e) => {
                                // Simple client-side filter could act here if needed, 
                                // currently just showing all for simplicity or re-implementing local search state if list is huge.
                            }}
                         />
                        {list.length === 0 && <div className="text-slate-500 italic p-4 text-center">No entities found.</div>}
                        {list.map((item: any) => (
                            <div 
                                key={item.id} 
                                onClick={() => {
                                    // Handle Selection
                                    const data = JSON.parse(editData);
                                    let newData = { ...data };
                                    
                                    if (typeof showEntitySelector.targetIndex === 'number') {
                                        // Array Update
                                        const arr = newData[showEntitySelector.targetField] || [];
                                        arr[showEntitySelector.targetIndex] = item.id;
                                        newData[showEntitySelector.targetField] = arr;
                                    } else {
                                        // Single Value Update
                                        newData[showEntitySelector.targetField] = item.id;
                                    }
                                    
                                    setEditData(JSON.stringify(newData, null, 2));
                                    setShowEntitySelector({ ...showEntitySelector, open: false });
                                }}
                                className="p-3 bg-slate-800/50 hover:bg-indigo-600/20 border border-slate-700 hover:border-indigo-500 rounded cursor-pointer transition-colors flex justify-between items-center group"
                            >
                                <span className="font-bold text-slate-200 group-hover:text-white">{item.id}</span>
                                <span className="text-sm text-slate-500 group-hover:text-slate-300">{item.name}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    };

    const renderFormEditor = () => {
        try {
            const data = JSON.parse(editData);
            
            // Helper to update fields with deep path support
            const updateField = (path: string, val: any) => {
                const newData = JSON.parse(JSON.stringify(data));
                const parts = path.split(".");
                let current = newData;
                for (let i = 0; i < parts.length - 1; i++) {
                    const part = parts[i];
                    const nextPart = parts[i + 1];
                    const isNextNumeric = !isNaN(Number(nextPart));
                    if (!current[part]) {
                        current[part] = isNextNumeric ? [] : {};
                    }
                    current = current[part];
                }
                current[parts[parts.length - 1]] = val;
                setEditData(JSON.stringify(newData, null, 2));
            };

            // Get the specific Engine Config for this type
            const normalizedActive = getNormalizedType(activeType);
            const configKey = Object.keys(TYPE_MAPPING).find(k => TYPE_MAPPING[k] === normalizedActive) || activeType.toUpperCase();
            
            const entityConfig = engineConfig?.configs[configKey] || engineConfig?.configs[activeType];

            if (!entityConfig) {
                 return (
                    <div className="p-4 text-slate-400 italic">
                        No Engine Configuration found for "{activeType}". 
                        <br/>
                        Showing Raw JSON Editor only.
                    </div>
                );
            }

            return (
                <div className="grid grid-cols-2 gap-6 overflow-y-auto pr-2 max-h-full">
                     {/* Always Show ID */}
                     <div className="col-span-2">
                        <FormInput label="ID" value={data.id} onChange={(v) => updateField("id", v)} />
                     </div>

                     {/* Sectioned Fields */}
                     {(() => {
                         const getParentFields = (currentConfig: any): any[] => {
                             if (!currentConfig?.inheritsFrom) return [];
                             const parentKey = currentConfig.inheritsFrom;
                             const parentConfig = engineConfig?.configs[parentKey];
                             if (!parentConfig) return [];
                             return [...getParentFields(parentConfig), ...(parentConfig.fields || [])];
                         };

                         const parentFieldsList = getParentFields(entityConfig);
                         // In our new schema, child config only contains added fields.
                         const inheritedFields = parentFieldsList;
                         const addedFields = entityConfig.fields;
                         
                         // Derive parent keys for display
                         const parentKeys = entityConfig.inheritsFrom ? [entityConfig.inheritsFrom] : [];

                         const renderField = (field: any, pathPrefix: string = "", dataContext: any = data) => {
                             const fieldName = field.fieldName;
                             const fullPath = pathPrefix ? `${pathPrefix}.${fieldName}` : fieldName;
                             const val = dataContext[fieldName];
                             
                             if (fieldName === 'id') return null;

                             // [USER-REQUEST]: AI-sourced fields should be uneditable with reason/example
                             if (field.source === "ai") {
                                 return (
                                     <div key={fullPath} className="col-span-2 relative overflow-hidden rounded-lg border border-amber-500/10 bg-amber-500/5 p-3">
                                         <div className="flex items-center justify-between mb-2">
                                             <label className="text-[10px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-2">
                                                 {fieldName}
                                                 <span className="px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded text-[8px] text-amber-500 font-bold flex items-center gap-1">
                                                     <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                                     AI AUTO-GENERATED
                                                 </span>
                                             </label>
                                         </div>
                                         <div className="flex items-center gap-3">
                                            <div className="flex-1 text-xs text-slate-400 font-mono bg-slate-950/50 p-2 rounded border border-dashed border-slate-800/50">
                                                {val 
                                                    ? (typeof val === 'object' ? JSON.stringify(val) : String(val)) 
                                                    : <span className="text-slate-600 italic opacity-50">Value will be generated by AI at runtime...</span>
                                                }
                                            </div>
                                            {field.description && (
                                                <div className="w-1/3 text-[9px] text-amber-500/60 italic leading-tight border-l border-amber-500/10 pl-3">
                                                    "{field.description}"
                                                </div>
                                            )}
                                         </div>
                                     </div>
                                 );
                             }

                             // Recursive Nesting: Object
                             if (field.type === 'object') {
                                 return (
                                     <div key={fullPath} className="col-span-2 space-y-3 bg-slate-950/20 p-4 rounded-lg border border-slate-800">
                                         <div className="flex items-center gap-2 mb-1">
                                             <div className="w-1.5 h-1.5 rounded-full bg-blue-500/50" />
                                             <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{fieldName}</h3>
                                             {field.description && <span className="text-[9px] text-slate-600 lowercase font-medium">({field.description})</span>}
                                         </div>
                                         <div className="grid grid-cols-2 gap-4">
                                             {field.fields?.map((f: any) => renderField(f, fullPath, val || {}))}
                                         </div>
                                     </div>
                                 );
                             }

                             // Recursive Nesting: List/Array of Objects
                             if (field.type === 'list') {
                                 return (
                                     <div key={fullPath} className="col-span-2 space-y-4 bg-slate-950/20 p-4 rounded-lg border border-slate-800">
                                         <div className="flex justify-between items-center border-b border-slate-800/50 pb-2 px-1">
                                             <div className="flex items-center gap-2">
                                                 <div className="w-1.5 h-1.5 rounded-full bg-amber-500/50" />
                                                 <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{fieldName} (Collection)</h3>
                                                 {field.description && <span className="text-[9px] text-slate-700 lowercase">({field.description})</span>}
                                             </div>
                                             <button 
                                                 onClick={() => {
                                                     const current = val || [];
                                                     updateField(fullPath, [...current, {}]);
                                                 }}
                                                 className="text-[9px] font-black text-blue-400 hover:text-blue-300 uppercase transition-colors"
                                             >+ Add Item</button>
                                         </div>
                                         <div className="space-y-3">
                                            {(val || []).map((item: any, idx: number) => (
                                                <div key={idx} className="p-4 bg-slate-900/40 rounded border border-slate-800/50 relative group">
                                                     <button 
                                                        onClick={() => updateField(fullPath, val.filter((_: any, i: number) => i !== idx))} 
                                                        className="absolute top-2 right-2 text-slate-700 hover:text-red-500 text-[10px] opacity-10 group-hover:opacity-100 transition-all"
                                                     >✕</button>
                                                     <div className="grid grid-cols-2 gap-4">
                                                        {field.fields?.map((f: any) => renderField(f, `${fullPath}.${idx}`, item))}
                                                     </div>
                                                </div>
                                            ))}
                                         </div>
                                         {(!val || val.length === 0) && <div className="text-[10px] text-slate-700 italic px-2">No entries in {fieldName}.</div>}
                                     </div>
                                 );
                             }

                             if (field.isEntity && field.linkedEntityType) {
                                 const isArray = Array.isArray(val) || fieldName === 'actions';
                                 const effectiveVal = isArray && !val ? [] : val;

                                 if (isArray) {
                                    return (
                                         <div key={fullPath} className="col-span-2 space-y-2 bg-slate-950/30 p-3 rounded border border-slate-800">
                                             <div className="flex justify-between items-center mb-2">
                                                 <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{fieldName} (References)</label>
                                                 <button 
                                                     onClick={() => {
                                                         const current = effectiveVal || [];
                                                         updateField(fullPath, [...current, ""]);
                                                     }}
                                                     className="text-[9px] font-black text-blue-400 hover:text-blue-300 uppercase"
                                                 >+ Add Ref</button>
                                             </div>
                                             {(effectiveVal || []).map((refId: any, idx: number) => (
                                                 <div key={idx} className="flex items-center gap-2">
                                                     <input 
                                                         value={typeof refId === 'string' ? refId : (refId.id || JSON.stringify(refId))}
                                                         onChange={(e) => {
                                                             const n = [...effectiveVal];
                                                             n[idx] = e.target.value;
                                                             updateField(fullPath, n);
                                                         }}
                                                         className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 font-mono"
                                                         placeholder="Entity ID"
                                                     />
                                                     <button
                                                         onClick={() => setShowEntitySelector({ 
                                                             open: true, 
                                                             targetField: fullPath, 
                                                             targetIndex: idx, 
                                                             entityType: field.linkedEntityType! 
                                                         })}
                                                         className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs border border-slate-700"
                                                     >🔍 Pick</button>
                                                     <button 
                                                         onClick={() => updateField(fullPath, effectiveVal.filter((_: any, i: number) => i !== idx))}
                                                         className="text-slate-600 hover:text-red-400 p-1"
                                                     >✕</button>
                                                 </div>
                                             ))}
                                         </div>
                                    );
                                 } else {
                                     return (
                                         <div key={fullPath} className="col-span-1">
                                             <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 block">{fieldName}</label>
                                             <div className="flex items-center gap-2">
                                                 <input 
                                                     value={val || ""}
                                                     onChange={(e) => updateField(fullPath, e.target.value)}
                                                     className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-xs text-slate-200 font-mono"
                                                     placeholder={`${field.linkedEntityType} ID`}
                                                 />
                                                 <button
                                                     onClick={() => setShowEntitySelector({ 
                                                         open: true, 
                                                         targetField: fullPath, 
                                                         entityType: field.linkedEntityType! 
                                                     })}
                                                     className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs border border-slate-700 font-bold"
                                                 >Pick</button>
                                             </div>
                                         </div>
                                     );
                                 }
                             }

                             if (fieldName === 'description' || fieldName === 'backstory' || fieldName === 'personality' || fieldName === 'traits' || fieldName === 'savingThrows' || fieldName === 'properties' || fieldName === 'effects') {
                                 return (
                                     <div key={fullPath} className="col-span-2">
                                         <div className="flex items-center mb-1">
                                             <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{fieldName}</label>
                                         </div>
                                         <textarea 
                                             value={Array.isArray(val) ? val.join(", ") : (val || "")}
                                             onChange={(e) => updateField(fullPath, Array.isArray(val) ? e.target.value.split(",").map((s: string) => s.trim()) : e.target.value)}
                                             className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-xs text-slate-200 h-24 resize-none focus:ring-1 focus:ring-blue-500"
                                         />
                                     </div>
                                 );
                             }

                             if (fieldName === 'damage') return <div key={fullPath} className="col-span-1"><DamageInput label="Damage Dice" value={val} onChange={(v) => updateField(fullPath, v)} /></div>;
                             
                             if (fieldName === 'damageInstances') {
                                 return (
                                     <div key={fullPath} className="col-span-2 space-y-4 bg-slate-950/50 p-4 rounded-lg border border-slate-800">
                                         <div className="flex justify-between items-center">
                                             <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest">{fieldName}</h3>
                                             <button onClick={() => updateField(fullPath, [...(val || []), { formula: "1d6", type: "fire", context: "initial" }])} className="text-[9px] font-black text-blue-400 hover:text-blue-300 uppercase">+ Add Instance</button>
                                         </div>
                                         {(val || []).map((inst: any, idx: number) => (
                                             <div key={idx} className="p-3 bg-slate-900/50 rounded border border-slate-800 space-y-3 relative">
                                                 <button onClick={() => updateField(fullPath, val.filter((_: any, i: number) => i !== idx))} className="absolute top-2 right-2 text-slate-700 hover:text-red-500 text-[10px]">✕</button>
                                                 <div className="grid grid-cols-2 gap-4">
                                                     <DamageInput label="Formula" value={inst.formula} onChange={(v) => { const n = [...val]; n[idx].formula = v; updateField(fullPath, n); }} />
                                                     <EditableSelect label="Type" value={inst.type} optionsList={options.damageType} category="damageType" onChange={(v) => { const n = [...val]; n[idx].type = v; updateField(fullPath, n); }} />
                                                 </div>
                                             </div>
                                         ))}
                                     </div>
                                 );
                             }
  
                             // Legacy Action Editor Logic - Only used if NOT an entity reference (fallback)
                             if (fieldName === 'actions' && !field.isEntity) {
                                return (
                                    <div key={fullPath} className="col-span-2 space-y-4 bg-slate-950/40 p-4 rounded-lg border border-slate-800">
                                        <div className="flex justify-between items-center">
                                            <div className="flex items-center">
                                                <h3 className="text-[10px] font-black text-amber-500 uppercase tracking-widest">{fieldName} (Inline)</h3>
                                            </div>
                                            <button 
                                                onClick={() => {
                                                    const current = val || [];
                                                    updateField(fullPath, [...current, { name: "New Action", targeting: { scope: "single", targetType: "enemy" }, duration: { type: "instantaneous" }, resourceCosts: [{ type: "action", amount: 1 }], description: "" }]);
                                                }}
                                                className="text-[9px] font-bold text-amber-400 hover:text-amber-300 uppercase"
                                            >+ Add Action</button>
                                        </div>
                                        {(val || []).map((action: any, idx: number) => (
                                            <ActionEditor 
                                                key={idx} 
                                                action={action} 
                                                onUpdate={(updated) => { const n = [...val]; n[idx] = updated; updateField(fullPath, n); }} 
                                                onDelete={() => updateField(fullPath, val.filter((_: any, i: number) => i !== idx))}
                                                availableGlobalActions={db?.actions}
                                            />
                                        ))}
                                        {(!val || val.length === 0) && <div className="text-[10px] text-slate-700 italic">No actions defined.</div>}
                                    </div>
                                );
                             }

                              if (fieldName === 'resourceCosts' || field.type === 'resourceCosts') {
                                  // Normalize to array format if it's an object
                                  const normalizedCosts = Array.isArray(val) 
                                    ? val 
                                    : (val && typeof val === 'object')
                                      ? Object.entries(val).map(([type, amount]) => ({ type, amount }))
                                      : [];
                                  
                                  return (
                                      <div key={fullPath} className="col-span-2">
                                     <ResourceCostEditor costs={normalizedCosts} onChange={(v) => updateField(fullPath, v)} />
                                      </div>
                                  );
                              }

                             if (fieldName === 'targeting') {
                                 return (
                                     <div key={fullPath} className="col-span-2 grid grid-cols-2 gap-4 bg-slate-950/20 p-4 rounded-lg border border-slate-800">
                                         <h3 className="col-span-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">Targeting</h3>
                                         <EditableSelect label="Scope" value={val?.scope} optionsList={options.spellScope} category="spellScope" onChange={(v) => updateField(`${fullPath}.scope`, v)} />
                                         <EditableSelect label="Target Types" value={val?.targetType} optionsList={options.targetType} category="targetType" onChange={(v) => updateField(`${fullPath}.targetType`, v)} />
                                         {val?.scope === "multiple" && (
                                             <div className="col-span-2">
                                                 <FormInput label="Max Count" type="number" value={val?.count || 1} onChange={(v) => updateField(`${fullPath}.count`, v)} />
                                             </div>
                                         )}
                                     </div>
                                 );
                             }

                             if (fieldName === 'duration') {
                                 return (
                                     <div key={fullPath} className="col-span-2 grid grid-cols-2 gap-4 bg-slate-950/20 p-4 rounded-lg border border-slate-800">
                                         <h3 className="col-span-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">Duration</h3>
                                         <EditableSelect label="Type" value={val?.type} optionsList={options.durationType} category="durationType" onChange={(v) => updateField(`${fullPath}.type`, v)} />
                                         {val?.type === "turns" && (
                                             <FormInput label="Turns" type="number" value={val?.turns || 1} onChange={(v) => updateField(`${fullPath}.turns`, v)} />
                                         )}
                                     </div>
                                 );
                             }

                             if (fieldName === 'type' || fieldName === 'weaponType' || fieldName === 'armorType') {
                                 const list = activeType === "weapon" || activeType === "WEAPON" ? options.weaponType 
                                            : activeType === "armor" || activeType === "ARMOR" ? options.armorType
                                            : ["generic"];
                                 return (
                                     <div key={fullPath} className="col-span-1">
                                         <EditableSelect label="Type" value={val} optionsList={list} category={fieldName === 'type' ? 'weaponType' : fieldName as any} onChange={(v) => updateField(fullPath, v)} />
                                     </div>
                                 );
                             }
                             if (fieldName === 'damageType') return <div key={fullPath} className="col-span-1"><EditableSelect label={fieldName} value={val} optionsList={options.damageType} category="damageType" onChange={(v) => updateField(fullPath, v)} /></div>;
                             if (fieldName === 'school') return <div key={fullPath} className="col-span-1"><EditableSelect label={fieldName} value={val} optionsList={options.school} category="school" onChange={(v) => updateField(fullPath, v)} /></div>;
                             if (fieldName === 'size') return <div key={fullPath} className="col-span-1"><EditableSelect label={fieldName} value={val} optionsList={options.size} category="size" onChange={(v) => updateField(fullPath, v)} /></div>;
                             if (fieldName === 'shopType') return <div key={fullPath} className="col-span-1"><EditableSelect label={fieldName} value={val} optionsList={options.shopType} category="shopType" onChange={(v) => updateField(fullPath, v)} /></div>;

                             const fieldInputType = typeof val === 'number' || ['cost', 'weight', 'ac', 'cr', 'speed', 'level', 'supplyValue'].includes(fieldName) ? "number" : "text";
                             
                             if (typeof val === 'boolean' || ['stealthDisadvantage', 'isElemental'].includes(fieldName)) {
                                 return (
                                    <div key={fullPath} className="col-span-1 flex items-center space-x-2 h-full mt-4">
                                        <input type="checkbox" checked={val || false} onChange={(e) => updateField(fullPath, e.target.checked)} className="w-4 h-4 bg-slate-900 border-slate-700 rounded text-blue-600 focus:ring-blue-500" />
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{fieldName}</label>
                                    </div>
                                 );
                             }

                             return (
                                 <div key={fullPath} className="col-span-1">
                                     <FormInput 
                                        label={fieldName} 
                                        value={val} 
                                        type={fieldInputType}
                                        onChange={(v) => updateField(fullPath, v)} 
                                     />
                                 </div>
                             );
                         };

                         return (
                             <React.Fragment>
                                {addedFields.length > 0 && (
                                    <div className="col-span-2 grid grid-cols-2 gap-6 p-4 rounded-xl border border-blue-500/20 bg-blue-500/5 relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-2 text-[8px] font-black text-blue-500/50 tracking-[0.2em] uppercase">Specialized Payload</div>
                                        <h2 className="col-span-2 text-xs font-black text-blue-400 uppercase tracking-tighter flex items-center gap-2">
                                            <div className="w-4 h-px bg-blue-500/30" /> Added Properties
                                        </h2>
                                         {addedFields.map(f => renderField(f))}
                                    </div>
                                )}
                                
                                {inheritedFields.length > 0 && (
                                    <div className="col-span-2 grid grid-cols-2 gap-6 p-4 rounded-xl border border-slate-800 bg-slate-900/20 mt-4">
                                        <h2 className="col-span-2 text-xs font-black text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                                            <div className="w-4 h-px bg-slate-800" /> Inherited Properties (from {parentKeys.join(", ")})
                                        </h2>
                                         {inheritedFields.map(f => renderField(f))}
                                    </div>
                                )}

                                 {addedFields.length === 0 && inheritedFields.length === 0 && entityConfig.fields.map(f => renderField(f))}
                                
                                <div className="col-span-2 mt-6 pt-4 border-t border-slate-800">
                                    <div className="flex items-center space-x-2">
                                        <input type="checkbox" checked={data.aiVisibility?.allowed} onChange={(e) => updateField("aiVisibility.allowed", e.target.checked)} className="w-4 h-4 bg-slate-900 border-slate-700 rounded text-blue-600" />
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Visible to AI Services</label>
                                    </div>
                                </div>
                             </React.Fragment>
                         );
                     })()}
                </div>
            );
        } catch (e) {
            return (
                <div className="p-8 text-center">
                    <div className="text-red-400 font-mono text-xs mb-4">CORRUPTION_DETECTED: Invalid JSON structure for Form Mode.</div>
                    <button onClick={() => setViewMode("editor")} className="px-4 py-2 bg-slate-800 text-slate-200 rounded text-[10px] font-bold uppercase">Switch to Raw Editor</button>
                </div>
            );
        }
    };

    const renderAIPreview = () => {
        try {
            const data = JSON.parse(editData);
            const prohibited = data.aiVisibility?.prohibitedGenerationFields || [];
            const isLocked = (path: string) => prohibited.includes(path);
            const lockMark = (path: string, val: any) => isLocked(path) ? `${val} [LOCKED]` : val;

            // Matches getReferenceDBSummary logic
            const summary: any = { 
                id: data.id, 
                name: data.name
            };

            if (data.damage) summary.damage = data.damage;
            if (data.damageInstances) {
                summary.damage = data.damageInstances.map((di: any) => 
                    `${di.formula} ${di.type}${di.context ? ` (${di.context})` : ""}`
                ).join(" + ");
            }
            if (data.level !== undefined) summary.level = data.level;
            if (data.targeting) {
                summary.targeting = `${data.targeting.scope}${data.targeting.count ? ` (${data.targeting.count})` : ""} ${data.targeting.targetType}`;
            }
            if (data.duration) {
                summary.duration = data.duration.type === 'turns' ? `${data.duration.turns} turns` : data.duration.type;
            }
            if (data.resourceCosts) {
                // Normalize to array format if it's an object
                const costsArray = Array.isArray(data.resourceCosts)
                    ? data.resourceCosts
                    : Object.entries(data.resourceCosts).map(([type, amount]) => ({ type, amount }));
                
                summary.costs = costsArray.map((rc: any) => {
                    const isTiered = ["spell slot", "ki"].includes(rc.type?.toLowerCase() || '');
                    const levelStr = (isTiered && data.level !== undefined) ? ` (Level ${data.level})` : "";
                    return `${rc.amount} ${rc.type}${levelStr}`;
                }).join(", ");
            }
            if (data.actions) {
                summary.actions = data.actions.map((a: any) => {
                    // Normalize costs to array
                    const costsArray = Array.isArray(a.resourceCosts)
                        ? a.resourceCosts
                        : (a.resourceCosts && typeof a.resourceCosts === 'object')
                            ? Object.entries(a.resourceCosts).map(([type, amount]) => ({ type, amount }))
                            : [];
                    
                    return {
                        name: a.name,
                        damage: (a.damageInstances || []).map((di: any) => `${di.formula || di.dice} ${di.type}`).join(" + "),
                        costs: costsArray.map((rc: any) => {
                            const isTiered = ["spell slot", "ki"].includes(rc.type?.toLowerCase() || '');
                            const levelStr = (isTiered && a.level !== undefined) ? ` (Level ${a.level})` : "";
                            return `${rc.amount} ${rc.type}${levelStr}`;
                        }).join(", ")
                    };
                });
            }
            if (data.cr !== undefined) summary.cr = data.cr;
            if (data.occupation) summary.role = data.occupation;
            if (data.personalityTraits) summary.traits = data.personalityTraits;

            return (
                <div className="space-y-4">
                    <div className="p-4 bg-slate-900 border border-slate-800 rounded font-mono text-sm">
                        <div className="text-slate-500 mb-2 uppercase text-[10px] tracking-widest font-bold">What the AI actually sees:</div>
                        <pre className="text-blue-400">{JSON.stringify(summary, null, 2)}</pre>
                    </div>
                    <div className="text-xs text-slate-500 italic">
                        Fields like `origin`, `lastModified`, and private schema details are redacted to save tokens.
                    </div>
                </div>
            );
        } catch (e) {
            return <div className="text-red-400">Invalid JSON for preview</div>;
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-200 p-8 flex flex-col font-sans">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
            <div>
                <h1 className="text-4xl font-extrabold text-white tracking-tight">
                    Common Reference Library
                </h1>
                <p className="text-slate-400 mt-2 font-medium">
                    Centralized management for spells, armor, weapons, and archetypes.
                </p>
            </div>
            <div className="flex items-center gap-4">
                <button
                    onClick={fetchDB}
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-all border border-slate-700 flex items-center gap-2 group"
                >
                    <svg className={`w-4 h-4 ${isLoading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Refresh
                </button>
                <button 
                    onClick={handleSeed}
                    className="px-5 py-2.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 border border-indigo-500/30 rounded-xl font-bold transition-all active:scale-95 flex items-center gap-2"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Seed from JSON
                </button>
            </div>
        </div>
            <div className="grid grid-cols-12 gap-8 flex-1">
                {/* Left: Types & List */}
                <div className="col-span-3 flex flex-col space-y-4 h-[calc(100vh-180px)]">
                    
                    {/* Searchable Sidebar */}
                    <div className="bg-slate-900 rounded-xl border border-slate-800 flex flex-col overflow-hidden max-h-[40%] shadow-lg">
                         <div className="p-3 border-b border-slate-800 bg-slate-950/30">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500" />
                                <input 
                                    type="text" 
                                    placeholder="Filter types..." 
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-500/50 transition-colors"
                                />
                            </div>
                         </div>
                <div className="flex-1 overflow-y-auto px-2 py-4 space-y-2">
                    {(() => {
                        const renderEntityTree = (configs: Record<string, EntityGenConfig>, depth = 0) => {
                           // Use NESTED_ENGINE_CONFIG_EXPORT traversal
                           return Object.values(configs).map((config) => {
                                // Sub-Entities Logic
                                const hasSubEntities = config.subEntities && Object.keys(config.subEntities).length > 0;
                                const isGroupHeader = !config.allowReferenceDB && hasSubEntities; // Abstract container (e.g. CHARACTER, ITEM)

                                // Determine normalized forms (legacy mix)
                                const normalized = TYPE_MAPPING[config.entityType] || config.entityType.toLowerCase();
                                const isPseudoItem = !!ITEM_CATEGORIES_MAP[config.entityType];

                                const isActive = isPseudoItem 
                                    ? activeType === "ITEM" && selectedItemTypeFilter === ITEM_CATEGORIES_MAP[config.entityType]
                                    : activeType === config.entityType || activeType === normalized;

                                // Filter check: If search term exists, check if self OR any children match.
                                // Simple: check self. If group header, render if children exist.
                                const matchesSearch = config.entityType.toLowerCase().includes(searchTerm.toLowerCase());
                                // If group header and not matching, hide IF no matching children?
                                // Let's keep it simple: Render the tree.
                                
                                return (
                                    <div key={config.entityType} className="mb-1">
                                        {/* Node */}
                                        <button
                                          onClick={() => {
                                              if (config.allowReferenceDB) {
                                                  // Selectable Entity
                                                  if (isPseudoItem) {
                                                      setActiveType("ITEM" as any);
                                                      setSelectedItemTypeFilter(ITEM_CATEGORIES_MAP[config.entityType]);
                                                  } else {
                                                      setActiveType(config.entityType as any);
                                                      setSelectedItemTypeFilter(null);
                                                  }
                                                  setSelectedId(null);
                                                  setIsEditing(false);
                                              }
                                              // If group header, maybe toggle collapse? (Not implemented yet, defaulting to expanded)
                                          }}
                                          disabled={isGroupHeader} 
                                          className={`
                                              w-full text-left px-3 py-2 rounded-lg flex items-center justify-between group transition-all
                                              ${isActive ? 'bg-blue-600 shadow-lg shadow-blue-900/20' : isGroupHeader ? '' : 'hover:bg-slate-900/50'}
                                              ${isGroupHeader ? 'cursor-default' : ''}
                                          `}
                                          style={{ marginLeft: `${depth * 8}px` }}
                                        >
                                            <div className="flex items-center space-x-3">
                                                <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : isGroupHeader ? 'bg-transparent border border-slate-600' : 'bg-slate-700 group-hover:bg-slate-500'}`} />
                                                <span className={`text-[11px] uppercase tracking-wide font-bold ${isActive ? 'text-white' : isGroupHeader ? 'text-slate-500' : 'text-slate-400 group-hover:text-slate-200'}`}>
                                                    {config.entityType}
                                                </span>
                                            </div>
                                            {/* Count Badge */}
                                            {!isGroupHeader && (
                                                <span className={`text-[9px] font-mono ${isActive ? 'text-blue-200' : 'text-slate-700'}`}>
                                                     {(db as any)?.[normalized]?.length ?? (db as any)?.items?.filter((i: any) => i.itemType === ITEM_CATEGORIES_MAP[config.entityType])?.length ?? ""}
                                                </span>
                                            )}
                                        </button>

                                        {/* Children */}
                                        {hasSubEntities && (
                                            <div className="mt-1 space-y-1 relative"> 
                                                {/* Connector Line */}
                                                <div className="absolute left-[11px] top-0 bottom-2 w-px bg-slate-800/50" style={{ marginLeft: `${depth * 8}px` }}></div>
                                                {renderEntityTree(config.subEntities!, depth + 1)}
                                            </div>
                                        )}
                                    </div>
                                );
                           });
                        };

                        return renderEntityTree(NESTED_ENGINE_CONFIG_EXPORT.configs);
                    })()}
                    </div>
                    </div>


                    <div className="flex-1 bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-800 bg-slate-950/20">
                            <div className="flex justify-between items-center mb-3">
                                <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">
                                    {activeType === "ITEM" && selectedItemTypeFilter 
                                        ? Object.keys(ITEM_CATEGORIES_MAP).find(k => ITEM_CATEGORIES_MAP[k] === selectedItemTypeFilter) || selectedItemTypeFilter
                                        : activeType}
                                </h2>
                                <button 
                                    onClick={handleCreateNew}
                                    className="px-2 py-1 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 text-[9px] font-black uppercase rounded border border-blue-500/30 transition-all active:scale-95"
                                >
                                    + Add {activeType === "ITEM" && selectedItemTypeFilter 
                                        ? Object.keys(ITEM_CATEGORIES_MAP).find(k => ITEM_CATEGORIES_MAP[k] === selectedItemTypeFilter) || "ITEM"
                                        : activeType}
                                </button>
                            </div>
                            
                            {/* ITEM Sub-filtering UI - Only show if NO specific category filter is active from sidebar (future-proofing) or if explicitly viewing all items */}
                            {activeType === "ITEM" && !Object.values(ITEM_CATEGORIES_MAP).includes(selectedItemTypeFilter || "") && (
                                <div className="flex flex-wrap gap-1.5 ">
                                    <button 
                                        onClick={() => setSelectedItemTypeFilter(null)}
                                        className={`px-2 py-1 text-[8px] font-black uppercase rounded transition-all border ${!selectedItemTypeFilter ? "bg-slate-700 text-white border-slate-600" : "bg-slate-800/30 text-slate-500 border-slate-800 hover:text-slate-300"}`}
                                    >
                                        ALL
                                    </button>
                                    {ITEM_TYPES.map(type => (
                                        <button 
                                            key={type}
                                            onClick={() => setSelectedItemTypeFilter(type)}
                                            className={`px-2 py-1 text-[8px] font-black uppercase rounded transition-all border ${selectedItemTypeFilter === type ? "bg-blue-600/20 text-blue-400 border-blue-500/30" : "bg-slate-800/30 text-slate-500 border-slate-800 hover:text-slate-300"}`}
                                        >
                                            {type.replace('_', ' ')}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            {isLoading ? (
                                <div className="p-8 text-center text-slate-600 text-xs animate-pulse font-mono">LOADING_BUFFERS...</div>
                            ) : getList().length === 0 ? (
                                <div className="p-8 text-center text-slate-700 text-xs italic">No blueprints found.</div>
                            ) : (
                                getList().map((entity: any) => (
                                    <button
                                        key={entity.id}
                                        onClick={() => handleSelect(entity)}
                                        className={`w-full text-left p-4 border-b border-slate-800/50 transition-colors ${selectedId === entity.id ? "bg-blue-900/20 border-l-2 border-l-blue-500" : "hover:bg-slate-800/50"}`}
                                    >
                                        <div className="text-xs font-bold text-slate-200">{entity.name}</div>
                                        <div className="flex justify-between mt-1">
                                            <span className="text-[9px] font-mono text-slate-600 tracking-tighter">{entity.id}</span>
                                            <span className={`text-[8px] font-black uppercase px-1 rounded ${entity.origin === 'core' ? 'bg-slate-800 text-slate-400' : 'bg-amber-900/50 text-amber-500'}`}>{entity.origin}</span>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Right: Editor / Preview */}
                <div className="col-span-9 flex flex-col h-[calc(100vh-180px)] bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                    <div className="p-1 bg-slate-950/50 flex border-b border-slate-800">
                        <button 
                            onClick={() => setViewMode("form")}
                            className={`px-6 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === "form" ? "text-blue-500 border-b-2 border-blue-500" : "text-slate-600 hover:text-slate-400"}`}
                        >
                            Quick Form
                        </button>
                        <button 
                            onClick={() => setViewMode("editor")}
                            className={`px-6 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === "editor" ? "text-blue-500 border-b-2 border-blue-500" : "text-slate-600 hover:text-slate-400"}`}
                        >
                            JSON Editor
                        </button>
                        <button 
                            onClick={() => setViewMode("ai-preview")}
                            className={`px-6 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === "ai-preview" ? "text-amber-500 border-b-2 border-amber-500" : "text-slate-600 hover:text-slate-400"}`}
                        >
                            AI Perspective View
                        </button>
                    </div>

                    <div className="flex-1 overflow-hidden p-6 relative">
                        {isEditing ? (
                            <div className="h-full flex flex-col">
                                {viewMode === "editor" ? (
                                    <textarea 
                                        value={editData}
                                        onChange={(e) => setEditData(e.target.value)}
                                        className="flex-1 bg-slate-950 border border-slate-800 rounded p-4 font-mono text-xs text-blue-300 resize-none outline-none focus:ring-1 focus:ring-blue-500/50"
                                        spellCheck={false}
                                    />
                                ) : viewMode === "form" ? (
                                    <div className="flex-1 overflow-y-auto pr-2">
                                        {renderFormEditor()}
                                    </div>
                                ) : (
                                    <div className="flex-1">
                                        {renderAIPreview()}
                                    </div>
                                )}
                                
                                <div className="mt-4 flex justify-between items-center">
                                    <div className="flex space-x-2">
                                        <button onClick={handleSave} className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase rounded shadow-lg shadow-blue-900/40">Apply Mutations</button>
                                        <button onClick={() => setIsEditing(false)} className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-400 text-[10px] font-black uppercase rounded">Cancel</button>
                                    </div>
                                    {selectedId && (
                                        <button onClick={handleDelete} className="px-4 py-2 border border-red-900 text-red-700 hover:bg-red-950/30 text-[9px] font-black uppercase rounded">Delete Record</button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-slate-700 space-y-4">
                                <div className="w-16 h-16 border-2 border-slate-800 rounded-full flex items-center justify-center animate-pulse">
                                    <svg className="w-8 h-8 opacity-20" fill="currentColor" viewBox="0 0 20 20"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/><path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/></svg>
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest opacity-50">Select a record to modify telemetry</span>
                            </div>
                        )}
                    </div>

                    {(error || message) && (
                        <div className={`p-3 text-[10px] font-bold uppercase tracking-wider text-center ${error ? "bg-red-900/50 text-red-200" : "bg-blue-900/50 text-blue-200"}`}>
                            {error || message}
                        </div>
                    )}
                </div>
            </div>

            {renderEntitySelectorModal()}
            
            <style jsx>{`
                ::-webkit-scrollbar { width: 4px; }
                ::-webkit-scrollbar-track { background: transparent; }
                ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 2px; }
                ::-webkit-scrollbar-thumb:hover { background: #334155; }
            `}</style>
        </div>
    );
}
