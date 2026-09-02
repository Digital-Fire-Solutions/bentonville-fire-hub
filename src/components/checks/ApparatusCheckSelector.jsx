import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApparatusData } from '../hooks/useApparatusData';
import GlassCard from '../ui/GlassCard';
import ApparatusCheckForm from './ApparatusCheckForm';
import RigSideReport from './RigSideReport';
import { ChevronRight, Wrench, Building2, ClipboardList, BookOpen, AlertTriangle } from 'lucide-react';
import { Progress } from '../ui/progress';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { requiresDailyCheck, normalizeStatus } from '@/utils/checkStatus';
import ApparatusActionsMenu from './ApparatusActionsMenu';

export default function ApparatusCheckSelector({ currentUser, onNavigationChange }) {
  const { categories } = useApparatusData();
  const [selectedStation, setSelectedStation] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [stationTab, setStationTab] = useState('checks'); // 'checks' | 'report'
  const queryClient = useQueryClient();

  React.useEffect(() => {
    if (onNavigationChange) {
      onNavigationChange({
        level: selectedCategory ? 'apparatus' : selectedStation ? 'station' : 'stations',
        onBack: selectedCategory
          ? () => setSelectedCategory(null)
          : selectedStation
          ? () => { setSelectedStation(null); setStationTab('checks'); }
          : null
      });
    }
  }, [selectedStation, selectedCategory, onNavigationChange]);

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'name')
  });

  // Fetch open alerts for all stations to show badges
  const { data: allOpenAlerts = [] } = useQuery({
    queryKey: ['all-open-handoff-alerts'],
    queryFn: () => base44.entities.HandoffAlert.filter({ status: 'open' }),
    staleTime: 60 * 1000,
  });

  // Auto-populate a HandoffAlert when a check has failures
  const handleCheckComplete = async (categoryName, stationId, failedItems) => {
    if (!failedItems || failedItems.length === 0) return;
    try {
      await Promise.all(failedItems.map(item =>
        base44.entities.HandoffAlert.create({
          station_id: stationId,
          apparatus_name: categoryName,
          title: `Failed check: ${item.label}`,
          description: item.notes ? `Notes: ${item.notes}` : `${item.label} failed during apparatus check.`,
          priority: 'caution',
          status: 'open',
          source: 'apparatus_check',
          created_by_name: currentUser?.full_name || currentUser?.email,
          shift_date: format(new Date(), 'yyyy-MM-dd'),
          comments: [],
        })
      ));
      queryClient.invalidateQueries({ queryKey: ['handoff-alerts', stationId] });
      toast.success(`${failedItems.length} failure(s) added to Rig Side Report`);
    } catch (e) {
      // Non-critical — don't block the check flow
    }
  };

  // Derived values (no hooks below this line)
  const stationApparatus = selectedStation
    ? categories.filter(c => c.station_id === selectedStation.id && c.is_active).sort((a, b) => a.order - b.order)
    : [];

  const totalApparatus = categories.filter(c => c.is_active && requiresDailyCheck(c)).length;
  const totalCheckedToday = categories.filter(c => {
    if (!c.last_check_date || !c.is_active || !requiresDailyCheck(c)) return false;
    return new Date(c.last_check_date).toDateString() === new Date().toDateString();
  }).length;
  const totalOpenAlerts = allOpenAlerts.length;

  const getCheckStatus = (apparatus) => {
    if (!apparatus.last_check_date) return 'Not Checked';
    const lastCheck = new Date(apparatus.last_check_date);
    const today = new Date();
    if (lastCheck.toDateString() === today.toDateString()) return `✓ Checked Today (${apparatus.last_check_status})`;
    const daysSince = Math.floor((today - lastCheck) / (1000 * 60 * 60 * 24));
    return `Last: ${daysSince}d ago (${apparatus.last_check_status})`;
  };

  const getCheckProgress = (apparatus) => {
    if (!apparatus.last_check_date) return 0;
    const daysSince = Math.floor((new Date() - new Date(apparatus.last_check_date)) / (1000 * 60 * 60 * 24));
    return Math.max(0, 100 - daysSince * 100);
  };

  // View: check form
  if (selectedCategory) {
    return (
      <div className="space-y-4">
        <ApparatusCheckForm
          categoryId={selectedCategory.id}
          categoryName={selectedCategory.name}
          stationId={selectedStation?.id}
          onComplete={(failedItems) => {
            handleCheckComplete(selectedCategory.name, selectedStation?.id, failedItems);
            setSelectedCategory(null);
          }}
        />
      </div>
    );
  }

  // View: station detail
  if (selectedStation) {
    return (
      <div className="space-y-4">
        <GlassCard className="p-5 bg-gradient-to-br from-slate-800/50 to-slate-900/50 border-slate-700/50 relative overflow-hidden">
          <div className={`absolute inset-0 ${selectedStation.color || 'bg-blue-600'} opacity-10`} />
          <div className={`absolute top-0 left-0 right-0 h-1.5 ${selectedStation.color || 'bg-blue-600'}`} />
          <div className="flex items-center gap-3 relative z-10">
            <div className={`w-14 h-14 rounded-xl ${selectedStation.color || 'bg-blue-600'} flex items-center justify-center shadow-xl`}>
              <Building2 className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">{selectedStation.name}</h2>
              <p className="text-slate-400 text-sm">{stationApparatus.length} apparatus</p>
            </div>
          </div>
        </GlassCard>

        <div className="flex gap-1 bg-slate-800/50 rounded-xl p-1 border border-slate-700/50">
          <button
            onClick={() => setStationTab('checks')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${stationTab === 'checks' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <ClipboardList className="w-4 h-4" /> Apparatus Checks
          </button>
          <button
            onClick={() => setStationTab('report')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${stationTab === 'report' ? 'bg-orange-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <BookOpen className="w-4 h-4" /> Rig Side Report
          </button>
        </div>

        {stationTab === 'checks' && (
          <div className="grid md:grid-cols-2 gap-4">
            {stationApparatus.map(apparatus => {
              const needsCheck = requiresDailyCheck(apparatus);
              const status = normalizeStatus(apparatus.current_status);
              return (
              <GlassCard key={apparatus.id} className={`p-4 transition-colors border border-slate-700/50 group ${needsCheck ? 'hover:bg-slate-800/50 cursor-pointer' : 'opacity-75'}`} onClick={needsCheck ? () => setSelectedCategory(apparatus) : undefined}>
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold text-white group-hover:text-blue-400 transition">{apparatus.name}</h3>
                        {!needsCheck && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${status === 'Out of Service' ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'}`}>{status}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{needsCheck ? getCheckStatus(apparatus) : 'No daily check required'}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <ApparatusActionsMenu apparatus={apparatus} stations={stations} currentUser={currentUser} />
                      {needsCheck && <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-400 transition" />}
                    </div>
                  </div>
                  {needsCheck && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Check Status</span>
                        <span className={`font-semibold ${apparatus.last_check_status === 'pass' ? 'text-green-400' : apparatus.last_check_status === 'fail' ? 'text-red-400' : 'text-slate-400'}`}>
                          {apparatus.last_check_status || 'Pending'}
                        </span>
                      </div>
                      <Progress value={getCheckProgress(apparatus)} className="h-2" />
                    </div>
                  )}
                </div>
              </GlassCard>
              );
            })}
            {stationApparatus.length === 0 && (
              <GlassCard className="p-6 text-center text-slate-400 col-span-2"><p>No apparatus at this station.</p></GlassCard>
            )}
          </div>
        )}

        {stationTab === 'report' && (
          <RigSideReport station={selectedStation} stationApparatus={stationApparatus} currentUser={currentUser} />
        )}
      </div>
    );
  }

  // View: station list
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-800/40 border border-slate-700/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
            <Wrench className="w-4 h-4 text-blue-400" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white leading-tight">Apparatus Checks</h2>
            <p className="text-slate-400 text-[11px] leading-tight">Select your station to begin</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-500/15 border border-blue-500/30">
            <span className="text-blue-300 font-bold text-sm leading-none">{totalCheckedToday}<span className="text-slate-500 font-normal">/{totalApparatus}</span></span>
            <span className="text-blue-400/70 text-[11px] leading-none">today</span>
          </div>
          {totalOpenAlerts > 0 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300 font-bold text-sm leading-none">{totalOpenAlerts}</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stations.map(station => {
          const stApparatus = categories.filter(c => c.station_id === station.id && c.is_active);
          const requiredApparatus = stApparatus.filter(requiresDailyCheck);
          const reserveCount = stApparatus.length - requiredApparatus.length;
          const checkedToday = requiredApparatus.filter(a => a.last_check_date && new Date(a.last_check_date).toDateString() === new Date().toDateString()).length;
          const stationOpenAlerts = allOpenAlerts.filter(a => a.station_id === station.id).length;
          const stationColor = station.color || 'bg-blue-600';
          const borderColor = stationColor.replace('bg-', 'border-');
          return (
            <GlassCard key={station.id} className={`p-4 hover:bg-slate-800/50 transition-all cursor-pointer border-2 ${borderColor} group relative overflow-hidden shadow-lg`} onClick={() => setSelectedStation(station)}>
              <div className={`absolute inset-0 ${stationColor} opacity-5`} />
              <div className={`absolute top-0 left-0 right-0 h-2 ${stationColor}`} />
              <div className="space-y-3 relative z-10">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="relative">
                      <div className={`w-12 h-12 rounded-xl ${stationColor} flex items-center justify-center shadow-xl flex-shrink-0 border-2 border-white/10`}>
                        <span className="text-white font-bold text-lg">{station.number}</span>
                      </div>
                      {stationOpenAlerts > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-amber-500 text-white text-xs font-bold rounded-full flex items-center justify-center shadow-lg">
                          {stationOpenAlerts}
                        </span>
                      )}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white group-hover:text-blue-400 transition">{station.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">{requiredApparatus.length} to check{reserveCount > 0 ? ` · ${reserveCount} reserve/OOS` : ''}{stationOpenAlerts > 0 ? ` · ${stationOpenAlerts} alert${stationOpenAlerts > 1 ? 's' : ''}` : ''}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-400 transition" />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Daily Progress</span>
                    <span className="font-semibold text-blue-400">{requiredApparatus.length > 0 ? `${checkedToday}/${requiredApparatus.length}` : 'No checks req.'}</span>
                  </div>
                  <Progress value={requiredApparatus.length > 0 ? (checkedToday / requiredApparatus.length) * 100 : 0} className="h-2" />
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {stations.length === 0 && (
        <GlassCard className="p-6 text-center text-slate-400"><p>No stations configured.</p></GlassCard>
      )}
    </div>
  );
}