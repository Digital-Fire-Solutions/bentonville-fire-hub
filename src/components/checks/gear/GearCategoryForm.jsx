import React, { useState } from 'react';
import { Input } from '../../ui/input';
import { Button } from '../../ui/button';
import { Check } from 'lucide-react';
import { GEAR_COLORS, GEAR_COLOR_KEYS } from '../../../constants/gearStarterList';

export default function GearCategoryForm({ initial = {}, onSave, onCancel, saving }) {
  const [form, setForm] = useState({ name: '', description: '', icon: '🎒', color: 'sky', ...initial });

  return (
    <div className="p-3 rounded-lg bg-slate-800/60 border border-cyan-500/30 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Input
          placeholder="Category name"
          value={form.name}
          onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
          className="bg-slate-700 border-slate-600 text-white text-sm h-8"
        />
        <Input
          placeholder="Icon (emoji)"
          value={form.icon}
          onChange={e => setForm(p => ({ ...p, icon: e.target.value }))}
          className="bg-slate-700 border-slate-600 text-white text-sm h-8"
        />
      </div>

      <Input
        placeholder="Short description"
        value={form.description}
        onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-8"
      />

      <div className="flex flex-wrap gap-1.5">
        {GEAR_COLOR_KEYS.map(key => (
          <button
            key={key}
            type="button"
            onClick={() => setForm(p => ({ ...p, color: key }))}
            className={`w-7 h-7 rounded-full bg-gradient-to-br ${GEAR_COLORS[key].gradient} ${
              form.color === key ? 'ring-2 ring-white' : 'opacity-60'
            }`}
          />
        ))}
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