import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Hospital as HospitalIcon, AlertTriangle } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

export default function HospitalStatusWidget() {
  const { data: hospitals = [] } = useQuery({
    queryKey: ['hospitals-status-widget'],
    queryFn: () => base44.entities.Hospital.filter({ is_active: true }, 'order', 10)
  });

  const statusConfig = {
    normal: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-300', badge: 'Normal' },
    delay: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-300', badge: 'Delay' },
    divert: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-300', badge: 'Divert' }
  };

  const diverts = hospitals.filter(h => h.status === 'divert');
  const delays = hospitals.filter(h => h.status === 'delay');

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
            <HospitalIcon className="w-4 h-4 text-blue-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Hospital Status</h3>
        </div>
      </div>

      {(diverts.length > 0 || delays.length > 0) ? (
        <div className="space-y-2">
          {diverts.map(h => (
            <div key={h.id} className={`${statusConfig.divert.bg} border ${statusConfig.divert.border} rounded-lg p-2 flex items-center justify-between`}>
              <span className="text-[10px] font-medium text-slate-300">{h.name}</span>
              <span className={`text-[9px] px-2 py-0.5 rounded-full bg-red-500/20 ${statusConfig.divert.text}`}>DIVERT</span>
            </div>
          ))}
          {delays.map(h => (
            <div key={h.id} className={`${statusConfig.delay.bg} border ${statusConfig.delay.border} rounded-lg p-2 flex items-center justify-between`}>
              <span className="text-[10px] font-medium text-slate-300">{h.name}</span>
              <span className={`text-[9px] px-2 py-0.5 rounded-full bg-amber-500/20 ${statusConfig.delay.text}`}>DELAY</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="text-[10px] text-emerald-300 font-medium">All hospitals operating normally</span>
        </div>
      )}

      <div className="mt-3 text-[10px] text-slate-400">
        {hospitals.length} {hospitals.length === 1 ? 'facility' : 'facilities'} monitored
      </div>
    </GlassCard>
  );
}