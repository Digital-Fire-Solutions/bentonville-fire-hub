import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Truck, AlertTriangle, CheckCircle } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

export default function ApparatusStatusWidget() {
  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-status-widget'],
    queryFn: () => base44.entities.EquipmentStatus.filter({ category: 'apparatus' }),
    staleTime: 5 * 60 * 1000
  });

  const ready = apparatus.filter(a => a.status === 'operational').length;
  const issues = apparatus.filter(a => a.status === 'maintenance_needed' || a.status === 'out_of_service').length;

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center">
            <Truck className="w-4 h-4 text-red-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Apparatus Status</h3>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between px-3 py-2 bg-emerald-500/10 rounded-lg border border-emerald-500/30">
          <div className="flex items-center gap-1">
            <CheckCircle className="w-3 h-3 text-emerald-400" />
            <span className="text-xs text-emerald-300">Ready</span>
          </div>
          <span className="text-sm font-bold text-emerald-400">{ready}</span>
        </div>

        {issues > 0 && (
          <div className="flex items-center justify-between px-3 py-2 bg-red-500/10 rounded-lg border border-red-500/30">
            <div className="flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-red-400" />
              <span className="text-xs text-red-300">Issues</span>
            </div>
            <span className="text-sm font-bold text-red-400">{issues}</span>
          </div>
        )}
      </div>

      <div className="mt-3 text-[10px] text-slate-400">
        {apparatus.length} apparatus total
      </div>
    </GlassCard>
  );
}