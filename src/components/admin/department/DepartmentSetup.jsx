import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Truck, Shield, Settings2, ToggleLeft, ToggleRight, Plus, X, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import StationManager from './StationManager';
import ApparatusManager from './ApparatusManager';
import RanksManager from './RanksManager';
import RotationSettings from './RotationSettings';
import TimeZoneSettings from './TimeZoneSettings';

const TABS = [
  { id: 'stations', label: 'Stations', icon: Building2 },
  { id: 'apparatus', label: 'Apparatus', icon: Truck },
  { id: 'ranks', label: 'Ranks / Roles', icon: Shield },
  { id: 'config', label: 'Dept Config', icon: Settings2 },
];

function DeptConfigPanel() {
  const queryClient = useQueryClient();
  const [newType, setNewType] = useState('');

  const { data: config } = useQuery({
    queryKey: ['department-config'],
    queryFn: async () => { const r = await base44.entities.DepartmentConfig.list(); return r[0] || null; },
    staleTime: 10 * 60 * 1000,
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      if (config?.id) return base44.entities.DepartmentConfig.update(config.id, data);
      return base44.entities.DepartmentConfig.create({ ...data, is_active: true });
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['department-config'] }); toast.success('Config saved'); }
  });

  const defaults = {
    uses_stations: true,
    station_grouping_label: 'Station',
    apparatus_types: ['Engine', 'Medic', 'Ladder', 'Rescue', 'Tanker', 'Brush', 'Command', 'Other'],
    department_name: '',
  };
  const current = { ...defaults, ...config };

  const update = (field, value) => saveMutation.mutate({ ...current, [field]: value });

  const addType = () => {
    if (!newType.trim()) return;
    const types = [...(current.apparatus_types || []), newType.trim()];
    update('apparatus_types', types);
    setNewType('');
  };

  const removeType = (type) => {
    update('apparatus_types', current.apparatus_types.filter(t => t !== type));
  };

  return (
    <div className="space-y-5">
      <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4 space-y-4">
        <p className="text-white font-semibold text-sm">Department Identity</p>
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Department Name</label>
          <Input
            defaultValue={current.department_name}
            onBlur={e => update('department_name', e.target.value)}
            className="bg-slate-700 border-slate-600 text-white"
            placeholder="Bentonville Fire Department..."
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Station Label (what you call stations)</label>
          <Input
            defaultValue={current.station_grouping_label}
            onBlur={e => update('station_grouping_label', e.target.value)}
            className="bg-slate-700 border-slate-600 text-white"
            placeholder="Station, Post, Division, District..."
          />
        </div>
      </div>

      <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-white font-semibold text-sm">Use Stations</p>
            <p className="text-slate-400 text-xs">Disable for agencies that don't use physical stations</p>
          </div>
          <button onClick={() => update('uses_stations', !current.uses_stations)} className="text-slate-300 hover:text-white transition-colors">
            {current.uses_stations
              ? <ToggleRight className="w-9 h-9 text-emerald-400" />
              : <ToggleLeft className="w-9 h-9 text-slate-500" />}
          </button>
        </div>
      </div>

      <TimeZoneSettings />

      <RotationSettings />

      <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4 space-y-3">
        <p className="text-white font-semibold text-sm">Apparatus Types</p>
        <p className="text-slate-400 text-xs">Custom type labels used when creating apparatus</p>
        <div className="flex flex-wrap gap-2">
          {(current.apparatus_types || []).map(type => (
            <span key={type} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 border border-white/10 rounded-lg text-sm text-white">
              {type}
              <button onClick={() => removeType(type)} className="text-slate-500 hover:text-red-400 transition-colors">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <Input value={newType} onChange={e => setNewType(e.target.value)} onKeyDown={e => e.key === 'Enter' && addType()}
            className="bg-slate-700 border-slate-600 text-white h-8 text-sm" placeholder="Add type (e.g., Tiller, Quint)..." />
          <Button size="sm" onClick={addType} disabled={!newType.trim()} className="bg-blue-600 hover:bg-blue-700 h-8 flex-shrink-0">
            <Plus className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function DepartmentSetup() {
  const [activeTab, setActiveTab] = useState('stations');

  return (
    <div className="space-y-4">
      {/* Tab bar */}
      <div className="flex gap-1 bg-slate-900/60 rounded-xl p-1 border border-white/5">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === 'stations' && <StationManager />}
      {activeTab === 'apparatus' && <ApparatusManager />}
      {activeTab === 'ranks' && <RanksManager />}
      {activeTab === 'config' && <DeptConfigPanel />}
    </div>
  );
}