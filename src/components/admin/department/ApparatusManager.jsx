import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, Check, X, Truck, FlaskConical, Copy } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import ApparatusStaffingEditor from './ApparatusStaffingEditor';

const BLANK = { unit_id: '', type: '', station_id: '', description: '', year: '', make_model: '', has_narcotics: false, check_frequency: 'daily', is_active: true };

function ApparatusRow({ apparatus, apparatusTypes, stations, onSave, onDelete, onCopy }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...apparatus });

  const save = () => { onSave(apparatus.id, form); setEditing(false); };
  const cancel = () => { setForm({ ...apparatus }); setEditing(false); };

  const stationName = stations.find(s => s.id === apparatus.station_id)?.name || 'Unassigned';

  return (
    <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4">
      {editing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Unit ID *</label>
              <Input value={form.unit_id} onChange={e => setForm({ ...form, unit_id: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="E1, M2, L3..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Type *</label>
              <select value={apparatusTypes.includes(form.type) ? form.type : '__custom__'}
                onChange={e => { if (e.target.value !== '__custom__') setForm({ ...form, type: e.target.value }); }}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
                {apparatusTypes.map(t => <option key={t} value={t}>{t}</option>)}
                <option value="__custom__">+ Custom...</option>
              </select>
              {!apparatusTypes.includes(form.type) && (
                <Input value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}
                  className="bg-slate-700 border-slate-600 text-white h-8 text-sm mt-1" placeholder="Custom type..." />
              )}
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Station</label>
              <select value={form.station_id || ''}
                onChange={e => setForm({ ...form, station_id: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
                <option value="">No Station</option>
                {stations.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Check Frequency</label>
              <select value={form.check_frequency || 'daily'}
                onChange={e => setForm({ ...form, check_frequency: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Year</label>
              <Input value={form.year || ''} onChange={e => setForm({ ...form, year: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="2020" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Make/Model</label>
              <Input value={form.make_model || ''} onChange={e => setForm({ ...form, make_model: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Pierce Enforcer..." />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 mb-1 block">Description</label>
            <Input value={form.description || ''} onChange={e => setForm({ ...form, description: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Optional notes..." />
          </div>
          <label className="flex items-center gap-3 cursor-pointer p-3 bg-slate-700/50 rounded-lg border border-slate-600 hover:border-orange-500/50 transition-colors">
            <div className={`relative w-10 h-6 rounded-full transition-colors ${form.has_narcotics ? 'bg-orange-600' : 'bg-slate-600'}`}
              onClick={() => setForm({ ...form, has_narcotics: !form.has_narcotics })}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.has_narcotics ? 'translate-x-5' : 'translate-x-1'}`} />
            </div>
            <div>
              <p className="text-white text-sm font-medium flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5 text-orange-400" />Carries Narcotics
              </p>
              <p className="text-slate-400 text-xs">Auto-adds to narcotics tracking locations</p>
            </div>
          </label>
          <div className="border-t border-white/10 pt-3">
            <ApparatusStaffingEditor
              requirements={form.staffing_requirements || []}
              onChange={reqs => setForm({ ...form, staffing_requirements: reqs })}
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={save} className="bg-emerald-600 hover:bg-emerald-700 h-8"><Check className="w-3.5 h-3.5 mr-1" />Save</Button>
            <Button size="sm" variant="ghost" onClick={cancel} className="h-8 text-slate-400"><X className="w-3.5 h-3.5 mr-1" />Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-slate-700 rounded-xl flex items-center justify-center flex-shrink-0">
            <Truck className="w-5 h-5 text-slate-300" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-white font-bold">{apparatus.unit_id}</p>
              <span className="text-xs px-2 py-0.5 bg-slate-700 text-slate-300 rounded-full">{apparatus.type}</span>
              <span className="text-xs px-2 py-0.5 bg-slate-600/50 text-slate-400 rounded-full">{stationName}</span>
              {apparatus.has_narcotics && (
                <span className="text-xs px-2 py-0.5 bg-orange-500/20 text-orange-300 border border-orange-500/30 rounded-full flex items-center gap-1">
                  <FlaskConical className="w-3 h-3" />Narcotics
                </span>
              )}
              {apparatus.check_category_id && (
                <span className="text-xs px-2 py-0.5 bg-green-500/20 text-green-300 border border-green-500/30 rounded-full">✓ Checks linked</span>
              )}
              {apparatus.narcotics_location_id && (
                <span className="text-xs px-2 py-0.5 bg-red-500/20 text-red-300 border border-red-500/30 rounded-full">✓ Narcotics linked</span>
              )}
            </div>
            {(apparatus.year || apparatus.make_model) && (
              <p className="text-slate-400 text-xs">{[apparatus.year, apparatus.make_model].filter(Boolean).join(' · ')}</p>
            )}
            {apparatus.staffing_requirements?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {apparatus.staffing_requirements.map((req, i) => (
                  <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/30 text-indigo-300">
                    {req.count > 1 ? `${req.count}× ` : ''}{req.label}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setEditing(true)} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors" title="Edit"><Edit2 className="w-4 h-4" /></button>
            <button onClick={() => onCopy(apparatus)} className="p-1.5 hover:bg-blue-500/10 rounded-lg text-slate-500 hover:text-blue-400 transition-colors" title="Copy"><Copy className="w-4 h-4" /></button>
            <button onClick={() => onDelete(apparatus.id)} className="p-1.5 hover:bg-red-500/10 rounded-lg text-slate-500 hover:text-red-400 transition-colors" title="Delete"><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ApparatusManager() {
  const [form, setForm] = useState({ ...BLANK });
  const [showAdd, setShowAdd] = useState(false);
  const queryClient = useQueryClient();

  const { data: apparatusList = [] } = useQuery({
    queryKey: ['apparatus-list'],
    queryFn: () => base44.entities.Apparatus.list('unit_id'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: deptConfig } = useQuery({
    queryKey: ['department-config'],
    queryFn: async () => { const r = await base44.entities.DepartmentConfig.list(); return r[0] || null; },
    staleTime: 10 * 60 * 1000,
  });

  const apparatusTypes = deptConfig?.apparatus_types || ['Engine', 'Medic', 'Ladder', 'Rescue', 'Tanker', 'Brush', 'Command', 'Other'];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['apparatus-list'] });
    queryClient.invalidateQueries({ queryKey: ['narcotics-locations'] });
    queryClient.invalidateQueries({ queryKey: ['apparatus-shared'] });
    queryClient.invalidateQueries({ queryKey: ['check-categories-all'] });
    queryClient.invalidateQueries({ queryKey: ['narcotics-inventory-all'] });
  };

  // Creates apparatus + linked CheckCategory + NarcoticsLocation (if applicable)
  const createMutation = useMutation({
    mutationFn: async (data) => {
      let checkCategoryId = null;
      let narcoticsLocationId = null;

      if (data.station_id) {
        const category = await base44.entities.CheckCategory.create({
          name: data.unit_id,
          station_id: data.station_id,
          check_frequency: data.check_frequency || 'daily',
          is_active: true,
          order: 0,
        });
        checkCategoryId = category.id;
      }

      if (data.has_narcotics && data.station_id) {
        const loc = await base44.entities.NarcoticsLocation.create({
          name: data.unit_id,
          station_id: data.station_id,
          location_type: 'vehicle',
          is_active: true,
          order: 0,
        });
        narcoticsLocationId = loc.id;
      }

      return base44.entities.Apparatus.create({ ...data, check_category_id: checkCategoryId, narcotics_location_id: narcoticsLocationId });
    },
    onSuccess: () => { invalidate(); setForm({ ...BLANK }); setShowAdd(false); toast.success('Apparatus added and linked to checks'); }
  });

  // Updates apparatus + syncs CheckCategory and NarcoticsLocation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const existing = apparatusList.find(a => a.id === id);

      // --- CheckCategory sync ---
      if (data.station_id && existing?.check_category_id) {
        await base44.entities.CheckCategory.update(existing.check_category_id, {
          name: data.unit_id,
          station_id: data.station_id,
          check_frequency: data.check_frequency || 'daily',
        });
      } else if (data.station_id && !existing?.check_category_id) {
        const category = await base44.entities.CheckCategory.create({
          name: data.unit_id,
          station_id: data.station_id,
          check_frequency: data.check_frequency || 'daily',
          is_active: true,
          order: 0,
        });
        data = { ...data, check_category_id: category.id };
      } else if (!data.station_id && existing?.check_category_id) {
        await base44.entities.CheckCategory.update(existing.check_category_id, { is_active: false });
        data = { ...data, check_category_id: null };
      }

      // --- NarcoticsLocation sync ---
      if (data.has_narcotics && data.station_id && existing?.narcotics_location_id) {
        // Update existing location name/station
        await base44.entities.NarcoticsLocation.update(existing.narcotics_location_id, {
          name: data.unit_id,
          station_id: data.station_id,
          is_active: true,
        });
      } else if (data.has_narcotics && data.station_id && !existing?.narcotics_location_id) {
        // Create new narcotics location
        const loc = await base44.entities.NarcoticsLocation.create({
          name: data.unit_id,
          station_id: data.station_id,
          location_type: 'vehicle',
          is_active: true,
          order: 0,
        });
        data = { ...data, narcotics_location_id: loc.id };
      } else if (!data.has_narcotics && existing?.narcotics_location_id) {
        // Deactivate location if narcotics toggled off
        await base44.entities.NarcoticsLocation.update(existing.narcotics_location_id, { is_active: false });
        data = { ...data, narcotics_location_id: null };
      }

      return base44.entities.Apparatus.update(id, data);
    },
    onSuccess: () => { invalidate(); toast.success('Apparatus updated'); }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const existing = apparatusList.find(a => a.id === id);
      if (existing?.check_category_id) {
        await base44.entities.CheckCategory.update(existing.check_category_id, { is_active: false });
      }
      if (existing?.narcotics_location_id) {
        await base44.entities.NarcoticsLocation.update(existing.narcotics_location_id, { is_active: false });
      }
      return base44.entities.Apparatus.delete(id);
    },
    onSuccess: () => { invalidate(); toast.success('Apparatus removed'); }
  });

  const handleCopy = (apparatus) => {
    const { id, check_category_id, narcotics_location_id, created_date, updated_date, created_by, ...rest } = apparatus;
    setForm({ ...rest, unit_id: '' });
    setShowAdd(true);
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 50);
    toast.info('Copied — enter a new Unit ID and save');
  };

  const narcoticsApparatus = apparatusList.filter(a => a.has_narcotics);
  const regularApparatus = apparatusList.filter(a => !a.has_narcotics);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-slate-400 text-sm">{apparatusList.length} unit{apparatusList.length !== 1 ? 's' : ''} · {narcoticsApparatus.length} with narcotics</p>
        <Button size="sm" onClick={() => setShowAdd(v => !v)} className="bg-blue-600 hover:bg-blue-700 h-8">
          <Plus className="w-3.5 h-3.5 mr-1" />{showAdd ? 'Cancel' : 'Add Apparatus'}
        </Button>
      </div>

      {showAdd && (
        <div className="bg-slate-800/60 border border-blue-500/30 rounded-xl p-4 space-y-3">
          <p className="text-blue-300 text-sm font-semibold">New Apparatus</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Unit ID *</label>
              <Input value={form.unit_id} onChange={e => setForm({ ...form, unit_id: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="E1, M2, L3..." />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Type *</label>
              <select value={apparatusTypes.includes(form.type) ? form.type : (form.type ? '__custom__' : '')}
                onChange={e => { if (e.target.value !== '__custom__') setForm({ ...form, type: e.target.value }); }}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
                <option value="">Select type...</option>
                {apparatusTypes.map(t => <option key={t} value={t}>{t}</option>)}
                <option value="__custom__">+ Custom...</option>
              </select>
              {form.type && !apparatusTypes.includes(form.type) && (
                <Input value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm mt-1" placeholder="Custom type..." />
              )}
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Station</label>
              <select value={form.station_id || ''}
                onChange={e => setForm({ ...form, station_id: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
                <option value="">No Station</option>
                {stations.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Check Frequency</label>
              <select value={form.check_frequency || 'daily'}
                onChange={e => setForm({ ...form, check_frequency: e.target.value })}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Year</label>
              <Input value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="2020" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Make/Model</label>
              <Input value={form.make_model} onChange={e => setForm({ ...form, make_model: e.target.value })} className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Pierce Enforcer..." />
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer p-3 bg-slate-700/50 rounded-lg border border-slate-600 hover:border-orange-500/50 transition-colors">
            <div className={`relative w-10 h-6 rounded-full transition-colors ${form.has_narcotics ? 'bg-orange-600' : 'bg-slate-600'}`}
              onClick={() => setForm({ ...form, has_narcotics: !form.has_narcotics })}>
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.has_narcotics ? 'translate-x-5' : 'translate-x-1'}`} />
            </div>
            <div>
              <p className="text-white text-sm font-medium flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5 text-orange-400" />Carries Narcotics
              </p>
              <p className="text-slate-400 text-xs">Automatically tracked in narcotics module</p>
            </div>
          </label>
          <div className="border-t border-white/10 pt-3">
            <ApparatusStaffingEditor
              requirements={form.staffing_requirements || []}
              onChange={reqs => setForm({ ...form, staffing_requirements: reqs })}
            />
          </div>
          <p className="text-xs text-slate-500">Assigning a station will automatically create a linked apparatus entry in the Department Checks system.</p>
          <Button size="sm" onClick={() => createMutation.mutate(form)} disabled={!form.unit_id || !form.type || createMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700 h-8">
            <Plus className="w-3.5 h-3.5 mr-1" />{createMutation.isPending ? 'Adding...' : 'Add Apparatus'}
          </Button>
        </div>
      )}

      {narcoticsApparatus.length > 0 && (
        <div>
          <p className="text-xs text-orange-400 uppercase tracking-widest font-semibold mb-2 flex items-center gap-1.5"><FlaskConical className="w-3 h-3" />Narcotics Units</p>
          <div className="space-y-2">
            {narcoticsApparatus.map(a => (
              <ApparatusRow key={a.id} apparatus={a} apparatusTypes={apparatusTypes} stations={stations}
                onSave={(id, data) => updateMutation.mutate({ id, data })}
                onDelete={(id) => { if (window.confirm('Delete this apparatus and its linked check category?')) deleteMutation.mutate(id); }}
                onCopy={handleCopy} />
            ))}
          </div>
        </div>
      )}

      {regularApparatus.length > 0 && (
        <div>
          {narcoticsApparatus.length > 0 && <p className="text-xs text-slate-400 uppercase tracking-widest font-semibold mb-2 mt-3">All Other Units</p>}
          <div className="space-y-2">
            {regularApparatus.map(a => (
              <ApparatusRow key={a.id} apparatus={a} apparatusTypes={apparatusTypes} stations={stations}
                onSave={(id, data) => updateMutation.mutate({ id, data })}
                onDelete={(id) => { if (window.confirm('Delete this apparatus and its linked check category?')) deleteMutation.mutate(id); }}
                onCopy={handleCopy} />
            ))}
          </div>
        </div>
      )}

      {apparatusList.length === 0 && !showAdd && (
        <p className="text-slate-500 text-sm text-center py-6">No apparatus configured yet.</p>
      )}
    </div>
  );
}