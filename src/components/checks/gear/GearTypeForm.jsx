import React, { useState } from 'react';
import { Input } from '../../ui/input';
import { Button } from '../../ui/button';
import { Check } from 'lucide-react';

const FIELDS = [
  { key: 'track_serial', label: 'Serial / ID' },
  { key: 'track_size', label: 'Size' },
  { key: 'track_expiration', label: 'Expiration' },
];

export default function GearTypeForm({ initial = {}, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    name: '',
    description: '',
    track_serial: true,
    track_size: false,
    track_expiration: false,
    ...initial,
  });

  return (
    <div className="p-3 rounded-lg bg-slate-800/60 border border-cyan-500/30 space-y-2">
      <Input
        placeholder="Item name (e.g. Bottle 2)"
        value={form.name}
        onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />
      <Input
        placeholder="Helper text shown to crew (optional)"
        value={form.description}
        onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <div>
        <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-1.5">Crew fills in</p>
        <div className="flex flex-wrap gap-1.5">
          {FIELDS.map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setForm(p => ({ ...p, [f.key]: !p[f.key] }))}
              className={`px-2 py-1 rounded-md text-[11px] border transition-colors ${
                form[f.key]
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200'
                  : 'bg-slate-700/50 border-slate-600 text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
          <span className="px-2 py-1 rounded-md text-[11px] border bg-slate-700/50 border-slate-600 text-slate-400">
            Condition always
          </span>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!form.name.trim() || saving}
          onClick={() => onSave(form)}
          className="bg-emerald-600 hover:bg-emerald-700 h-8"
        >
          <Check className="w-3.5 h-3.5 mr-1" /> {saving ? 'Saving...' : 'Save'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} className="h-8 text-slate-400">
          Cancel
        </Button>
      </div>
    </div>
  );
}