
import React, { useState } from "react";
import { EntityNode, FieldGenConfig, GenerationSource, AIAuthority } from "@/lib/types/engineConfig";

interface EntityCardProps {
    node: EntityNode;
    depth?: number;
    parentExpanded?: boolean; // Optional if we want to force open
    // Actions
    onDeleteEntity: (entityType: string) => void;
    onUpdateEntity: (entityType: string, updates: Partial<EntityNode>) => void;
    onAddChildEntity: (name: string, parentType: string) => void;
    onAddField: (entityType: string, field: FieldGenConfig) => void;
    onUpdateField: (entityType: string, fieldName: string, updates: Partial<FieldGenConfig>) => void;
    onRemoveField: (entityType: string, fieldName: string) => void;
}

export const EntityCard: React.FC<EntityCardProps> = ({ 
    node, 
    depth = 0, 
    onDeleteEntity, 
    onUpdateEntity,
    onAddChildEntity, 
    onAddField, 
    onUpdateField, 
    onRemoveField 
}) => {
    // Local UI State (isolated to prevent parent re-renders)
    const [isExpanded, setIsExpanded] = useState(false);
    const [newFieldName, setNewFieldName] = useState('');
    const [newFieldSource, setNewFieldSource] = useState<GenerationSource>('engine');
    const [newFieldAuthority, setNewFieldAuthority] = useState<AIAuthority>('FULL_AUTHORITY');
    const [newGenStrategy, setNewGenStrategy] = useState<'set' | 'custom_distribution'>('set');
    const [newFieldIsEntity, setNewFieldIsEntity] = useState(false); // Unused in UI currently but good to have
    const [newLinkedEntityType, setNewLinkedEntityType] = useState(''); // Unused in UI currently
    const [newItemName, setNewItemName] = useState('');

    // Sorting State
    const [sortKey, setSortKey] = useState<keyof FieldGenConfig>('fieldName');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

    // Sorting Logic
    const toggleSort = (key: keyof FieldGenConfig) => {
        if (sortKey === key) {
            setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            setSortKey(key);
            setSortDir('asc');
        }
    };

    // Calculate sorted fields for display
    const sortedFields = [...node.fields].sort((a, b) => {
        const valA = String(a[sortKey] || '').toLowerCase();
        const valB = String(b[sortKey] || '').toLowerCase();
        if (valA < valB) return sortDir === 'asc' ? -1 : 1;
        if (valA > valB) return sortDir === 'asc' ? 1 : -1;
        return 0;
    });

    const SortIcon = ({ active, dir }: { active: boolean, dir: 'asc' | 'desc' }) => {
        if (!active) return <span className="opacity-20 ml-1">↕</span>;
        return <span className="text-indigo-400 ml-1">{dir === 'asc' ? '↑' : '↓'}</span>;
    };

    const handleAddFieldClick = () => {
        if (!newFieldName.trim()) return;
        onAddField(node.entityType, {
            fieldName: newFieldName.trim(),
            source: newFieldSource,
            aiAuthority: newFieldSource === 'ai' ? newFieldAuthority : undefined,
            generationStrategy: newFieldSource === 'engine' ? newGenStrategy : undefined,
            isEntity: newFieldIsEntity,
            linkedEntityType: newFieldIsEntity ? newLinkedEntityType : undefined,
            description: ""
        });
        setNewFieldName('');
        setNewFieldSource('engine'); // Reset
    };

    // Style helpers
    const cardBg = depth === 0 ? "bg-slate-900/40" : "bg-slate-950/50";
    const borderColor = depth === 0 ? "border-slate-800" : "border-slate-800/50";
    const depthPadding = depth * 24;

    return (
      <div 
        className={`rounded-2xl border ${borderColor} ${cardBg} mb-4 overflow-hidden transition-all duration-300`}
        style={{ marginLeft: `${depthPadding}px` }}
      >
        {/* Header */}
        <div 
          onClick={() => setIsExpanded(!isExpanded)}
          className={`flex items-center justify-between p-4 cursor-pointer hover:bg-slate-800/30 transition-colors ${isExpanded ? 'bg-slate-800/20' : ''}`}
        >
          <div className="flex items-center gap-4">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg shadow-lg ${
                node.entityType === 'ITEM' ? 'bg-indigo-600 text-white shadow-indigo-500/20' :
                node.entityType === 'CHARACTER' ? 'bg-amber-600 text-white shadow-amber-500/20' :
                node.entityType === 'Location' ? 'bg-emerald-600 text-white shadow-emerald-500/20' :
                depth > 0 ? "bg-slate-800 text-slate-400 border border-slate-700" : "bg-slate-800 text-slate-300"
            }`}>
               {node.entityType[0]}
            </div>
            <div>
              <div className="flex items-center gap-3">
                 <h3 className={`text-xl font-bold tracking-tight ${isExpanded ? 'text-white' : 'text-slate-300'}`}>
                    {node.entityType}
                 </h3>
                 <button 
                   onClick={(e) => { 
                       e.stopPropagation(); 
                       onDeleteEntity(node.entityType); 
                   }}
                   className="p-1 px-2 bg-red-900/10 hover:bg-red-900/30 text-red-700 hover:text-red-400 border border-transparent hover:border-red-500/30 rounded ml-2 transition-all flex items-center gap-1 group/btn"
                   title={`Delete ${node.entityType}`}
                 >
                    <span className="text-[10px] font-bold uppercase opacity-50 group-hover/btn:opacity-100">Delete</span>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                 </button>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500 font-medium mt-0.5">
                 <span>{node.fields.length} parameters</span>
                 {node.inheritsFrom && (
                    <span className="flex items-center gap-1 text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">
                        Inherits {node.inheritsFrom}
                    </span>
                 )}
                 <label onClick={e => e.stopPropagation()} className="flex items-center gap-2 cursor-pointer hover:text-slate-300 transition-colors">
                    <div className={`w-6 h-3.5 rounded-full relative transition-colors ${node.allowReferenceDB !== false ? 'bg-blue-600' : 'bg-slate-700'}`}>
                        <div className={`absolute top-0.5 w-2.5 h-2.5 bg-white rounded-full transition-all ${node.allowReferenceDB !== false ? 'left-[14px]' : 'left-0.5'}`} />
                    </div>
                    <span>REF DB VISIBLE</span>
                    <input 
                        type="checkbox" 
                        className="hidden" 
                        checked={node.allowReferenceDB !== false}
                        onChange={(e) => onUpdateEntity(node.entityType, { allowReferenceDB: e.target.checked })} 
                    />
                 </label>
              </div>
            </div>
          </div>
          <div className={`transition-transform duration-300 ${isExpanded ? 'rotate-180 text-white' : 'text-slate-600'}`}>
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </div>
        </div>

        {/* Content Body */}
        {isExpanded && (
            <div className="border-t border-slate-800/50">
                
                {/* 1. Add Field Bar */}
                <div className="p-4 bg-slate-900/30 flex flex-wrap gap-2 items-center border-b border-slate-800/30">
                     <span className="text-xs font-bold text-slate-500 uppercase mr-2">Add Field</span>
                     <input 
                        value={newFieldName}
                        onChange={e => setNewFieldName(e.target.value)}
                        placeholder="Field Name"
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 w-32 focus:border-indigo-500 outline-none"
                     />
                     <select 
                        value={newFieldSource}
                        onChange={e => setNewFieldSource(e.target.value as any)}
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-300 outline-none"
                     >
                        <option value="engine">Engine</option>
                        <option value="ai">AI</option>
                     </select>
                     
                     {newFieldSource === 'engine' && (
                        <select 
                            value={newGenStrategy}
                            onChange={e => setNewGenStrategy(e.target.value as any)}
                            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-300 outline-none"
                        >
                            <option value="set">Set Fixed</option>
                            <option value="custom_distribution">Weighted</option>
                        </select>
                     )}

                     {newFieldSource === 'ai' && (
                         <select 
                            value={newFieldAuthority}
                            onChange={e => setNewFieldAuthority(e.target.value as any)}
                            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-300 outline-none"
                        >
                            <option value="FULL_AUTHORITY">Full Auth</option>
                            <option value="SUGGEST_PLAYER">Suggest Player</option>
                            <option value="SUGGEST_ENGINE">Suggest Engine</option>
                        </select>
                     )}
                     
                     <button 
                        onClick={handleAddFieldClick}
                        disabled={!newFieldName}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded transition-colors"
                     >
                        Add Field
                     </button>

                     {/* Add Sub-Entity Button specific to this node */}
                     <div className="flex-1" />
                     <div className="flex items-center gap-2 pl-4 border-l border-slate-800">
                        <input 
                           value={newItemName}
                           onChange={e => setNewItemName(e.target.value)}
                           placeholder={`New ${node.entityType} Type...`}
                           className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 w-32 focus:border-emerald-500 outline-none"
                        />
                        <button 
                           onClick={() => {
                               onAddChildEntity(newItemName, node.entityType);
                               setNewItemName('');
                           }}
                           disabled={!newItemName}
                           className="px-3 py-1 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 disabled:opacity-50 text-xs font-bold rounded border border-emerald-500/30 transition-colors"
                        >
                           + Add Child Entity
                        </button>
                     </div>
                </div>

                {/* 2. Fields Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-500 font-bold tracking-wider">
                                <th 
                                    className="px-6 py-3 cursor-pointer hover:text-slate-300 select-none"
                                    onClick={() => toggleSort('fieldName')}
                                >
                                    Parameter <SortIcon active={sortKey === 'fieldName'} dir={sortDir} />
                                </th>
                                <th 
                                    className="px-6 py-3 cursor-pointer hover:text-slate-300 select-none"
                                    onClick={() => toggleSort('source')}
                                >
                                    Action Source <SortIcon active={sortKey === 'source'} dir={sortDir} />
                                </th>
                                <th 
                                    className="px-6 py-3 cursor-pointer hover:text-slate-300 select-none"
                                    onClick={() => toggleSort('aiAuthority')}
                                >
                                    Service Authority <SortIcon active={sortKey === 'aiAuthority'} dir={sortDir} />
                                </th>
                                <th className="px-6 py-3">Description / Context</th>
                                <th className="px-6 py-3 text-right">Delete</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                            {sortedFields.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-4 text-center text-xs text-slate-600 italic">
                                        No active parameters configured. Inherited parameters are hidden.
                                    </td>
                                </tr>
                            )}
                            {sortedFields.map((field) => (
                                <tr key={field.fieldName} className="hover:bg-indigo-500/5 transition-colors group">
                                    <td className="px-6 py-3">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs text-slate-300 font-medium bg-slate-900 px-2 py-0.5 rounded border border-slate-800">{field.fieldName}</span>
                                            {field.isEntity && <span className="text-[9px] font-black text-indigo-400 uppercase">ENT</span>}
                                            {field.type === 'list' && <span className="text-[9px] font-black text-emerald-400 uppercase bg-emerald-500/10 px-1 rounded">LIST</span>}
                                            {field.type === 'object' && <span className="text-[9px] font-black text-amber-400 uppercase bg-amber-500/10 px-1 rounded">OBJ</span>}
                                        </div>
                                        {/* Nested Fields Preview */}
                                        {field.fields && field.fields.length > 0 && (
                                            <div className="mt-2 pl-2 border-l-2 border-slate-800">
                                                <div className="text-[9px] text-slate-500 font-black uppercase mb-1">Structure</div>
                                                <div className="space-y-1">
                                                    {field.fields.map(sub => (
                                                        <div key={sub.fieldName} className="flex items-center gap-2 text-[10px] text-slate-400">
                                                            <span className="w-1 h-1 bg-slate-600 rounded-full"></span>
                                                            <span className="font-mono">{sub.fieldName}</span>
                                                            <span className="opacity-50 italic">({sub.type || 'string'})</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-6 py-3">
                                        <button 
                                            onClick={() => onUpdateField(node.entityType, field.fieldName, { source: field.source === 'engine' ? 'ai' : 'engine' })}
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border transition-colors ${field.source === 'engine' ? 'bg-indigo-900/30 text-indigo-400 border-indigo-500/30' : 'bg-amber-900/30 text-amber-400 border-amber-500/30'}`}
                                        >
                                            {field.source}
                                        </button>
                                    </td>
                                    <td className="px-6 py-3">
                                        {field.source === 'ai' ? (
                                            <select 
                                                value={field.aiAuthority}
                                                onChange={e => onUpdateField(node.entityType, field.fieldName, { aiAuthority: e.target.value as any })}
                                                className="bg-transparent text-xs text-slate-400 outline-none cursor-pointer hover:text-white"
                                            >
                                                <option value="FULL_AUTHORITY">Full Authority</option>
                                                <option value="SUGGEST_PLAYER">Suggest Player</option>
                                                <option value="SUGGEST_ENGINE">Suggest Engine</option>
                                            </select>
                                        ) : (
                                            <span className="text-[10px] text-slate-600 font-mono">SET (Engine)</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-3">
                                        <input 
                                            value={field.description || ''}
                                            onChange={e => onUpdateField(node.entityType, field.fieldName, { description: e.target.value })}
                                            placeholder="Context for generation..."
                                            className="w-full bg-transparent text-xs text-slate-400 placeholder-slate-700 outline-none focus:text-slate-200"
                                        />
                                    </td>
                                    <td className="px-6 py-3 text-right">
                                        <button 
                                            onClick={() => onRemoveField(node.entityType, field.fieldName)}
                                            className="text-slate-700 hover:text-red-500 transition-colors"
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* 3. Nested Children */}
                {node.children.length > 0 && (
                    <div className="p-4 bg-slate-950/20 border-t border-slate-800/50">
                        <div className="mb-4 text-[10px] font-black uppercase tracking-widest text-slate-600">
                             Entities inheriting from {node.entityType}
                        </div>
                        {node.children.map(child => (
                            <EntityCard 
                                key={child.entityType} 
                                node={child} 
                                depth={depth + 1}
                                onDeleteEntity={onDeleteEntity}
                                onUpdateEntity={onUpdateEntity}
                                onAddChildEntity={onAddChildEntity}
                                onAddField={onAddField}
                                onUpdateField={onUpdateField}
                                onRemoveField={onRemoveField}
                            />
                        ))}
                    </div>
                )}
            </div>
        )}
      </div>
    );
};
