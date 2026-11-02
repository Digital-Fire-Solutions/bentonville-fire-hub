import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';
import { CONDITION_META, CYLINDER_TYPES, DEFAULT_RATED_PSI, hydroInfo, lifeInfo } from './scbaUtils';

const inputClass = 'bg-slate-700 border-slate-600 text-white text-sm h-8';

export default function ScbaBottleForm({ initial = {}, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    bottle_number: '',
    lot_number: '',
    cylinder_type: 'carbon_fiber',
    manufacture_date: '',
    rated_psi: DEFAULT_RATED_PSI,
    hydro_test_date: '',
    condition: 'ok',
    oos_reason: '',
    notes: '',
    ...initial,
  });

  const set = (field, value) => setForm(p => ({ ...p, [field]: value }));
  const hydro = hydroInfo(form);
  const life = lifeInfo(form);

  return (
    <div className="p-3 rounded-lg bg-slate-800/60 border border-sky-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Input
          placeholder="Bottle # (e.g. E1-B2)"
          value={form.bottle_number}
          onChange={e => set('bottle_number', e.target.value)}
          className={inputClass}
        />
        <Input
          placeholder="Lot #"
          value={form.lot_number}
          onChange={e => set('lot_number', e.target.value)}
          className={inputClass}
        />

        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Cylinder type</label>
          <select
            value={form.cylinder_type}
            onChange={e => set('cylinder_type', e.target.value)}
            className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm"
          >
            {Object.entries(CYLINDER_TYPES).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label} · {meta.testYears}-yr test
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Manufacture date</label>
          <Input
            type="date"
            value={form.manufacture_date || ''}
            onChange={e => set('manufacture_date', e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Last hydro test</label>
          <Input
            type="date"
            value={form.hydro_test_date}
            onChange={e => set('hydro_test_date', e.target.value)}
            className={inputClass}
          />
          <p className="text-[10px] text-slate-500 mt-0.5">Next due {hydro.dueLabel}</p>
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Rated PSI</label>
          <Input
            type="number"
            inputMode="numeric"
            value={form.rated_psi}
            onChange={e => set('rated_psi', e.target.value)}
            className={inputClass}
          />
          {life.retireLabel !== '—' && (
            <p className="text-[10px] text-slate-500 mt-0.5">Retires {life.retireLabel}</p>
          )}
        </div>

        <div className="col-span-2">
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Condition</label>
          <select
            value={form.condition}
            onChange={e => set('condition', e.target.value)}
            className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm"
          >
            {Object.entries(CONDITION_META).map(([value, meta]) => (
              <option key={value} value={value}>{meta.label}</option>
            ))}
          </select>
        </div>

        {form.condition === 'out_of_service' && (
          <Input
            placeholder="Reason out of service"
            value={form.oos_reason || ''}
            onChange={e => set('oos_reason', e.target.value)}
            className={`${inputClass} col-span-2`}
          />
        )}
      </div>

      <Input
        placeholder="Notes (optional)"
        value={form.notes}
        onChange={e => set('notes', e.target.value)}
        className={inputClass}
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