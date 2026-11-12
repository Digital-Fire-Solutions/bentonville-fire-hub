import React from 'react';
import { X } from 'lucide-react';

function ChipGroup({ label, options, values, onToggle }) {
  if (!options.length) return null;
  return (
    <div className="flex items-start gap-2">
      <span className="text-[10px] uppercase tracking-widest text-slate-500 shrink-0 w-16 pt-1.5">{label}</span>
      <div className="flex flex-wrap gap-1.5 min-w-0">
        {options.map(o => {
          const active = values.includes(o.value);
          return (
            <button
              key={o.value}
              onClick={() => onToggle(o.value)}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-all ${
                active
                  ? `${o.className} ring-1 ring-white/30`
                  : 'bg-slate-800/60 border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function DirectoryFilters({ groups, selected, onToggle, onClear }) {
  const hasSelection = groups.some(g => (selected[g.key] || []).length > 0);

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3 mb-4 space-y-2">
      {groups.map(g => (
        <ChipGroup
          key={g.key}
          label={g.label}
          options={g.options}
          values={selected[g.key] || []}
          onToggle={(v) => onToggle(g.key, v)}
        />
      ))}
      {hasSelection && (
        <button
          onClick={onClear}
          className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-white pt-0.5"
        >
          <X className="w-3 h-3" /> Clear filters
        </button>
      )}
    </div>
  );
}