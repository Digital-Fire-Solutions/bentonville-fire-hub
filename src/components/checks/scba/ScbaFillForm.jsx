import React, { useState } from 'react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';
import { DEFAULT_FILL_PSI } from './scbaUtils';

const nowLocal = () => format(new Date(), "yyyy-MM-dd'T'HH:mm");

export default function ScbaFillForm({ defaultPsi = DEFAULT_FILL_PSI, defaultLocation = '', onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    psi: String(defaultPsi || DEFAULT_FILL_PSI),
    filled_at: nowLocal(),
    fill_location: defaultLocation,
    notes: '',
  });

  return (
    <div className="p-2.5 rounded-lg bg-slate-900/70 border border-sky-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">PSI filled to</label>
          <Input
            type="number"
            inputMode="numeric"
            value={form.psi}
            onChange={e => setForm(p => ({ ...p, psi: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white text-sm h-8"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Date &amp; time</label>
          <Input
            type="datetime-local"
            value={form.filled_at}
            onChange={e => setForm(p => ({ ...p, filled_at: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white text-sm h-8"
          />
        </div>
      </div>

      <Input
        placeholder="Fill location (e.g. Station 1 cascade)"
        value={form.fill_location}
        onChange={e => setForm(p => ({ ...p, fill_location: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <Input
        placeholder="Notes (optional)"
        value={form.notes}
        onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!form.psi || !form.filled_at || saving}
          onClick={() =>
            onSave({
              log_type: 'fill',
              psi: Number(form.psi),
              filled_at: new Date(form.filled_at).toISOString(),
              fill_location: form.fill_location.trim() || null,
              notes: form.notes.trim() || null,
            })
          }
          className="bg-emerald-600 hover:bg-emerald-700 h-7 text-xs"
        >
          <Check className="w-3.5 h-3.5 mr-1" /> {saving ? 'Saving...' : 'Save log'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} className="h-7 text-xs text-slate-400">
          Cancel
        </Button>
      </div>
    </div>
  );
}