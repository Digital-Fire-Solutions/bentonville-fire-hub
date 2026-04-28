import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useApparatusData } from '../hooks/useApparatusData';
import { Button } from '../ui/button';
import GlassCard from '../ui/GlassCard';
import ApparatusCheckForm from './ApparatusCheckForm.jsx';
import { ChevronRight, Wrench, Building2 } from 'lucide-react';
import { Progress } from '../ui/progress';

export default function ApparatusCheckSelector({ currentUser, onNavigationChange }) {
  const { categories } = useApparatusData();
  const [selectedStation, setSelectedStation] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);

  React.useEffect(() => {
    if (onNavigationChange) {
      onNavigationChange({
        level: selectedCategory ? 'apparatus' : selectedStation ? 'station' : 'stations',
        onBack: selectedCategory 
          ? () => setSelectedCategory(null)
          : selectedStation 
          ? () => setSelectedStation(null)
          : null
      });
    }
  }, [selectedStation, selectedCategory, onNavigationChange]);

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'name')
  });

  // If viewing check form
  if (selectedCategory) {
    return (
      <div className="space-y-4">
        <ApparatusCheckForm
          categoryId={selectedCategory.id}
          categoryName={selectedCategory.name}
          onComplete={() => setSelectedCategory(null)}
        />
      </div>
    );
  }

  // If selecting apparatus at a station
  if (selectedStation) {
    const stationApparatus = categories
      .filter(c => c.station_id === selectedStation.id && c.is_active)
      .sort((a, b) => a.order - b.order);

    const getCheckProgress = (apparatus) => {
      if (!apparatus.last_check_date) return 0;
      const lastCheck = new Date(apparatus.last_check_date);
      const now = new Date();
      const daysSince = Math.floor((now - lastCheck) / (1000 * 60 * 60 * 24));
      return Math.max(0, 100 - (daysSince * (100 / 1)));
    };

    const getCheckStatus = (apparatus) => {
      if (!apparatus.last_check_date) return 'Not Checked';
      const lastCheck = new Date(apparatus.last_check_date);
      const today = new Date();
      const isToday = lastCheck.toDateString() === today.toDateString();
      if (isToday) return `✓ Checked Today (${apparatus.last_check_status})`;
      const daysSince = Math.floor((today - lastCheck) / (1000 * 60 * 60 * 24));
      return `Last: ${daysSince}d ago (${apparatus.last_check_status})`;
    };

    return (
      <div className="space-y-4">
        <GlassCard className="p-6 bg-gradient-to-br from-slate-800/50 to-slate-900/50 border-slate-700/50 relative overflow-hidden">
          <div className={`absolute inset-0 ${selectedStation.color || 'bg-blue-600'} opacity-10`} />
          <div className={`absolute top-0 left-0 right-0 h-1.5 ${selectedStation.color || 'bg-blue-600'}`} />
          <div className="flex items-center gap-3 relative z-10">
            <div className={`w-14 h-14 rounded-xl ${selectedStation.color || 'bg-blue-600'} flex items-center justify-center shadow-xl`}>
              <Building2 className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">{selectedStation.name}</h2>
              <p className="text-slate-400 text-sm">Select an apparatus to perform checks</p>
            </div>
          </div>
        </GlassCard>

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
        </div>

        {stationApparatus.length === 0 && (
          <GlassCard className="p-6 text-center text-slate-400">
            <p>No apparatus at this station.</p>
          </GlassCard>
        )}
      </div>
    );
  }

  // Station selection view
  return (
    <div className="space-y-4">
      <GlassCard className="p-6 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/20">
        <div className="flex items-center gap-3">
          <Wrench className="w-8 h-8 text-blue-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">Apparatus Checks</h2>
            <p className="text-slate-400 text-sm">Select your station to begin daily inspection</p>
          </div>
        </div>
      </GlassCard>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stations.map(station => {
          const stationApparatus = categories.filter(c => c.station_id === station.id && c.is_active);
          const checkedToday = stationApparatus.filter(a => {
            if (!a.last_check_date) return false;
            const lastCheck = new Date(a.last_check_date);
            const today = new Date();
            return lastCheck.toDateString() === today.toDateString();
          }).length;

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
                    <div className={`w-12 h-12 rounded-xl ${stationColor} flex items-center justify-center shadow-xl flex-shrink-0 border-2 border-white/10`}>
                      <span className="text-white font-bold text-lg">{station.number}</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white group-hover:text-blue-400 transition">{station.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">{stationApparatus.length} apparatus</p>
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