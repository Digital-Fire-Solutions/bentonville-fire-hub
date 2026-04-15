import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, Check, X, Shield, Stethoscope, Flame } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const RANK_COLORS = [
  { name: 'Gold', class: 'bg-yellow-500' },
  { name: 'Silver', class: 'bg-slate-400' },
  { name: 'Red', class: 'bg-red-600' },
  { name: 'Blue', class: 'bg-blue-600' },
  { name: 'Green', class: 'bg-green-600' },
  { name: 'Purple', class: 'bg-purple-600' },
  { name: 'Orange', class: 'bg-orange-600' },
  { name: 'Teal', class: 'bg-teal-600' },
  { name: 'Indigo', class: 'bg-indigo-600' },
  { name: 'Slate', class: 'bg-slate-600' },
];

const EMS_COLORS = [
  { name: 'Blue', class: 'bg-blue-600' },
  { name: 'Teal', class: 'bg-teal-600' },
  { name: 'Green', class: 'bg-green-600' },
  { name: 'Indigo', class: 'bg-indigo-600' },
  { name: 'Cyan', class: 'bg-cyan-600' },
  { name: 'Sky', class: 'bg-sky-600' },
  { name: 'Purple', class: 'bg-purple-600' },
  { name: 'Slate', class: 'bg-slate-600' },
];

const BLANK_RANK = { name: '', abbreviation: '', is_admin: false, order: 0, color: 'bg-slate-600', is_active: true };
const BLANK_EMS = { name: '', abbreviation: '', order: 0, color: 'bg-blue-600', is_active: true };

// ─── Department Rank Row ──────────────────────────────────────────────────────

