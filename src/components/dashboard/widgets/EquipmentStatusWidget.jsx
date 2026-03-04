import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Wrench, AlertTriangle, CheckCircle } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

export default function EquipmentStatusWidget() {
  const { data: equipment = [] } = useQuery({
    queryKey: ['equipment-status-widget'],
    queryFn: () => base44.entities.EquipmentStatus.list(),
    staleTime: 5 * 60 * 1000
  });

  const needsMaintenance = equipment.filter(e => e.status === 'maintenance_needed' || e.status === 'out_of_service').length;
  const operational = equipment.filter(e => e.status === 'operational').length;
  const inUse = equipment.filter(e => e.status === 'in_use').length;

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
            <Wrench className="w-4 h-4 text-indigo-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Equipment Status</h3>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between px-3 py-2 bg-emerald-500/10 rounded-lg border border-emerald-500/30">
          <span className="text-xs text-emerald-300">Operational</span>
          <span className="text-sm font-bold text-emerald-400">{operational}</span>
        </div>

        <div className="flex items-center justify-between px-3 py-2 bg-blue-500/10 rounded-lg border border-blue-500/30">
          <span className="text-xs text-blue-300">In Use</span>
          <span className="text-sm font-bold text-blue-400">{inUse}</span>
        </div>

        {needsMaintenance > 0 && (
          <div className="flex items-center justify-between px-3 py-2 bg-red-500/10 rounded-lg border border-red-500/30">
            <div className="flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-red-400" />
              <span className="text-xs text-red-300">Needs Service</span>
            </div>
            <span className="text-sm font-bold text-red-400">{needsMaintenance}</span>
          </div>
        )}
      </div>

      <div className="mt-3 text-[10px] text-slate-400">
        {equipment.length} total items
      </div>
    </GlassCard>
  );
}