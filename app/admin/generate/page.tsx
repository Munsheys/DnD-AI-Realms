"use client";

import React, { useState } from "react";
import { 
  simulateItemGeneration, 
  simulateCharacterGeneration,
  simulateLocationGeneration,
  simulateQuestGeneration,
  simulateSpellGeneration,
  simulateEffectGeneration,
  simulatePlayerGeneration,
  ItemSimOptions, 
  CharacterSimOptions,
  LocationSimOptions,
  QuestSimOptions,
  SpellSimOptions,
  EffectSimOptions,
  PlayerSimOptions
} from "@/lib/game/generationSim";
import { 
  WorldEntity, 
  ItemData, 
  NPCData, 
  EnemyData, 
  LocationData,
  QuestData,
  SpellData,
  EffectData,
  PlayerData,
  EntityType,
  Race,
  Class,
  ItemRarity,
  CharacterStats,
  BackgroundType
} from "@/lib/types/entity";

type TabType = EntityType;

const RACES: Race[] = ["human", "elf", "drow", "half-elf", "half-orc", "halfling", "dwarf", "gnome", "tiefling", "githyanki", "dragonborn"];
const CLASSES: Class[] = ["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"];
const RARITIES: ItemRarity[] = ["common", "uncommon", "rare", "very rare", "legendary", "story"];
const BACKGROUNDS: BackgroundType[] = ["acolyte", "charlatan", "criminal", "entertainer", "folk hero", "guild artisan", "haunted one", "noble", "outlander", "sage", "soldier", "urchin"];

