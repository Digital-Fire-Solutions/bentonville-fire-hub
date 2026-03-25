import React from 'react';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0') + ':00');

export default function HourPicker({ label, value, onChange }) {
  return (
    <div>
      <p className="text-[10px] text-slate-500 uppercase tracking-wide mb-1.5">{label}</p>
      <div className="grid grid-cols-6 gap-1">
        {HOURS.map(h => (
          <button
            key={h}
            type="button"
            onClick={() => onChange(h)}
            className={`rounded-md py-1 text-[11px] font-mono font-semibold transition-all ${
              value === h
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white border border-slate-700/50'
            }`}
          >
            {h.slice(0, 2)}
          </button>
        ))}
      </div>
      <p className="text-[10px] text-slate-500 mt-1 text-center">{value} (24h)</p>
    </div>
  );
}