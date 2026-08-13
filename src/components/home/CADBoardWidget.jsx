import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Settings, Truck, MapPin, Clock, RefreshCw, X, Users, Map as MapIcon, AlertTriangle, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import GlassCard from '../ui/GlassCard';
import { ROLE_ORDER, getRoleLabel } from '../../constants/scheduler';
import { useDailyData } from '../../hooks/useDailyData';
import { STATUS_STYLES, STATUS_ORDER, ON_CALL_STATUSES, LONG_CALL_MINUTES, styleFor, formatDuration } from './cadConstants';
import CADMapDialog from './CADMapDialog';
import { createPageUrl } from '@/utils';

export default function CADBoardWidget({ full = false }) {
  const queryClient = useQueryClient();
  const [showSettings, setShowSettings] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [sortBy, setSortBy] = useState('station');
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [now, setNow] = useState(Date.now());
  // On mobile the board starts collapsed to keep the home screen compact.
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
    staleTime: 30 * 60 * 1000,
  });

  const { data: cadData, isLoading, isError } = useQuery({
    queryKey: ['cad-units'],
    queryFn: async () => (await base44.functions.invoke('getCADUnits')).data,
    refetchInterval: 30000,
    staleTime: 25000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-active'],
    queryFn: () => base44.entities.Apparatus.filter({ is_active: true }),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: stations = [] } = useQuery({
    queryKey: ['stations-active'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }),
    staleTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const today = useMemo(() => new Date(), []);
  const { data: persistedShifts = [] } = useQuery({
    queryKey: ['employee-shifts-all'],
    queryFn: () => base44.entities.EmployeeShift.list('-start_date', 500),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const { dayShifts, getDisplayName, users } = useDailyData({ date: today, shifts: persistedShifts });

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

  const stationName = (sid) => {
    const st = stations.find(s => s.id === sid);
    return st ? `Station ${st.number}` : 'Unassigned';
  };

  const counts = useMemo(() => {
    const c = { onCall: 0, available: 0, oos: 0 };
    visibleUnits.forEach(u => {
      if (ON_CALL_STATUSES.includes(u.status)) c.onCall++;
      else if (u.status === 'Available' || u.status === 'In quarters') c.available++;
      else if (u.status === 'Out of Service' || u.status === 'Unavailable') c.oos++;
    });
    return c;
  }, [visibleUnits]);

  const updatedAgo = cadData?.updated_at ? Math.max(0, Math.floor((now - new Date(cadData.updated_at).getTime()) / 1000)) : null;
  const isStale = updatedAgo != null && updatedAgo > 90;

  const selectedApparatus = selectedUnit ? apparatus.find(a => a.unit_id === selectedUnit.unit_id) : null;
  const personnel = useMemo(() => {
    if (!selectedApparatus) return [];
    return dayShifts
      .filter(s => s.apparatus_id === selectedApparatus.id)
      .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  }, [selectedApparatus, dayShifts]);

  const sortedGroups = useMemo(() => {
    const arr = [...visibleUnits];
    if (sortBy === 'status') {
      arr.sort((a, b) =>
        (STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)) ||
        String(a.unit_id || '').localeCompare(String(b.unit_id || ''))
      );
      return [{ key: 'all', label: null, units: arr }];
    }
    if (sortBy === 'time') {
      arr.sort((a, b) => (b.duration_minutes || 0) - (a.duration_minutes || 0));
      return [{ key: 'all', label: null, units: arr }];
    }
    // station grouping
    arr.sort((a, b) => {
      const sa = stations.find(s => s.id === a.station_id)?.number ?? 999;
      const sb = stations.find(s => s.id === b.station_id)?.number ?? 999;
      return sa - sb || String(a.unit_id || '').localeCompare(String(b.unit_id || ''));
    });
    const groups = {};
    arr.forEach(u => { const sid = u.station_id || 'unassigned'; (groups[sid] = groups[sid] || []).push(u); });
    const ordered = [...stations].sort((a, b) => (a.number || 0) - (b.number || 0)).map(s => s.id);
    const keys = [...new Set([...ordered, ...Object.keys(groups)])].filter(k => groups[k]);
    return keys.map(k => ({ key: k, label: stationName(k), units: groups[k] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleUnits, sortBy, stations]);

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
    } catch (e) { /* ignore */ }
  };

  const renderUnit = (unit) => {
    const s = styleFor(unit.status);
    const onCall = !!unit.address;
    const longCall = ON_CALL_STATUSES.includes(unit.status) && (unit.duration_minutes || 0) >= LONG_CALL_MINUTES;
    return (
      <button
        key={unit.unit_id}
        onClick={() => setSelectedUnit(unit)}
        className={`relative w-full text-left rounded-md border ${s.card} bg-slate-900/50 p-1 sm:p-1.5 ring-1 ${longCall ? 'ring-2 ring-amber-400/70' : s.ring} overflow-hidden hover:bg-slate-800/60 transition-colors`}
      >
        {onCall && <div className="absolute top-0 left-0 right-0 h-0.5 bg-red-500/60 animate-pulse" />}
        <div className="flex items-center justify-between gap-1">
          <span className="text-white font-bold text-xs leading-none truncate">{unit.unit_name}</span>
          <span className={`w-1.5 h-1.5 rounded-full ${s.dot} ${onCall ? 'animate-pulse' : ''} flex-shrink-0`} />
        </div>
        <div className="flex items-center justify-between mt-1 gap-1">
          <span className={`text-[10px] font-medium ${s.text} truncate`}>{unit.status}</span>
          <span className={`text-[9px] flex items-center gap-0.5 flex-shrink-0 ${longCall ? 'text-amber-400' : 'text-slate-500'}`}>
            {longCall && <AlertTriangle className="w-2 h-2" />}<Clock className="w-2 h-2" />{formatDuration(unit.duration_minutes)}
          </span>
        </div>
      </button>
    );
  };

  return (
    <>
      <GlassCard className={full ? 'p-4 sm:p-5' : 'p-2.5 sm:p-4'}>
        <div className="flex items-center justify-between mb-2">
          <Link to={createPageUrl('CADPortal')} className="flex items-center gap-2 group" title="Open CAD Portal">
            <div className="w-7 h-7 rounded-lg bg-red-500/20 border border-red-500/30 flex items-center justify-center group-hover:bg-red-500/30 transition-colors">
              <Truck className="w-3.5 h-3.5 text-red-400" />
            </div>
            <div>
              <h3 className="text-white font-semibold text-xs sm:text-sm leading-tight group-hover:text-red-300 transition-colors">CAD Board</h3>
              <p className="text-[9px] text-slate-400 leading-tight hidden sm:block">Live unit status</p>
            </div>
          </Link>
          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* Mobile collapse toggle */}
            <button
              onClick={() => setCollapsed(c => !c)}
              className="sm:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title={collapsed ? 'Expand' : 'Collapse'}
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`} />
            </button>
            {/* Controls (map / sort / refresh / settings) only appear after expanding on mobile */}
            <div className={`${collapsed ? 'hidden sm:flex' : 'flex'} items-center gap-1 sm:gap-1.5`}>
              <button
                onClick={() => setShowMap(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                title="Live map"
              >
                <MapIcon className="w-3.5 h-3.5" />
              </button>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="h-7 w-[80px] sm:w-[96px] text-[10px] bg-slate-800/60 border-slate-700 text-slate-200 px-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white text-xs">
                  <SelectItem value="station" className="text-xs">By Station</SelectItem>
                  <SelectItem value="status" className="text-xs">By Status</SelectItem>
                  <SelectItem value="time" className="text-xs">By Time</SelectItem>
                </SelectContent>
              </Select>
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
        </div>

        {/* Counts are always visible — at-a-glance available/unavailable even when collapsed */}
        <div className="flex items-center gap-2 mb-2 text-[10px] flex-wrap">
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/15 text-red-300">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> {counts.onCall} On Call
          </span>
          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-green-500/15 text-green-300">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400" /> {counts.available} Available
          </span>
          {counts.oos > 0 && (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-400">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500" /> {counts.oos} OOS
            </span>
          )}
          {updatedAgo != null && (
            <span className={`ml-auto flex items-center gap-0.5 ${isStale ? 'text-amber-400' : 'text-slate-500'}`}>
              <Clock className="w-2.5 h-2.5" /> {updatedAgo}s ago
              {isStale && <span className="ml-1 text-[9px] uppercase tracking-wider">stale</span>}
            </span>
          )}
        </div>

        {isError ? (
          <div className="text-center py-6">
            <p className="text-red-400 text-sm mb-2">Couldn't reach the CAD feed.</p>
            <Button size="sm" variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ['cad-units'] })} className="border-slate-600 text-slate-200">
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />Retry
            </Button>
          </div>
        ) : isLoading && units.length === 0 ? (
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
          <div className={`${full ? 'max-h-[70vh]' : 'max-h-[180px] sm:max-h-[260px]'} ${collapsed ? 'hidden sm:block' : 'block'} overflow-y-auto pr-1 space-y-2`}>
            {sortedGroups.map(group => (
              <div key={group.key}>
                {group.label && (
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">{group.label}</p>
                )}
                <div className={`grid ${full ? 'grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-1.5' : 'grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-1 sm:gap-1.5'}`}>
                  {group.units.map(renderUnit)}
                </div>
              </div>
            ))}
          </div>
        )}

        {cadData?.source === 'sample' && (
          <p className="text-[9px] text-slate-600 mt-2 text-center">
            {cadData?.live_error ? `Live feed unavailable — showing sample data (${cadData.live_error})` : 'Sample data — awaiting CAD API connection'}
          </p>
        )}
      </GlassCard>

      <Dialog open={!!selectedUnit} onOpenChange={(o) => !o && setSelectedUnit(null)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-sm shadow-2xl" style={{ transform: 'translate(-50%, -50%)' }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Truck className="w-4 h-4 text-red-400" />
              {selectedUnit?.unit_name}
              <span className="text-slate-400 font-normal text-sm">· {selectedUnit?.type}</span>
            </DialogTitle>
          </DialogHeader>
          {selectedUnit && (() => {
            const s = styleFor(selectedUnit.status);
            const onCall = !!selectedUnit.address;
            return (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${s.dot} ${onCall ? 'animate-pulse' : ''}`} />
                  <span className={`text-sm font-semibold ${s.text}`}>{selectedUnit.status}</span>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 text-slate-400 flex-shrink-0" />
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase tracking-wider">Location</p>
                      <p className="text-white">{onCall ? selectedUnit.address : `In quarters — ${stationName(selectedUnit.station_id)}`}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 mt-0.5 text-slate-400 flex-shrink-0" />
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase tracking-wider">Time at status</p>
                      <p className="text-white">
                        {formatDuration(selectedUnit.duration_minutes)}
                        {selectedUnit.status_since
                          ? ` (since ${new Date(selectedUnit.status_since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Users className="w-3.5 h-3.5 mt-0.5 text-slate-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-500 text-[10px] uppercase tracking-wider">Personnel</p>
                      {personnel.length === 0 ? (
                        <p className="text-slate-500 italic">No personnel assigned</p>
                      ) : (
                        <ul className="space-y-1">
                          {personnel.map(p => {
                            const isMedic = /medic|ambulance/i.test(selectedApparatus?.type || '');
                            const emsLevel = isMedic
                              ? users?.find(u => u.email === p.employee_email)?.ems_level
                              : null;
                            return (
                              <li key={p.id} className="text-white flex items-center gap-2">
                                <span className="truncate">{getDisplayName(p.employee_email, p.employee_name)}</span>
                                <span className={`text-[9px] px-1.5 py-0.5 rounded flex-shrink-0 ${
                                  emsLevel
                                    ? (emsLevel.toLowerCase().includes('paramedic')
                                      ? 'bg-yellow-500/20 text-yellow-300'
                                      : 'bg-white/10 text-white')
                                    : 'bg-slate-700 text-slate-300'
                                }`}>
                                  {emsLevel || getRoleLabel(p.role)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={showSettings} onOpenChange={(o) => !o && setShowSettings(false)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md shadow-2xl max-h-[70vh] overflow-y-auto" style={{ transform: 'translate(-50%, -50%)' }}>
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
      <CADMapDialog
        open={showMap}
        onClose={() => setShowMap(false)}
        units={visibleUnits}
        stationName={stationName}
      />
    </>
  );
}