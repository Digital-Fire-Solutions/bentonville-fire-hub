import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Settings, Truck, MapPin, Clock, RefreshCw, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import GlassCard from '../ui/GlassCard';

const STATUS_STYLES = {
  Available:        { dot: 'bg-green-400',  ring: 'ring-green-500/30',  text: 'text-green-300',  card: 'border-green-500/25' },
  'On Call':        { dot: 'bg-red-400',    ring: 'ring-red-500/40',    text: 'text-red-300',    card: 'border-red-500/40' },
  'En Route':       { dot: 'bg-orange-400', ring: 'ring-orange-500/40', text: 'text-orange-300', card: 'border-orange-500/40' },
  'On Scene':       { dot: 'bg-red-500',    ring: 'ring-red-500/50',    text: 'text-red-300',    card: 'border-red-500/40' },
  Transporting:     { dot: 'bg-orange-400', ring: 'ring-orange-500/40', text: 'text-orange-300', card: 'border-orange-500/40' },
  Returning:        { dot: 'bg-blue-400',   ring: 'ring-blue-500/30',   text: 'text-blue-300',   card: 'border-blue-500/25' },
  'Out of Service': { dot: 'bg-slate-500',  ring: 'ring-slate-500/30',   text: 'text-slate-400',  card: 'border-slate-600/40' },
};

function styleFor(status) { return STATUS_STYLES[status] || STATUS_STYLES['Out of Service']; }

function formatDuration(min) {
  if (min == null) return '--';
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60); const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export default function CADBoardWidget() {
  const queryClient = useQueryClient();
  const [showSettings, setShowSettings] = useState(false);

  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
    staleTime: 30 * 60 * 1000,
  });

  const { data: cadData, isLoading } = useQuery({
    queryKey: ['cad-units'],
    queryFn: async () => (await base44.functions.invoke('getCADUnits')).data,
    refetchInterval: 30000,
    staleTime: 25000,
    refetchOnWindowFocus: false,
  });

  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-active'],
    queryFn: () => base44.entities.Apparatus.filter({ is_active: true }),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const p = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return p[0] || null;
    },
    enabled: !!currentUser?.email,
    staleTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const selectedIds = preferences?.cad_widget_unit_ids || [];
  const units = cadData?.units || [];

  const visibleUnits = useMemo(() => {
    if (!cadData) return [];
    if (selectedIds.length === 0) return units;
    return units.filter(u => selectedIds.includes(u.unit_id));
  }, [units, selectedIds, cadData]);

  const toggleUnit = async (unitId) => {
    try {
      if (!preferences) {
        await base44.entities.UserPreferences.create({ cad_widget_unit_ids: [unitId] });
      } else {
        const next = selectedIds.includes(unitId)
          ? selectedIds.filter(x => x !== unitId)
          : [...selectedIds, unitId];
        await base44.entities.UserPreferences.update(preferences.id, { cad_widget_unit_ids: next });
      }
      queryClient.invalidateQueries({ queryKey: ['user-preferences'] });
    } catch (e) {
      // ignore
    }
  };

  return (
    <>
      <GlassCard className="p-3 sm:p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-red-500/20 border border-red-500/30 flex items-center justify-center">
              <Truck className="w-3.5 h-3.5 text-red-400" />
            </div>
            <div>
              <h3 className="text-white font-semibold text-xs sm:text-sm leading-tight">CAD Board</h3>
              <p className="text-[9px] text-slate-400 leading-tight">Live unit status</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => queryClient.invalidateQueries({ queryKey: ['cad-units'] })}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Customize units"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isLoading && units.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
          </div>
        ) : units.length === 0 ? (
          <p className="text-slate-500 text-center py-6 text-sm">No apparatus found. Add apparatus in Department Checks admin.</p>
        ) : visibleUnits.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-slate-400 text-sm mb-2">No units selected.</p>
            <Button size="sm" variant="outline" onClick={() => setShowSettings(true)} className="border-slate-600 text-slate-200">
              <Settings className="w-3.5 h-3.5 mr-1.5" />Choose units to display
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[260px] overflow-y-auto pr-1">
            {visibleUnits.map(unit => {
              const s = styleFor(unit.status);
              const onCall = !!unit.address;
              return (
                <div
                  key={unit.unit_id}
                  className={`relative rounded-lg border ${s.card} bg-slate-900/50 p-2 ring-1 ${s.ring} overflow-hidden`}
                >
                  {onCall && <div className="absolute top-0 left-0 right-0 h-0.5 bg-red-500/60 animate-pulse" />}
                  <div className="flex items-start justify-between mb-1.5">
                    <div>
                      <p className="text-white font-bold text-sm leading-tight">{unit.unit_name}</p>
                      <p className="text-[10px] text-slate-400 leading-tight">{unit.type || ''}</p>
                    </div>
                    <span className={`w-2 h-2 rounded-full ${s.dot} ${onCall ? 'animate-pulse' : ''}`} />
                  </div>
                  <p className={`text-xs font-semibold ${s.text} mb-1.5`}>{unit.status}</p>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-1">
                    <Clock className="w-2.5 h-2.5" />
                    {formatDuration(unit.duration_minutes)}
                  </div>
                  {onCall && (
                    <div className="flex items-start gap-1 text-[10px] text-slate-300 pt-1 border-t border-white/5">
                      <MapPin className="w-2.5 h-2.5 mt-0.5 flex-shrink-0 text-red-400" />
                      <span className="line-clamp-2 leading-tight">{unit.address}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {cadData?.source === 'sample' && (
          <p className="text-[9px] text-slate-600 mt-2 text-center">Sample data — awaiting CAD API connection</p>
        )}
      </GlassCard>

      <Dialog open={showSettings} onOpenChange={(o) => !o && setShowSettings(false)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md shadow-2xl max-h-[70vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Choose Units to Display</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-slate-400 mb-3">
            {selectedIds.length === 0
              ? 'All units are shown. Select specific units to filter the board.'
              : `${selectedIds.length} unit${selectedIds.length === 1 ? '' : 's'} selected.`}
          </p>
          <div className="space-y-1.5">
            {apparatus.map(app => {
              const checked = selectedIds.includes(app.unit_id);
              return (
                <button
                  key={app.id}
                  onClick={() => toggleUnit(app.unit_id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border transition-all text-left ${
                    checked ? 'bg-red-500/15 border-red-500/40' : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <p className="text-white text-sm font-medium">{app.unit_id}</p>
                    <p className="text-[10px] text-slate-400">{app.type}</p>
                  </div>
                  <div className={`w-5 h-5 rounded border flex items-center justify-center ${checked ? 'bg-red-500 border-red-500' : 'border-slate-600'}`}>
                    {checked && <X className="w-3 h-3 text-white" />}
                  </div>
                </button>
              );
            })}
            {apparatus.length === 0 && <p className="text-slate-500 text-sm text-center py-4">No apparatus configured.</p>}
          </div>
          {selectedIds.length > 0 && (
            <Button
              variant="ghost"
              className="w-full text-slate-400 hover:text-white"
              onClick={async () => {
                if (preferences) {
                  await base44.entities.UserPreferences.update(preferences.id, { cad_widget_unit_ids: [] });
                  queryClient.invalidateQueries({ queryKey: ['user-preferences'] });
                }
              }}
            >
              Show all units
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}