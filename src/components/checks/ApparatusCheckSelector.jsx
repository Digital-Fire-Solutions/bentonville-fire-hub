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

  // If viewing check form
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

  // If at a station — tabs: Apparatus Checks | Rig Side Report
  if (selectedStation) {
    const stationApparatus = categories
      .filter(c => c.station_id === selectedStation.id && c.is_active)
      .sort((a, b) => a.order - b.order);

    const getCheckStatus = (apparatus) => {
      if (!apparatus.last_check_date) return 'Not Checked';
      const lastCheck = new Date(apparatus.last_check_date);
      const today = new Date();
      const isToday = lastCheck.toDateString() === today.toDateString();
      if (isToday) return `✓ Checked Today (${apparatus.last_check_status})`;
      const daysSince = Math.floor((today - lastCheck) / (1000 * 60 * 60 * 24));
      return `Last: ${daysSince}d ago (${apparatus.last_check_status})`;
    };

    const getCheckProgress = (apparatus) => {
      if (!apparatus.last_check_date) return 0;
      const lastCheck = new Date(apparatus.last_check_date);
      const now = new Date();
      const daysSince = Math.floor((now - lastCheck) / (1000 * 60 * 60 * 24));
      return Math.max(0, 100 - daysSince * 100);
    };

    return (
      <div className="space-y-4">
        {/* Station header */}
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

        {/* Tab switcher */}
        <div className="flex gap-1 bg-slate-800/50 rounded-xl p-1 border border-slate-700/50">
          <button
            onClick={() => setStationTab('checks')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              stationTab === 'checks'
                ? 'bg-blue-600 text-white shadow-lg'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Apparatus Checks
          </button>
          <button
            onClick={() => setStationTab('report')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              stationTab === 'report'
                ? 'bg-orange-600 text-white shadow-lg'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Rig Side Report
          </button>
        </div>

        {/* Tab content */}
        {stationTab === 'checks' && (
          <div className="grid md:grid-cols-2 gap-4">
            {stationApparatus.map(apparatus => (
              <GlassCard
                key={apparatus.id}
                className="p-4 hover:bg-slate-800/50 transition-colors border border-slate-700/50 cursor-pointer group"
                onClick={() => setSelectedCategory(apparatus)}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white group-hover:text-blue-400 transition">{apparatus.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">{getCheckStatus(apparatus)}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-400 transition" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Check Status</span>
                      <span className={`font-semibold ${
                        apparatus.last_check_status === 'pass' ? 'text-green-400' :
                        apparatus.last_check_status === 'fail' ? 'text-red-400' :
                        'text-slate-400'
                      }`}>
                        {apparatus.last_check_status || 'Pending'}
                      </span>
                    </div>
                    <Progress value={getCheckProgress(apparatus)} className="h-2" />
                  </div>
                </div>
              </GlassCard>
            ))}

            {stationApparatus.length === 0 && (
              <GlassCard className="p-6 text-center text-slate-400 col-span-2">
                <p>No apparatus at this station.</p>
              </GlassCard>
            )}
          </div>
        )}

        {stationTab === 'report' && (
          <RigSideReport
            station={selectedStation}
            stationApparatus={stationApparatus}
            currentUser={currentUser}
          />
        )}
      </div>
    );
  }

  // Overall summary
  const totalApparatus = categories.filter(c => c.is_active).length;
  const totalCheckedToday = categories.filter(c => {
    if (!c.last_check_date || !c.is_active) return false;
    return new Date(c.last_check_date).toDateString() === new Date().toDateString();
  }).length;
  const totalOpenAlerts = allOpenAlerts.length;

  // Station selection view
  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <GlassCard className="p-4 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/20">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Wrench className="w-7 h-7 text-blue-400 flex-shrink-0" />
            <div>
              <h2 className="text-xl font-bold text-white">Apparatus Checks</h2>
              <p className="text-slate-400 text-xs">Select your station to begin daily inspection</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-400">{totalCheckedToday}<span className="text-slate-500 text-sm font-normal">/{totalApparatus}</span></p>
              <p className="text-xs text-slate-400">Checked Today</p>
            </div>
            {totalOpenAlerts > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-500/30">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <div>
                  <p className="text-amber-300 font-bold text-sm leading-none">{totalOpenAlerts}</p>
                  <p className="text-amber-400/70 text-xs">Open Alerts</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </GlassCard>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stations.map(station => {
          const stationApparatus = categories.filter(c => c.station_id === station.id && c.is_active);
          const checkedToday = stationApparatus.filter(a => {
            if (!a.last_check_date) return false;
            const lastCheck = new Date(a.last_check_date);
            return lastCheck.toDateString() === new Date().toDateString();
          }).length;
          const stationOpenAlerts = allOpenAlerts.filter(a => a.station_id === station.id).length;

          const stationColor = station.color || 'bg-blue-600';
          const borderColor = stationColor.replace('bg-', 'border-');

          return (
            <GlassCard
              key={station.id}
              className={`p-4 hover:bg-slate-800/50 transition-all cursor-pointer border-2 ${borderColor} group relative overflow-hidden shadow-lg`}
              onClick={() => setSelectedStation(station)}
            >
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
                      <p className="text-xs text-slate-400 mt-1">{stationApparatus.length} apparatus{stationOpenAlerts > 0 ? ` · ${stationOpenAlerts} open alert${stationOpenAlerts > 1 ? 's' : ''}` : ''}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-400 transition" />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Daily Progress</span>
                    <span className="font-semibold text-blue-400">{checkedToday}/{stationApparatus.length}</span>
                  </div>
                  <Progress value={stationApparatus.length > 0 ? (checkedToday / stationApparatus.length) * 100 : 0} className="h-2" />
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {stations.length === 0 && (
        <GlassCard className="p-6 text-center text-slate-400">
          <p>No stations configured.</p>
        </GlassCard>
      )}
    </div>
  );
}