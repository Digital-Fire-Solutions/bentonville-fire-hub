import React, { useState } from 'react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';
import { DEFAULT_FILL_PSI } from './scbaUtils';

const nowLocal = () => format(new Date(), "yyyy-MM-dd'T'HH:mm");

export default function ScbaFillForm({ defaultPsi = DEFAULT_FILL_PSI, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    log_type: 'fill',
    psi: String(defaultPsi || DEFAULT_FILL_PSI),
    filled_at: nowLocal(),
    notes: '',
  });

  const save = () => {
    onSave({
      log_type: form.log_type,
      psi: form.log_type === 'fill' ? Number(form.psi) : null,
      filled_at: new Date(form.filled_at).toISOString(),
      notes: form.notes.trim() || null,
    });
  };

  return (
    <div className="p-2.5 rounded-lg bg-slate-900/70 border border-sky-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Type</label>
          <select
            value={form.log_type}
            onChange={e => setForm(p => ({ ...p, log_type: e.target.value }))}
            className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm"
          >
            <option value="fill">Refill</option>
            <option value="hydro_test">Hydro test</option>
          </select>
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">PSI filled to</label>
          <Input
            type="number"
            inputMode="numeric"
            value={form.psi}
            disabled={form.log_type !== 'fill'}
            onChange={e => setForm(p => ({ ...p, psi: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white text-sm h-8 disabled:opacity-50"
          />
        </div>
        <div className="col-span-2">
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
        placeholder="Notes (optional)"
        value={form.notes}
        onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!form.filled_at || (form.log_type === 'fill' && !form.psi) || saving}
          onClick={save}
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