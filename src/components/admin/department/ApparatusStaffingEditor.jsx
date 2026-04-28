import React, { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ROLE_COLORS, ROLE_LABELS } from '../../../constants/scheduler';

const ROLE_OPTIONS = [
  { value: 'battalion_chief', label: 'Battalion Chief' },
  { value: 'captain', label: 'Captain' },
  { value: 'engineer', label: 'Engineer' },
  { value: 'firefighter', label: 'Firefighter' },
  { value: 'paramedic', label: 'Paramedic' },
  { value: 'emt', label: 'EMT' },
];

const ROLE_BADGE = {
  battalion_chief: 'bg-purple-500/20 border-purple-500/40 text-purple-300',
  captain: 'bg-yellow-500/20 border-yellow-400/40 text-yellow-300',
  engineer: 'bg-blue-500/20 border-blue-500/40 text-blue-300',
  firefighter: 'bg-red-500/20 border-red-500/40 text-red-300',
  paramedic: 'bg-yellow-400/20 border-yellow-300/40 text-yellow-200',
  emt: 'bg-white/10 border-white/30 text-white',
};

export default function ApparatusStaffingEditor({ requirements = [], onChange }) {
  const [newRole, setNewRole] = useState('captain');
  const [newLabel, setNewLabel] = useState('');
  const [newCount, setNewCount] = useState(1);

  const addRequirement = () => {
    const label = newLabel.trim() || ROLE_LABELS[newRole] || newRole;
    onChange([...requirements, { role: newRole, label, count: newCount }]);
    setNewLabel('');
    setNewCount(1);
  };

  const removeRequirement = (idx) => {
    onChange(requirements.filter((_, i) => i !== idx));
  };

  const updateCount = (idx, count) => {
    onChange(requirements.map((r, i) => i === idx ? { ...r, count: Math.max(1, count) } : r));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-1">
        <Users className="w-4 h-4 text-indigo-400" />
        <p className="text-sm font-semibold text-white">Staffing Requirements</p>
      </div>

      {/* Current requirements */}
      {requirements.length === 0 ? (
        <p className="text-xs text-slate-500 italic">No staffing requirements set.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {requirements.map((req, idx) => (
            <div key={idx} className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${ROLE_BADGE[req.role] || 'bg-slate-600/50 border-slate-500/40 text-slate-300'}`}>
              <span>{req.count > 1 ? `${req.count}× ` : ''}{req.label}</span>
              <div className="flex items-center gap-0.5 ml-1">
                <button
                  onClick={() => updateCount(idx, (req.count || 1) - 1)}
                  className="w-4 h-4 flex items-center justify-center rounded hover:bg-black/20 text-current opacity-70 hover:opacity-100 leading-none"
                  title="Decrease count"
                >−</button>
                <button
                  onClick={() => updateCount(idx, (req.count || 1) + 1)}
                  className="w-4 h-4 flex items-center justify-center rounded hover:bg-black/20 text-current opacity-70 hover:opacity-100 leading-none"
                  title="Increase count"
                >+</button>
                <button
                  onClick={() => removeRequirement(idx)}
                  className="w-4 h-4 flex items-center justify-center rounded hover:bg-red-500/30 text-current opacity-60 hover:opacity-100 ml-0.5"
                  title="Remove"
                ><Trash2 className="w-3 h-3" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add new requirement */}
      <div className="flex gap-2 items-end flex-wrap">
        <div className="flex-1 min-w-[110px]">
          <label className="text-[10px] text-slate-500 block mb-1">Role</label>
          <select
            value={newRole}
            onChange={e => setNewRole(e.target.value)}
            className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-xs"
          >
            {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div className="flex-1 min-w-[110px]">
          <label className="text-[10px] text-slate-500 block mb-1">Custom Label (optional)</label>
          <Input
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder={ROLE_LABELS[newRole] || newRole}
            className="bg-slate-700 border-slate-600 text-white h-8 text-xs"
          />
        </div>
        <div className="w-16">
          <label className="text-[10px] text-slate-500 block mb-1">Count</label>
          <Input
            type="number"
            min={1}
            max={10}
            value={newCount}
            onChange={e => setNewCount(parseInt(e.target.value) || 1)}
            className="bg-slate-700 border-slate-600 text-white h-8 text-xs text-center"
          />
        </div>
        <Button size="sm" onClick={addRequirement} className="bg-indigo-600 hover:bg-indigo-700 h-8 flex-shrink-0">
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}