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
    <div className="mb-2">
      <p className="text-slate-400 text-xs mb-1.5">Tap one to get started:</p>
      <div className="flex flex-wrap gap-1.5">
        {STARTERS.map((starter) => (
          <button
            key={starter}
            type="button"
            onClick={() => onSelect(starter)}
            disabled={disabled}
            className="px-2.5 py-1.5 rounded-full bg-slate-800/70 border border-slate-700/60 text-slate-200 text-xs hover:border-indigo-500/60 hover:text-white transition-colors disabled:opacity-40"
          >
            {starter}
          </button>
        ))}
      </div>
    </div>
  );
}