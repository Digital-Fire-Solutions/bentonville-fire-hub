import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';
import { CONDITION_META } from '../scbaUtils';
import { SERVICE_LIFE_YEARS, flowTestInfo, packLifeInfo } from './packUtils';

const inputClass = 'bg-slate-700 border-slate-600 text-white text-sm h-8';

export default function ScbaPackForm({ initial = {}, bottles = [], onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    pack_number: '',
    serial_number: '',
    make_model: '',
    assigned_apparatus: '',
    bottle_id: '',
    manufacture_date: '',
    flow_test_date: '',
    condition: 'ok',
    oos_reason: '',
    notes: '',
    ...initial,
  });

  const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));
  const life = packLifeInfo(form);
  const flow = flowTestInfo(form);

  return (
    <div className="p-3 rounded-lg bg-slate-800/60 border border-violet-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Input
          placeholder="Pack # (e.g. E1-P1)"
          value={form.pack_number}
          onChange={e => set('pack_number', e.target.value)}
          className={inputClass}
        />
        <Input
          placeholder="Serial number"
          value={form.serial_number}
          onChange={e => set('serial_number', e.target.value)}
          className={inputClass}
        />
        <Input
          placeholder="Make / model (e.g. MSA G1)"
          value={form.make_model}
          onChange={e => set('make_model', e.target.value)}
          className={inputClass}
        />
        <Input
          placeholder="Assigned apparatus / seat"
          value={form.assigned_apparatus}
          onChange={e => set('assigned_apparatus', e.target.value)}
          className={inputClass}
        />

        <div className="col-span-2">
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Paired bottle</label>
          <select
            value={form.bottle_id || ''}
            onChange={e => set('bottle_id', e.target.value)}
            className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm"
          >
            <option value="">No bottle assigned</option>
            {bottles.map(bottle => (
              <option key={bottle.id} value={bottle.id}>
                {bottle.bottle_number}
                {bottle.cylinder_type ? ` · ${bottle.cylinder_type.replace('_', ' ')}` : ''}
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
          {life.retireLabel !== '—' && (
            <p className="text-[10px] text-slate-500 mt-0.5">
              {SERVICE_LIFE_YEARS}-yr life · retires {life.retireLabel}
            </p>
          )}
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Last flow test</label>
          <Input
            type="date"
            value={form.flow_test_date || ''}
            onChange={e => set('flow_test_date', e.target.value)}
            className={inputClass}
          />
          {flow.dueLabel !== '—' && (
            <p className="text-[10px] text-slate-500 mt-0.5">Next due {flow.dueLabel}</p>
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
          disabled={!form.pack_number.trim() || saving}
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