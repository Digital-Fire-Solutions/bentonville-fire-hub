import React from 'react';

const STARTERS = [
  'When do I work next?',
  'Request a day off',
  'Swap a shift with someone',
  "Who's short staffed this week?",
  'Any open callbacks?',
];

export default function AssistantStarters({ onSelect, disabled }) {
  return (
    <div className="mb-2 flex gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none]">
      {STARTERS.map((starter) => (
        <button
          key={starter}
          type="button"
          onClick={() => onSelect(starter)}
          disabled={disabled}
          className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-800/70 border border-slate-700/60 text-slate-300 text-[11px] hover:border-indigo-500/60 hover:text-white transition-colors disabled:opacity-40"
        >
          {starter}
        </button>
      ))}
    </div>
  );
}