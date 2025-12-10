import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Truck, Wrench, Activity, AlertTriangle } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';

export default function EquipmentTracker({ stations }) {
  const { data: equipment = [] } = useQuery({
    queryKey: ['equipment-status'],
    queryFn: () => base44.entities.EquipmentStatus.list('-updated_date', 100),
    staleTime: 5 * 60 * 1000
  });

  const statusColors = {
    in_service: 'bg-green-500/10 border-green-500/30 text-green-400',
    out_of_service: 'bg-red-500/10 border-red-500/30 text-red-400',
    maintenance: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
    reserve: 'bg-blue-500/10 border-blue-500/30 text-blue-400'
  };

  const statusIcons = {
    apparatus: Truck,
    tool: Wrench,
    scba: Activity,
    medical_equipment: Activity,
    vehicle: Truck,
    other: Wrench
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-white">Equipment Status</h3>
      
      {equipment.length === 0 ? (
        <GlassCard className="p-8">
          <p className="text-slate-400 text-center text-sm">No equipment tracked</p>
        </GlassCard>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {equipment.map(item => {
            const Icon = statusIcons[item.equipment_type] || Wrench;
            const station = stations.find(s => s.id === item.station);
            const isOverdue = item.next_check_due && new Date(item.next_check_due) < new Date();
            
            return (
              <GlassCard key={item.id} className={`p-4 ${statusColors[item.status]} ${isOverdue ? 'border-red-500/50' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-700/50 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-5 h-5 text-slate-300" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-white font-semibold text-sm truncate">{item.equipment_name}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">{station?.name || 'Unknown Station'}</p>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusColors[item.status]}`}>
                        {item.status.replace('_', ' ').toUpperCase()}
                      </span>
                      {item.items_due > 0 && (
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-500/20 text-amber-400">
                          {item.items_due} due
                        </span>
                      )}
                      {item.issues_reported > 0 && (
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-500/20 text-red-400">
                          {item.issues_reported} issues
                        </span>
                      )}
                    </div>
                    {item.next_check_due && (
                      <p className={`text-xs mt-2 ${isOverdue ? 'text-red-400 font-medium' : 'text-slate-500'}`}>
                        {isOverdue ? 'OVERDUE: ' : 'Next check: '}
                        {format(new Date(item.next_check_due), 'MMM d')}
                      </p>
                    )}
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}