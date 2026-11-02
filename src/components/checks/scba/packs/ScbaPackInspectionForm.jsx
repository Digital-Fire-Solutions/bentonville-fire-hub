import React, { useState } from 'react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check, X } from 'lucide-react';
import { INSPECTION_ITEMS } from './packUtils';

const nowLocal = () => format(new Date(), "yyyy-MM-dd'T'HH:mm");

export default function ScbaPackInspectionForm({ onSave, onCancel, saving }) {
  const [results, setResults] = useState(() =>
    INSPECTION_ITEMS.reduce((acc, item) => ({ ...acc, [item.id]: 'pass' }), {})
  );
  const [performedAt, setPerformedAt] = useState(nowLocal());
  const [notes, setNotes] = useState('');

  const failed = INSPECTION_ITEMS.filter(item => results[item.id] === 'fail');

  const toggle = id => setResults(prev => ({ ...prev, [id]: prev[id] === 'pass' ? 'fail' : 'pass' }));

  return (
    <div className="p-2.5 rounded-lg bg-slate-900/70 border border-sky-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Inspected</label>
          <Input
            type="datetime-local"
            value={performedAt}
            onChange={e => setPerformedAt(e.target.value)}
            className="bg-slate-700 border-slate-600 text-white text-sm h-8"
          />
        </div>
        <div className="flex items-end">
          <p className={`text-[11px] ${failed.length ? 'text-amber-300' : 'text-emerald-300'}`}>
            {failed.length ? `${failed.length} component${failed.length === 1 ? '' : 's'} failed` : 'All components pass'}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        {INSPECTION_ITEMS.map(item => {
          const passed = results[item.id] === 'pass';
          return (
            <button
              key={item.id}
              onClick={() => toggle(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md border text-left text-[11px] ${
                passed
                  ? 'bg-slate-800/50 border-slate-700/50 text-slate-300'
                  : 'bg-red-500/10 border-red-500/40 text-red-200'
              }`}
            >
              <span className="truncate">{item.label}</span>
              <span
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] flex-shrink-0 ${
                  passed
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-red-500/20 text-red-300 border-red-500/50'
                }`}
              >
                {passed ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                {passed ? 'Pass' : 'Fail'}
              </span>
            </button>
          );
        })}
      </div>

      <Input
        placeholder="Notes (optional)"
        value={notes}
        onChange={e => setNotes(e.target.value)}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!performedAt || saving}
          onClick={() =>
            onSave({
              log_type: 'inspection',
              result: failed.length ? 'fail' : 'pass',
              performed_at: new Date(performedAt).toISOString(),
              checklist: INSPECTION_ITEMS.map(item => ({
                item_id: item.id,
                label: item.label,
                status: results[item.id],
              })),
              notes: notes.trim() || null,
            })
          }
          className="bg-emerald-600 hover:bg-emerald-700 h-7 text-xs"
        >
          <Check className="w-3.5 h-3.5 mr-1" /> {saving ? 'Saving...' : 'Save inspection'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} className="h-7 text-xs text-slate-400">
          Cancel
        </Button>
      </div>
    </div>
  );
}