function RankRow({ rank, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...rank });

  const save = () => { onSave(rank.id, form); setEditing(false); };
  const cancel = () => { setForm({ ...rank }); setEditing(false); };

  return (
    <div className={`border rounded-xl p-4 transition-all ${rank.is_admin ? 'bg-purple-500/10 border-purple-500/30' : 'bg-slate-800/50 border-white/10'}`}>
      {editing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Rank Name *</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Fire Chief, Captain..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Abbreviation</label>
              <Input value={form.abbreviation || ''} onChange={e => setForm({ ...form, abbreviation: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="FC, Capt, Lt..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Display Order</label>
              <Input type="number" value={form.order} onChange={e => setForm({ ...form, order: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Badge Color</label>
            <div className="flex flex-wrap gap-2">
              {RANK_COLORS.map(c => (
                <button key={c.class} onClick={() => setForm({ ...form, color: c.class })}
                  className={`w-8 h-8 rounded-lg ${c.class} flex items-center justify-center transition-all ${form.color === c.class ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'}`}
                  title={c.name}>
                  {form.color === c.class && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer p-3 bg-slate-700/50 rounded-lg border border-slate-600 hover:border-purple-500/50 transition-colors"
            onClick={() => setForm({ ...form, is_admin: !form.is_admin })}>
            <div className={`relative w-10 h-6 rounded-full transition-colors ${form.is_admin ? 'bg-purple-600' : 'bg-slate-600'}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.is_admin ? 'translate-x-5' : 'translate-x-1'}`} />
            </div>
            <div>
              <p className="text-white text-sm font-medium flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-purple-400" />Admin Permissions
              </p>
              <p className="text-slate-400 text-xs">Grants full admin access to the app</p>
            </div>
          </label>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={save} className="bg-emerald-600 hover:bg-emerald-700 h-8"><Check className="w-3.5 h-3.5 mr-1" />Save</Button>
            <Button size="sm" variant="ghost" onClick={cancel} className="h-8 text-slate-400"><X className="w-3.5 h-3.5 mr-1" />Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className={`px-2.5 py-1 ${rank.color || 'bg-slate-600'} rounded-lg text-white text-xs font-bold flex-shrink-0 min-w-[40px] text-center`}>
            {rank.abbreviation || rank.name.slice(0, 3).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-white font-semibold">{rank.name}</p>
              {rank.is_admin && (
                <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-full flex items-center gap-1">
                  <Shield className="w-3 h-3" />Admin
                </span>
              )}
            </div>
            <p className="text-slate-500 text-xs">Order: {rank.order}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setEditing(true)} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors"><Edit2 className="w-4 h-4" /></button>
            <button onClick={() => onDelete(rank.id)} className="p-1.5 hover:bg-red-500/10 rounded-lg text-slate-500 hover:text-red-400 transition-colors"><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── EMS Level Row ────────────────────────────────────────────────────────────

function EMSLevelRow({ level, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...level });

  const save = () => { onSave(level.id, form); setEditing(false); };
  const cancel = () => { setForm({ ...level }); setEditing(false); };

  return (
    <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4">
      {editing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Level Name *</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Paramedic, EMT, AEMT..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Abbreviation</label>
              <Input value={form.abbreviation || ''} onChange={e => setForm({ ...form, abbreviation: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="PM, EMT..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Display Order</label>
              <Input type="number" value={form.order} onChange={e => setForm({ ...form, order: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Badge Color</label>
            <div className="flex flex-wrap gap-2">
              {EMS_COLORS.map(c => (
                <button key={c.class} onClick={() => setForm({ ...form, color: c.class })}
                  className={`w-8 h-8 rounded-lg ${c.class} flex items-center justify-center transition-all ${form.color === c.class ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'}`}
                  title={c.name}>
                  {form.color === c.class && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={save} className="bg-emerald-600 hover:bg-emerald-700 h-8"><Check className="w-3.5 h-3.5 mr-1" />Save</Button>
            <Button size="sm" variant="ghost" onClick={cancel} className="h-8 text-slate-400"><X className="w-3.5 h-3.5 mr-1" />Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className={`px-2.5 py-1 ${level.color || 'bg-blue-600'} rounded-lg text-white text-xs font-bold flex-shrink-0 min-w-[40px] text-center`}>
            {level.abbreviation || level.name.slice(0, 3).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold">{level.name}</p>
            <p className="text-slate-500 text-xs">Order: {level.order}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setEditing(true)} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors"><Edit2 className="w-4 h-4" /></button>
            <button onClick={() => onDelete(level.id)} className="p-1.5 hover:bg-red-500/10 rounded-lg text-slate-500 hover:text-red-400 transition-colors"><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Department Ranks Tab ─────────────────────────────────────────────────────

function DepartmentRanksTab() {
  const [form, setForm] = useState({ ...BLANK_RANK });
  const [showAdd, setShowAdd] = useState(false);
  const queryClient = useQueryClient();

  const { data: ranks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
    staleTime: 5 * 60 * 1000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['department-ranks'] });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.DepartmentRank.create(data),
    onSuccess: () => { invalidate(); setForm({ ...BLANK_RANK }); setShowAdd(false); toast.success('Rank added'); }
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.DepartmentRank.update(id, data),
    onSuccess: () => { invalidate(); toast.success('Rank updated'); }
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.DepartmentRank.delete(id),
    onSuccess: () => { invalidate(); toast.success('Rank removed'); }
  });

  const adminRanks = ranks.filter(r => r.is_admin);
  const regularRanks = ranks.filter(r => !r.is_admin);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-slate-400 text-sm">{ranks.length} rank{ranks.length !== 1 ? 's' : ''} · {adminRanks.length} with admin access</p>
        <Button size="sm" onClick={() => setShowAdd(v => !v)} className="bg-red-700 hover:bg-red-800 h-8">
          <Plus className="w-3.5 h-3.5 mr-1" />{showAdd ? 'Cancel' : 'Add Rank'}
        </Button>
      </div>

      {showAdd && (
        <div className="bg-slate-800/60 border border-red-500/30 rounded-xl p-4 space-y-3">
          <p className="text-red-300 text-sm font-semibold">New Department Rank</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Rank Name *</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Fire Chief, Captain..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Abbreviation</label>
              <Input value={form.abbreviation} onChange={e => setForm({ ...form, abbreviation: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="FC, Capt..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Order (lower = higher rank)</label>
              <Input type="number" value={form.order} onChange={e => setForm({ ...form, order: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Badge Color</label>
            <div className="flex flex-wrap gap-2">
              {RANK_COLORS.map(c => (
                <button key={c.class} onClick={() => setForm({ ...form, color: c.class })}
                  className={`w-8 h-8 rounded-lg ${c.class} flex items-center justify-center transition-all ${form.color === c.class ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'}`}
                  title={c.name}>
                  {form.color === c.class && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer p-3 bg-slate-700/50 rounded-lg border border-slate-600 hover:border-purple-500/50 transition-colors"
            onClick={() => setForm({ ...form, is_admin: !form.is_admin })}>
            <div className={`relative w-10 h-6 rounded-full transition-colors ${form.is_admin ? 'bg-purple-600' : 'bg-slate-600'}`}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.is_admin ? 'translate-x-5' : 'translate-x-1'}`} />
            </div>
            <div>
              <p className="text-white text-sm font-medium flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-purple-400" />Grants Admin Permissions
              </p>
            </div>
          </label>
          <Button size="sm" onClick={() => createMutation.mutate(form)} disabled={!form.name} className="bg-emerald-600 hover:bg-emerald-700 h-8">
            <Plus className="w-3.5 h-3.5 mr-1" />Add Rank
          </Button>
        </div>
      )}

      {adminRanks.length > 0 && (
        <div>
          <p className="text-xs text-purple-400 uppercase tracking-widest font-semibold mb-2 flex items-center gap-1.5"><Shield className="w-3 h-3" />Admin Ranks</p>
          <div className="space-y-2">
            {adminRanks.map(r => (
              <RankRow key={r.id} rank={r}
                onSave={(id, data) => updateMutation.mutate({ id, data })}
                onDelete={(id) => { if (window.confirm('Delete this rank?')) deleteMutation.mutate(id); }} />
            ))}
          </div>
        </div>
      )}

      {regularRanks.length > 0 && (
        <div>
          {adminRanks.length > 0 && <p className="text-xs text-slate-400 uppercase tracking-widest font-semibold mb-2 mt-3">Standard Ranks</p>}
          <div className="space-y-2">
            {regularRanks.map(r => (
              <RankRow key={r.id} rank={r}
                onSave={(id, data) => updateMutation.mutate({ id, data })}
                onDelete={(id) => { if (window.confirm('Delete this rank?')) deleteMutation.mutate(id); }} />
            ))}
          </div>
        </div>
      )}

      {ranks.length === 0 && !showAdd && (
        <p className="text-slate-500 text-sm text-center py-6">No ranks configured yet.</p>
      )}
    </div>
  );
}

// ─── EMS Levels Tab ───────────────────────────────────────────────────────────

function EMSLevelsTab() {
  const [form, setForm] = useState({ ...BLANK_EMS });
  const [showAdd, setShowAdd] = useState(false);
  const queryClient = useQueryClient();

  const { data: levels = [] } = useQuery({
    queryKey: ['ems-levels'],
    queryFn: () => base44.entities.EMSLevel.list('order'),
    staleTime: 5 * 60 * 1000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['ems-levels'] });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.EMSLevel.create(data),
    onSuccess: () => { invalidate(); setForm({ ...BLANK_EMS }); setShowAdd(false); toast.success('EMS level added'); }
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EMSLevel.update(id, data),
    onSuccess: () => { invalidate(); toast.success('EMS level updated'); }
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.EMSLevel.delete(id),
    onSuccess: () => { invalidate(); toast.success('EMS level removed'); }
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-slate-400 text-sm">{levels.length} EMS level{levels.length !== 1 ? 's' : ''} configured</p>
        <Button size="sm" onClick={() => setShowAdd(v => !v)} className="bg-blue-600 hover:bg-blue-700 h-8">
          <Plus className="w-3.5 h-3.5 mr-1" />{showAdd ? 'Cancel' : 'Add Level'}
        </Button>
      </div>

      <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
        <p className="text-blue-300 text-xs">EMS Levels represent clinical certification tiers (e.g., EMT, AEMT, Paramedic). These are separate from department rank/command structure and can be assigned to any personnel regardless of their fire rank.</p>
      </div>

      {showAdd && (
        <div className="bg-slate-800/60 border border-blue-500/30 rounded-xl p-4 space-y-3">
          <p className="text-blue-300 text-sm font-semibold">New EMS Level</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Level Name *</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Paramedic, AEMT, EMT..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Abbreviation</label>
              <Input value={form.abbreviation} onChange={e => setForm({ ...form, abbreviation: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="PM, AEMT, EMT..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Order (lower = higher level)</label>
              <Input type="number" value={form.order} onChange={e => setForm({ ...form, order: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Badge Color</label>
            <div className="flex flex-wrap gap-2">
              {EMS_COLORS.map(c => (
                <button key={c.class} onClick={() => setForm({ ...form, color: c.class })}
                  className={`w-8 h-8 rounded-lg ${c.class} flex items-center justify-center transition-all ${form.color === c.class ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'}`}
                  title={c.name}>
                  {form.color === c.class && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>
          <Button size="sm" onClick={() => createMutation.mutate(form)} disabled={!form.name} className="bg-emerald-600 hover:bg-emerald-700 h-8">
            <Plus className="w-3.5 h-3.5 mr-1" />Add Level
          </Button>
        </div>
      )}

      <div className="space-y-2">
        {levels.map(l => (
          <EMSLevelRow key={l.id} level={l}
            onSave={(id, data) => updateMutation.mutate({ id, data })}
            onDelete={(id) => { if (window.confirm('Delete this EMS level?')) deleteMutation.mutate(id); }} />
        ))}
      </div>

      {levels.length === 0 && !showAdd && (
        <p className="text-slate-500 text-sm text-center py-6">No EMS levels configured yet.</p>
      )}
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export default function RanksManager() {
  const [activeTab, setActiveTab] = useState('ranks');

  return (
    <div className="space-y-4">
      {/* Tab switcher */}
      <div className="flex gap-1 bg-slate-900/50 rounded-xl p-1 border border-white/10">
        <button
          onClick={() => setActiveTab('ranks')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'ranks'
              ? 'bg-red-700 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Flame className="w-4 h-4" />
          Department Ranks
        </button>
        <button
          onClick={() => setActiveTab('ems')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'ems'
              ? 'bg-blue-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Stethoscope className="w-4 h-4" />
          EMS Levels
        </button>
      </div>

      {activeTab === 'ranks' ? <DepartmentRanksTab /> : <EMSLevelsTab />}
    </div>
  );
}