// Reusable Components
const ModeToggle = ({ label, isManual, onToggle }: { label: string, isManual: boolean, onToggle: (v: boolean) => void }) => (
    <div className="flex items-center justify-between bg-slate-800 p-3 rounded mb-2 border border-slate-700">
        <span className="text-xs font-bold text-slate-400 uppercase">{label}</span>
        <div className="flex bg-slate-900 rounded p-1">
            <button onClick={() => onToggle(false)} className={`px-3 py-1 text-xs rounded ${!isManual ? 'bg-blue-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>Random</button>
            <button onClick={() => onToggle(true)} className={`px-3 py-1 text-xs rounded ${isManual ? 'bg-blue-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>Manual</button>
        </div>
    </div>
);

const StatsInput = ({ values, onChange }: { values: CharacterStats, onChange: (s: CharacterStats) => void }) => (
    <div className="grid grid-cols-3 gap-2">
        {Object.entries(values).map(([stat, val]) => (
            <div key={stat} className="flex flex-col">
                <label className="text-[10px] uppercase text-slate-500 font-bold mb-1">{stat}</label>
                <input 
                    type="number" 
                    min="1" max="30"
                    value={val}
                    onChange={(e) => onChange({...values, [stat]: parseInt(e.target.value) || 10})}
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-sm text-center focus:ring-1 focus:ring-blue-500 outline-none"
                />
            </div>
        ))}
    </div>
);

export default function AdminGeneratePage() {
  const [activeTab, setActiveTab] = useState<TabType>("item");
  const [generatedEntity, setGeneratedEntity] = useState<WorldEntity | null>(null);

  // -- UI STATE --
  const [statsModeManual, setStatsModeManual] = useState(true);
  const [propsModeManual, setPropsModeManual] = useState(true);

  // -- OPTIONS STATE --
  const [itemOptions, setItemOptions] = useState<ItemSimOptions>({
    name: "New Item", theme: "", rarity: "common", type: "weapon",
    manualProperties: { twoHanded: false, finesse: false, light: false, heavy: false },
    manualDamage: "1d8", // Legacy/fallback
    manualDamageDiceCount: 1,
    manualDamageDiceValue: 8,
    manualDamageType: "slashing",
    manualHandedness: "one-handed",
    manualWeaponCategory: "simple",
    manualScaling: "str",
    manualEnchantment: 0,
    manualDescription: "",
    manualSceneContext: ""
  });

  const [charOptions, setCharOptions] = useState<CharacterSimOptions>({
    name: "New Character", type: "enemy", level: 1, theme: "Generic", race: "human", class: "fighter",
    manualStats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    manualDescription: "",
    manualGold: 0,
    manualXp: 0,
    manualSkills: [],
    manualSpellSlots: {},
    manualInventory: [],
    manualAffinity: {}
  });

  const [playerOptions, setPlayerOptions] = useState<PlayerSimOptions>({
    name: "New Player", race: "human", class: "fighter", level: 1,
    manualStats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    manualDescription: "",
    manualGold: 10,
    manualSkills: [],
    manualSpellSlots: {}
  });
  
  const [locOptions, setLocOptions] = useState<LocationSimOptions>({ 
    name: "New Location", theme: "", difficultyRating: 3, manualDescription: "",
    manualFeatures: [], manualDangerLevel: 0, manualConnectedLocations: []
  });

  const [questOptions, setQuestOptions] = useState<QuestSimOptions>({ 
    name: "New Quest", theme: "", difficulty: "medium", manualDescription: "",
    manualObjectives: [], manualRewards: []
  });

  const [spellOptions, setSpellOptions] = useState<SpellSimOptions>({ 
    name: "New Spell", school: "evocation", level: 1, manualDescription: "",
    manualCastingTime: "action",
    manualDamageDiceCount: 1, manualDamageDiceValue: 8,
    manualDuration: "instant"
  });

  const [effectOptions, setEffectOptions] = useState<EffectSimOptions>({ 
    name: "New Effect", type: "condition", duration: 3, manualDescription: "",
    manualMechanicalEffect: ""
  });


  const handleGenerate = () => {
    let entity: WorldEntity | null = null;
    
    // Prepare options with proper manual/random flags
    const finalItemOptions: ItemSimOptions = {
        ...itemOptions,
        manualProperties: propsModeManual ? itemOptions.manualProperties : undefined,
        manualDamageDiceCount: propsModeManual ? itemOptions.manualDamageDiceCount : undefined,
        manualDamageDiceValue: propsModeManual ? itemOptions.manualDamageDiceValue : undefined,
        manualHandedness: propsModeManual ? itemOptions.manualHandedness : undefined,
        manualWeaponCategory: propsModeManual ? itemOptions.manualWeaponCategory : undefined,
        manualScaling: propsModeManual ? itemOptions.manualScaling : undefined,
        manualEnchantment: propsModeManual ? itemOptions.manualEnchantment : undefined,
    };

    const finalCharOptions: CharacterSimOptions = {
        ...charOptions,
        manualStats: statsModeManual ? charOptions.manualStats : undefined,
        // Always pass these if they are set (even if empty, they override)
        manualGold: statsModeManual ? charOptions.manualGold : undefined,
        manualXp: statsModeManual ? charOptions.manualXp : undefined,
        manualSkills: statsModeManual ? charOptions.manualSkills : undefined,
    };

    const finalPlayerOptions: PlayerSimOptions = {
        ...playerOptions,
        manualStats: statsModeManual ? playerOptions.manualStats : undefined,
        manualGold: statsModeManual ? playerOptions.manualGold : undefined,
        manualSkills: statsModeManual ? playerOptions.manualSkills : undefined,
    };

    switch (activeTab) {
      case "item": entity = simulateItemGeneration(finalItemOptions); break;
      case "npc": 
      case "enemy": entity = simulateCharacterGeneration(finalCharOptions); break;
      case "location": entity = simulateLocationGeneration(locOptions); break;
      case "quest": entity = simulateQuestGeneration(questOptions); break;
      case "spell": entity = simulateSpellGeneration(spellOptions); break;
      case "effect": entity = simulateEffectGeneration(effectOptions); break;
      case "player": entity = simulatePlayerGeneration(finalPlayerOptions); break;
    }
    setGeneratedEntity(entity);
  };

  // Generic Change Handler for current options
  const updateDesc = (val: string) => {
      if (activeTab === "item") setItemOptions({...itemOptions, manualDescription: val});
      else if (activeTab === "npc" || activeTab === "enemy") setCharOptions({...charOptions, manualDescription: val});
      else if (activeTab === "player") setPlayerOptions({...playerOptions, manualDescription: val});
      else if (activeTab === "location") setLocOptions({...locOptions, manualDescription: val});
      else if (activeTab === "quest") setQuestOptions({...questOptions, manualDescription: val});
      else if (activeTab === "spell") setSpellOptions({...spellOptions, manualDescription: val});
      else if (activeTab === "effect") setEffectOptions({...effectOptions, manualDescription: val});
  };

  const currentDesc = () => {
       if (activeTab === "item") return itemOptions.manualDescription;
      else if (activeTab === "npc" || activeTab === "enemy") return charOptions.manualDescription;
      else if (activeTab === "player") return playerOptions.manualDescription;
      else if (activeTab === "location") return locOptions.manualDescription;
      else if (activeTab === "quest") return questOptions.manualDescription;
      else if (activeTab === "spell") return spellOptions.manualDescription;
      else if (activeTab === "effect") return effectOptions.manualDescription;
      return "";
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Deep Entity Creator</h1>
          <p className="text-slate-400">Explicitly configure generation parameters or roll the dice.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Controls Panel */}
          <div className="space-y-6">
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <div className="flex border-b border-slate-700 overflow-x-auto">
                {(["item", "enemy", "npc", "player", "location", "quest", "spell", "effect"] as const).map((tab) => (
                  <button 
                    key={tab}
                    onClick={() => {
                        setActiveTab(tab);
                        if (tab === "enemy") setCharOptions(p => ({...p, type: "enemy"}));
                        if (tab === "npc") setCharOptions(p => ({...p, type: "npc"}));
                    }}
                    className={`whitespace-nowrap py-3 px-5 text-xs font-bold uppercase tracking-wider transition-colors ${activeTab === tab ? "bg-blue-600 text-white" : "hover:bg-slate-700 text-slate-400"}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="p-6 space-y-4">
                
                {/* GLOBAL: Description */}
                <div>
                    <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">Description</label>
                        <button onClick={() => updateDesc("")} className="text-[10px] text-blue-400 hover:text-blue-300 uppercase">Clear (Use AI Gen)</button>
                    </div>
                    <textarea 
                        value={currentDesc() || ""}
                        onChange={(e) => updateDesc(e.target.value)}
                        className="input-field h-24 resize-none"
                        placeholder="[Optional] Enter a manual description. Leave empty to have AI generate one based on properties..."
                    />
                </div>

                {/* ITEM CONTROLS */}
                {activeTab === "item" && (
                  <div className="space-y-4">
                    <input type="text" value={itemOptions.name} onChange={(e) => setItemOptions({...itemOptions, name: e.target.value})} className="input-field" placeholder="Item Name" />
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                             <label className="text-[10px] uppercase font-bold text-slate-500">Theme</label>
                             <input type="text" value={itemOptions.theme} onChange={(e) => setItemOptions({...itemOptions, theme: e.target.value})} className="input-field" placeholder="Visual Theme (e.g. Elven)" />
                        </div>
                        <div className="space-y-1">
                             <label className="text-[10px] uppercase font-bold text-slate-500">Scene Context</label>
                             <input type="text" value={itemOptions.manualSceneContext} onChange={(e) => setItemOptions({...itemOptions, manualSceneContext: e.target.value})} className="input-field" placeholder="AI Context (e.g. Boss Loot)" />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <select value={itemOptions.type} onChange={(e) => setItemOptions({...itemOptions, type: e.target.value as any})} className="input-field">
                            <option value="weapon">Weapon</option>
                            <option value="armor">Armor</option>
                            <option value="consumable">Consumable</option>
                            <option value="tool">Tool</option>
                        </select>
                        <select value={itemOptions.rarity} onChange={(e) => setItemOptions({...itemOptions, rarity: e.target.value as any})} className="input-field capitalize">
                            {RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                    </div>

                    {itemOptions.type === "weapon" && (
                        <div className="mt-4 border-t border-slate-700 pt-4">
                            <ModeToggle label="Combat Stats" isManual={propsModeManual} onToggle={setPropsModeManual} />
                            {propsModeManual && (
                                <div className="space-y-3 bg-slate-900/50 p-3 rounded">
                                    {/* NEW: Split Damage Field */}
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="flex items-center space-x-2">
                                            <input 
                                                type="number" 
                                                min="1" max="10"
                                                value={itemOptions.manualDamageDiceCount} 
                                                onChange={e => setItemOptions({...itemOptions, manualDamageDiceCount: parseInt(e.target.value) || 1})} 
                                                className="input-field text-center w-16" 
                                            />
                                            <span className="text-slate-500 font-bold">d</span>
                                            <select 
                                                value={itemOptions.manualDamageDiceValue} 
                                                onChange={e => setItemOptions({...itemOptions, manualDamageDiceValue: parseInt(e.target.value)})} 
                                                className="input-field flex-1"
                                            >
                                                <option value="4">4</option>
                                                <option value="6">6</option>
                                                <option value="8">8</option>
                                                <option value="10">10</option>
                                                <option value="12">12</option>
                                                <option value="20">20</option>
                                            </select>
                                        </div>
                                        <select value={itemOptions.manualDamageType} onChange={e => setItemOptions({...itemOptions, manualDamageType: e.target.value})} className="input-field text-xs capitalize">
                                            <option value="slashing">Slashing</option>
                                            <option value="piercing">Piercing</option>
                                            <option value="bludgeoning">Bludgeoning</option>
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <select value={itemOptions.manualHandedness} onChange={e => setItemOptions({...itemOptions, manualHandedness: e.target.value as any})} className="input-field text-xs capitalize">
                                            <option value="one-handed">One-Handed</option>
                                            <option value="two-handed">Two-Handed</option>
                                            <option value="versatile">Versatile</option>
                                        </select>
                                        <select value={itemOptions.manualWeaponCategory} onChange={e => setItemOptions({...itemOptions, manualWeaponCategory: e.target.value as any})} className="input-field text-xs capitalize">
                                            <option value="simple">Simple</option>
                                            <option value="martial">Martial</option>
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <select value={itemOptions.manualScaling} onChange={e => setItemOptions({...itemOptions, manualScaling: e.target.value as any})} className="input-field text-xs capitalize">
                                            <option value="str">Strength</option>
                                            <option value="dex">Dexterity</option>
                                            <option value="int">Intelligence</option>
                                            <option value="wis">Wisdom</option>
                                            <option value="cha">Charisma</option>
                                        </select>
                                         <select value={itemOptions.manualEnchantment} onChange={e => setItemOptions({...itemOptions, manualEnchantment: parseInt(e.target.value)})} className="input-field text-xs capitalize">
                                            <option value={0}>No Enchantment</option>
                                            <option value={1}>+1</option>
                                            <option value={2}>+2</option>
                                            <option value={3}>+3</option>
                                        </select>
                                    </div>

                                    <div className="flex gap-4 border-t border-slate-700 pt-2 mt-2 flex-wrap">
                                        <label className="flex items-center text-xs text-slate-400"><input type="checkbox" checked={itemOptions.manualProperties?.finesse} onChange={e => setItemOptions({...itemOptions, manualProperties: {...itemOptions.manualProperties, finesse: e.target.checked}})} className="mr-2"/> Finesse</label>
                                        <label className="flex items-center text-xs text-slate-400"><input type="checkbox" checked={itemOptions.manualProperties?.light} onChange={e => setItemOptions({...itemOptions, manualProperties: {...itemOptions.manualProperties, light: e.target.checked}})} className="mr-2"/> Light</label>
                                        <label className="flex items-center text-xs text-slate-400"><input type="checkbox" checked={itemOptions.manualProperties?.heavy} onChange={e => setItemOptions({...itemOptions, manualProperties: {...itemOptions.manualProperties, heavy: e.target.checked}})} className="mr-2"/> Heavy</label>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                  </div>
                )}

                {/* CHARACTER CONTROLS */}
                {(activeTab === "enemy" || activeTab === "npc" || activeTab === "player") && (
                   <div className="space-y-4">
                     <input type="text" 
                        value={activeTab === 'player' ? playerOptions.name : charOptions.name} 
                        onChange={(e) => activeTab === 'player' ? setPlayerOptions({...playerOptions, name: e.target.value}) : setCharOptions({...charOptions, name: e.target.value})} 
                        className="input-field" placeholder="Name"/>
                     
                     <div className="grid grid-cols-2 gap-4">
                       <select value={activeTab === 'player' ? playerOptions.race : charOptions.race} onChange={(e) => activeTab === 'player' ? setPlayerOptions({...playerOptions, race: e.target.value as any}) : setCharOptions({...charOptions, race: e.target.value as any})} className="input-field capitalize">
                           {RACES.map(r => <option key={r} value={r}>{r}</option>)}
                       </select>
                       <select value={activeTab === 'player' ? playerOptions.class : charOptions.class} onChange={(e) => activeTab === 'player' ? setPlayerOptions({...playerOptions, class: e.target.value as any}) : setCharOptions({...charOptions, class: e.target.value as any})} className="input-field capitalize">
                            {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                       </select>
                     </div>
                     
                     {activeTab === 'player' && (
                         <select value={playerOptions.manualBackground || ""} onChange={(e) => setPlayerOptions({...playerOptions, manualBackground: e.target.value as any})} className="input-field capitalize">
                             <option value="">[Random Background]</option>
                             {BACKGROUNDS.map(b => <option key={b} value={b}>{b}</option>)}
                         </select>
                     )}

                     <div className="mt-4 border-t border-slate-700 pt-4">
                        <ModeToggle label="Ability Scores" isManual={statsModeManual} onToggle={setStatsModeManual} />
                        {statsModeManual && (
                            <div className="bg-slate-900/50 p-3 rounded space-y-4">
                                <StatsInput 
                                    values={activeTab === 'player' ? (playerOptions.manualStats!) : (charOptions.manualStats!)} 
                                    onChange={(s) => activeTab === 'player' ? setPlayerOptions({...playerOptions, manualStats: s}) : setCharOptions({...charOptions, manualStats: s})}
                                />
                                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800">
                                    <div className="space-y-1">
                                        <label className="text-[10px] uppercase font-bold text-slate-500">Gold</label>
                                        <input type="number" 
                                            value={activeTab === 'player' ? playerOptions.manualGold : charOptions.manualGold} 
                                            onChange={e => activeTab === 'player' ? setPlayerOptions({...playerOptions, manualGold: +e.target.value}) : setCharOptions({...charOptions, manualGold: +e.target.value})} 
                                            className="input-field" 
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] uppercase font-bold text-slate-500">XP</label>
                                        <input type="number" 
                                            value={activeTab === 'player' ? 0 : charOptions.manualXp} 
                                            onChange={e => activeTab !== 'player' && setCharOptions({...charOptions, manualXp: +e.target.value})} 
                                            className="input-field" 
                                            disabled={activeTab === 'player'}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                     </div>
                 </div>
                )}

                {/* LOCATIONS */}
                {activeTab === "location" && (
                    <div className="space-y-4">
                        <input value={locOptions.name} onChange={e => setLocOptions({...locOptions, name: e.target.value})} className="input-field" placeholder="Name" />
                        <div className="grid grid-cols-2 gap-4">
                            <input type="text" value={locOptions.theme} onChange={e => setLocOptions({...locOptions, theme: e.target.value})} className="input-field" placeholder="Theme" />
                            <div className="flex items-center space-x-2">
                                <label className="text-xs text-slate-500 uppercase font-bold">Difficulty</label>
                                <input type="number" value={locOptions.difficultyRating} onChange={e => setLocOptions({...locOptions, difficultyRating: +e.target.value})} className="input-field text-center" />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-500">Features (Comma Separated)</label>
                            <input type="text" value={locOptions.manualFeatures?.join(", ")} onChange={e => setLocOptions({...locOptions, manualFeatures: e.target.value.split(",").map(s => s.trim())})} className="input-field" placeholder="Dim Light, Echoing..." />
                        </div>
                    </div>
                )}

                {/* QUESTS */}
                {activeTab === "quest" && (
                    <div className="space-y-4">
                        <input value={questOptions.name} onChange={e => setQuestOptions({...questOptions, name: e.target.value})} className="input-field" placeholder="Quest Name" />
                        <div className="grid grid-cols-2 gap-4">
                            <input type="text" value={questOptions.theme} onChange={e => setQuestOptions({...questOptions, theme: e.target.value})} className="input-field" placeholder="Quest Theme" />
                            <select value={questOptions.difficulty} onChange={e => setQuestOptions({...questOptions, difficulty: e.target.value as any})} className="input-field">
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                                <option value="deadly">Deadly</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-500">Objectives (Comma Separated)</label>
                            <input type="text" value={questOptions.manualObjectives?.join(", ")} onChange={e => setQuestOptions({...questOptions, manualObjectives: e.target.value.split(",").map(s => s.trim())})} className="input-field" placeholder="Kill Goblins, Find Ring..." />
                        </div>
                    </div>
                )}

                {/* SPELLS */}
                {activeTab === "spell" && (
                    <div className="space-y-4">
                        <input value={spellOptions.name} onChange={e => setSpellOptions({...spellOptions, name: e.target.value})} className="input-field" placeholder="Spell Name" />
                        <div className="grid grid-cols-3 gap-2">
                            <select value={spellOptions.school} onChange={e => setSpellOptions({...spellOptions, school: e.target.value as any})} className="input-field capitalize">
                                <option value="evocation">Evocation</option>
                                <option value="abjuration">Abjuration</option>
                                <option value="conjuration">Conjuration</option>
                                <option value="divination">Divination</option>
                                <option value="enchantment">Enchantment</option>
                                <option value="illusion">Illusion</option>
                                <option value="necromancy">Necromancy</option>
                                <option value="transmutation">Transmutation</option>
                            </select>
                            <select value={spellOptions.level} onChange={e => setSpellOptions({...spellOptions, level: +e.target.value})} className="input-field">
                                <option value={0}>Cantrip</option>
                                {[1,2,3,4,5,6,7,8,9].map(l => <option key={l} value={l}>Level {l}</option>)}
                            </select>
                            <select value={spellOptions.manualCastingTime} onChange={e => setSpellOptions({...spellOptions, manualCastingTime: e.target.value as any})} className="input-field capitalize">
                                <option value="action">Action</option>
                                <option value="bonus action">Bonus Action</option>
                                <option value="reaction">Reaction</option>
                            </select>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="flex items-center space-x-2">
                                <label className="text-[10px] uppercase font-bold text-slate-500">Damage</label>
                                <input type="number" min="1" max="20" value={spellOptions.manualDamageDiceCount} onChange={e => setSpellOptions({...spellOptions, manualDamageDiceCount: +e.target.value})} className="input-field text-center w-16" />
                                <span className="text-slate-500">d</span>
                                <select value={spellOptions.manualDamageDiceValue} onChange={e => setSpellOptions({...spellOptions, manualDamageDiceValue: +e.target.value})} className="input-field">
                                    {[4,6,8,10,12,20].map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <div className="flex items-center space-x-2">
                                <label className="text-[10px] uppercase font-bold text-slate-500">Duration</label>
                                <select value={spellOptions.manualDuration === "instant" ? "instant" : "turns"} onChange={e => setSpellOptions({...spellOptions, manualDuration: e.target.value === "instant" ? "instant" : 1})} className="input-field">
                                    <option value="instant">Instant (Once)</option>
                                    <option value="turns">Turns</option>
                                </select>
                                {spellOptions.manualDuration !== "instant" && (
                                    <input type="number" min="1" max="100" value={spellOptions.manualDuration} onChange={e => setSpellOptions({...spellOptions, manualDuration: +e.target.value})} className="input-field w-16 text-center" />
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* EFFECTS */}
                {activeTab === "effect" && (
                    <div className="space-y-4">
                        <input value={effectOptions.name} onChange={e => setEffectOptions({...effectOptions, name: e.target.value})} className="input-field" placeholder="Effect Name" />
                        <div className="grid grid-cols-2 gap-4">
                            <select value={effectOptions.type} onChange={e => setEffectOptions({...effectOptions, type: e.target.value as any})} className="input-field capitalize">
                                <option value="condition">Condition</option>
                                <option value="buff">Buff</option>
                                <option value="debuff">Debuff</option>
                                <option value="environmental">Environmental</option>
                            </select>
                            <input type="number" value={effectOptions.duration} onChange={e => setEffectOptions({...effectOptions, duration: +e.target.value})} className="input-field" placeholder="Duration (Rounds)" />
                        </div>
                        <input type="text" value={effectOptions.manualMechanicalEffect} onChange={e => setEffectOptions({...effectOptions, manualMechanicalEffect: e.target.value})} className="input-field" placeholder="Mechanical Effect (e.g. Advantage on..." />
                    </div>
                )}

                <button 
                  onClick={handleGenerate}
                  className="w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-lg shadow-lg shadow-blue-900/40 transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  Generate {activeTab.toUpperCase()}
                </button>
              </div>
            </div>

            {/* PREVIEW */}
            <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
              <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4">Entity Preview</h2>
              {generatedEntity ? (
                <div className="p-5 bg-slate-900 rounded-lg border border-slate-700 relative overflow-hidden group">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-white group-hover:text-blue-400 transition-colors uppercase tracking-tight">{generatedEntity.name}</h3>
                      <div className="flex space-x-2 text-xs font-mono uppercase mt-1">
                        <span className="text-blue-500">{generatedEntity.type}</span>
                        {(generatedEntity.type === 'item') && (
                            <>
                                <span className="text-amber-400">{(generatedEntity.data as ItemData).rarity}</span>
                                {(generatedEntity.data as ItemData).weaponType && <span className="text-slate-500">{(generatedEntity.data as ItemData).weaponType}</span>}
                            </>
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="text-slate-400 text-sm mb-6 leading-relaxed italic border-l-2 border-slate-700 pl-3">
                    {generatedEntity.description}
                  </p>
                  
                   {/* Item Props Preview */}
                    {generatedEntity.type === "item" && (
                      <div className="grid grid-cols-2 gap-4">
                        {(generatedEntity.data as ItemData).properties?.damage && (
                          <div className="stat-box">
                            <span className="stat-label">Damage</span>
                            <span className="stat-value text-red-400">{(generatedEntity.data as ItemData).properties?.damage}</span>
                            <span className="text-[10px] text-slate-500">{(generatedEntity.data as ItemData).properties?.damageType}</span>
                          </div>
                        )}
                        {(generatedEntity.data as ItemData).properties?.enchantmentLevel ? (
                             <div className="stat-box">
                                <span className="stat-label">Enchantment</span>
                                <span className="stat-value text-purple-400">+{ (generatedEntity.data as ItemData).properties?.enchantmentLevel}</span>
                             </div>
                        ) : null}
                         {(generatedEntity.data as ItemData).properties?.twoHanded && <div className="stat-box"><span className="text-orange-400 font-bold uppercase text-xs">Two-Handed</span></div>}
                         {(generatedEntity.data as ItemData).properties?.versatile && <div className="stat-box"><span className="text-teal-400 font-bold uppercase text-xs">Versatile</span></div>}
                         {(generatedEntity.data as ItemData).spellId && (
                           <div className="stat-box col-span-2">
                                <span className="stat-label">Stored Magic</span>
                                <div className="flex items-center space-x-2">
                                    <span className="stat-value text-blue-400">{(generatedEntity.data as ItemData).isScroll ? "Spell Scroll" : "Enchanted Item"}</span>
                                    {(generatedEntity.data as ItemData).castLevel !== undefined && <span className="text-[10px] text-slate-500 font-mono">Lvl {(generatedEntity.data as ItemData).castLevel}</span>}
                                </div>
                           </div>
                         )}
                      </div>
                    )}

                    {/* Stats Preview */}
                    {['player','npc','enemy'].includes(generatedEntity.type) && (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center text-xs font-mono">
                                <span className="text-slate-500 uppercase">HP: <span className="text-red-400">{(generatedEntity.data as any).hp}/{(generatedEntity.data as any).maxHp}</span></span>
                                <span className="text-slate-500 uppercase">Level: <span className="text-blue-400">{(generatedEntity.data as any).level}</span></span>
                                <span className="text-slate-500 uppercase">Gold: <span className="text-amber-400">{(generatedEntity.data as any).gold}</span></span>
                            </div>
                            <div className="grid grid-cols-6 gap-2 mb-4">
                                {Object.entries((generatedEntity.data as any).stats).map(([stat, val]) => (
                                    <div key={stat} className="bg-slate-800 rounded p-1 text-center border border-slate-700">
                                        <div className="text-[9px] text-slate-500 uppercase font-bold">{stat}</div>
                                        <div className={`text-sm font-bold ${(val as number) > 14 ? 'text-green-400' : 'text-slate-300'}`}>{val as number}</div>
                                    </div>
                                ))}
                            </div>

                            {/* Discrete Spell Slots Preview */}
                            {(generatedEntity.data as any).spellSlots && Object.keys((generatedEntity.data as any).spellSlots).length > 0 && (
                                <div className="mt-2 pt-2 border-t border-slate-800">
                                    <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Available Spell Slots</label>
                                    <div className="flex gap-2 flex-wrap">
                                        {Object.entries((generatedEntity.data as any).spellSlots).map(([lvl, info]: [string, any]) => (
                                            <div key={lvl} className="bg-slate-800 px-2 py-1 rounded border border-slate-700 flex items-center space-x-2">
                                                <span className="text-[9px] text-slate-400">Lvl {lvl}</span>
                                                <span className="text-xs font-bold text-blue-400">{info.current}/{info.max}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-1 text-[9px] text-slate-600 italic">Level 0 (Cantrips) are cast at-will.</div>
                                </div>
                            )}
                        </div>
                    )}
                    
                    {/* Spell Preview */}
                    {generatedEntity.type === "spell" && (
                        <div className="grid grid-cols-2 gap-4">
                            <div className="stat-box">
                                <span className="stat-label">School</span>
                                <span className="stat-value text-purple-400 capitalize">{(generatedEntity.data as SpellData).school}</span>
                            </div>
                            <div className="stat-box">
                                <span className="stat-label">Casting Time</span>
                                <span className="stat-value text-emerald-400 capitalize">{(generatedEntity.data as SpellData).castingTime}</span>
                            </div>
                            <div className="stat-box">
                                <span className="stat-label">Level</span>
                                <span className="stat-value text-blue-400">{(generatedEntity.data as SpellData).level === 0 ? "Cantrip" : `Level ${(generatedEntity.data as SpellData).level}`}</span>
                            </div>
                             <div className="stat-box">
                                <span className="stat-label">Duration</span>
                                <span className="stat-value text-slate-400 capitalize">
                                    {(generatedEntity.data as SpellData).duration === "instant" ? "Once" : `${(generatedEntity.data as SpellData).duration} Turns`}
                                </span>
                            </div>
                        </div>
                    )}
                </div>
              ) : (
                <div className="h-48 border-2 border-dashed border-slate-700 rounded-lg flex items-center justify-center text-slate-500 text-sm italic">
                  Prepare configuration...
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-700 overflow-hidden flex flex-col h-[700px]">
             <div className="p-4 bg-slate-900 border-b border-slate-800 font-mono text-xs text-slate-500">JSON Output</div>
             <div className="p-6 flex-1 overflow-auto font-mono text-xs">
              {generatedEntity ? <pre className="text-blue-300">{JSON.stringify(generatedEntity, null, 2)}</pre> : null}
            </div>
          </div>
        </div>
      </div>
       <style jsx>{`
        .input-field { @apply w-full bg-slate-900 border border-slate-700 rounded-md px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none placeholder:text-slate-600; }
        .stat-box { @apply p-3 bg-slate-800/50 rounded-md border border-slate-700/50 flex flex-col items-center justify-center; }
        .stat-label { @apply block text-[10px] text-slate-500 uppercase; }
        .stat-value { @apply text-lg font-bold font-mono; }
      `}</style>
    </div>
  );
}
