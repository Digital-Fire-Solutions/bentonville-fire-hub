import React, { useState } from 'react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Check } from 'lucide-react';

const nowLocal = () => format(new Date(), "yyyy-MM-dd'T'HH:mm");

export default function ScbaPackServiceForm({ type, onSave, onCancel, saving }) {
  const isFlowTest = type === 'flow_test';
  const [form, setForm] = useState({
    performed_at: nowLocal(),
    technician: '',
    result: 'pass',
    notes: '',
  });

  return (
    <div className="p-2.5 rounded-lg bg-slate-900/70 border border-indigo-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">
            {isFlowTest ? 'Test date' : 'Repair date'}
          </label>
          <Input
            type="datetime-local"
            value={form.performed_at}
            onChange={e => setForm(p => ({ ...p, performed_at: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white text-sm h-8"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-widest text-slate-500">Result</label>
          <select
            value={form.result}
            onChange={e => setForm(p => ({ ...p, result: e.target.value }))}
            className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm"
          >
            <option value="pass">Pass</option>
            <option value="fail">Fail</option>
          </select>
        </div>
      </div>

      {isFlowTest && (
        <Input
          placeholder="Technician / vendor who ran the test"
          value={form.technician}
          onChange={e => setForm(p => ({ ...p, technician: e.target.value }))}
          className="bg-slate-700 border-slate-600 text-white text-sm h-8"
        />
      )}

      <Input
        placeholder="Notes (optional)"
        value={form.notes}
        onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={!form.performed_at || saving}
          onClick={() =>
            onSave({
              log_type: type,
              result: form.result,
              performed_at: new Date(form.performed_at).toISOString(),
              technician: isFlowTest ? form.technician.trim() || null : null,
              notes: form.notes.trim() || null,
            })
          }
          className="bg-emerald-600 hover:bg-emerald-700 h-7 text-xs"
        >
          <Check className="w-3.5 h-3.5 mr-1" /> {saving ? 'Saving...' : `Save ${isFlowTest ? 'flow test' : 'repair'}`}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} className="h-7 text-xs text-slate-400">
          Cancel
        </Button>
      </div>
    </div>
  );
}