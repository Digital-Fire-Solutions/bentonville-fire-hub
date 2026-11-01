import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';
import { CONDITION_META } from './scbaUtils';

export default function ScbaBottleForm({ initial = {}, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    bottle_number: '',
    lot_number: '',
    hydro_test_date: '',
    condition: 'ok',
    notes: '',
    ...initial,
  });

  return (
    <div className="p-3 rounded-lg bg-slate-800/60 border border-sky-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Input
          placeholder="Bottle # (e.g. E1-B2)"
          value={form.bottle_number}
          onChange={e => setForm(p => ({ ...p, bottle_number: e.target.value }))}
          className="bg-slate-700 border-slate-600 text-white text-sm h-8"
        />
        <Input
          placeholder="Lot #"
          value={form.lot_number}
          onChange={e => setForm(p => ({ ...p, lot_number: e.target.value }))}
          className="bg-slate-700 border-slate-600 text-white text-sm h-8"
        />
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Last hydro test</label>
          <Input
            type="date"
            value={form.hydro_test_date}
            onChange={e => setForm(p => ({ ...p, hydro_test_date: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white text-sm h-8"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Condition</label>
          <select
            value={form.condition}
            onChange={e => setForm(p => ({ ...p, condition: e.target.value }))}
            className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm"
          >
            {Object.entries(CONDITION_META).map(([value, meta]) => (
              <option key={value} value={value}>{meta.label}</option>
            ))}
          </select>
        </div>
      </div>

      <Input
        placeholder="Notes (optional)"
        value={form.notes}
        onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!form.bottle_number.trim() || saving}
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