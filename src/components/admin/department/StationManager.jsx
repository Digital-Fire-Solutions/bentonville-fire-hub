import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, Check, X, MapPin } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const COLOR_OPTIONS = [
  { name: 'Blue', class: 'bg-blue-600' },
  { name: 'Red', class: 'bg-red-600' },
  { name: 'Green', class: 'bg-green-600' },
  { name: 'Yellow', class: 'bg-yellow-500' },
  { name: 'Purple', class: 'bg-purple-600' },
  { name: 'Orange', class: 'bg-orange-600' },
  { name: 'Teal', class: 'bg-teal-600' },
  { name: 'Pink', class: 'bg-pink-600' },
  { name: 'Indigo', class: 'bg-indigo-600' },
  { name: 'Emerald', class: 'bg-emerald-600' },
  { name: 'Amber', class: 'bg-amber-600' },
  { name: 'Cyan', class: 'bg-cyan-600' },
  { name: 'Navy', class: 'bg-blue-950' },
  { name: 'Black', class: 'bg-gray-900' },
  { name: 'Lime', class: 'bg-lime-400' },
  { name: 'Rose', class: 'bg-rose-600' },
];

const BLANK = { name: '', number: '', address: '', min_staffing: 3, max_staffing: 6, color: 'bg-blue-600', is_active: true };

function StationRow({ station, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const normalizeStaffing = (val) => typeof val === 'object' && val !== null ? Object.values(val).reduce((s, v) => s + (v || 0), 0) : (Number(val) || 0);
  const [form, setForm] = useState({ ...station, min_staffing: normalizeStaffing(station.min_staffing), max_staffing: normalizeStaffing(station.max_staffing) });

  const save = () => { onSave(station.id, form); setEditing(false); };
  const cancel = () => { setForm({ ...station }); setEditing(false); };

  return (
    <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4">
      {editing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Name</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Number</label>
              <Input type="number" value={form.number} onChange={e => setForm({ ...form, number: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Min Staffing</label>
              <Input type="number" value={form.min_staffing} onChange={e => setForm({ ...form, min_staffing: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Max Staffing</label>
              <Input type="number" value={form.max_staffing} onChange={e => setForm({ ...form, max_staffing: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Address (optional)</label>
            <Input value={form.address || ''} onChange={e => setForm({ ...form, address: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="123 Main St..." />
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map(c => (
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
          <div className={`w-10 h-10 ${station.color || 'bg-blue-600'} rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
            {station.number}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold">{station.name}</p>
            <p className="text-slate-400 text-xs">Min: {typeof station.min_staffing === 'object' ? Object.values(station.min_staffing || {}).reduce((s, v) => s + (v || 0), 0) : (station.min_staffing ?? 0)} · Max: {typeof station.max_staffing === 'object' ? Object.values(station.max_staffing || {}).reduce((s, v) => s + (v || 0), 0) : (station.max_staffing ?? 0)}{station.address ? ` · ${station.address}` : ''}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setEditing(true)} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors"><Edit2 className="w-4 h-4" /></button>
            <button onClick={() => onDelete(station.id)} className="p-1.5 hover:bg-red-500/10 rounded-lg text-slate-500 hover:text-red-400 transition-colors"><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StationManager() {
  const [form, setForm] = useState({ ...BLANK });
  const [showAdd, setShowAdd] = useState(false);
  const queryClient = useQueryClient();

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.list('number'),
    staleTime: 5 * 60 * 1000,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Station.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stations'] });
      queryClient.invalidateQueries({ queryKey: ['stations-colors'] });
      setForm({ ...BLANK });
      setShowAdd(false);
      toast.success('Station added');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Station.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stations'] });
      queryClient.invalidateQueries({ queryKey: ['stations-colors'] });
      toast.success('Station updated');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Station.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stations'] });
      queryClient.invalidateQueries({ queryKey: ['stations-colors'] });
      toast.success('Station removed');
    }
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-slate-400 text-sm">{stations.length} station{stations.length !== 1 ? 's' : ''} configured</p>
        <Button size="sm" onClick={() => setShowAdd(v => !v)} className="bg-blue-600 hover:bg-blue-700 h-8">
          <Plus className="w-3.5 h-3.5 mr-1" />{showAdd ? 'Cancel' : 'Add Station'}
        </Button>
      </div>

      {showAdd && (
        <div className="bg-slate-800/60 border border-blue-500/30 rounded-xl p-4 space-y-3">
          <p className="text-blue-300 text-sm font-semibold">New Station</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Name *</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Station 1" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Number *</label>
              <Input type="number" value={form.number} onChange={e => setForm({ ...form, number: parseInt(e.target.value) || '' })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="1" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Min Staffing</label>
              <Input type="number" value={form.min_staffing} onChange={e => setForm({ ...form, min_staffing: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Max Staffing</label>
              <Input type="number" value={form.max_staffing} onChange={e => setForm({ ...form, max_staffing: parseInt(e.target.value) || 0 })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Address (optional)</label>
            <Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="123 Main St..." />
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-2 block">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map(c => (
                <button key={c.class} onClick={() => setForm({ ...form, color: c.class })}
                  className={`w-8 h-8 rounded-lg ${c.class} flex items-center justify-center transition-all ${form.color === c.class ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'}`}
                  title={c.name}>
                  {form.color === c.class && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>
          <Button size="sm" onClick={() => createMutation.mutate(form)} disabled={!form.name || !form.number} className="bg-emerald-600 hover:bg-emerald-700 h-8">
            <Plus className="w-3.5 h-3.5 mr-1" />Add Station
          </Button>
        </div>
      )}

      <div className="space-y-2">
        {stations.length === 0 && <p className="text-slate-500 text-sm text-center py-6">No stations configured yet.</p>}
        {stations.map(s => (
          <StationRow
            key={s.id}
            station={s}
            onSave={(id, data) => updateMutation.mutate({ id, data })}
            onDelete={(id) => { if (window.confirm('Delete this station?')) deleteMutation.mutate(id); }}
          />
        ))}
      </div>
    </div>
  );
}