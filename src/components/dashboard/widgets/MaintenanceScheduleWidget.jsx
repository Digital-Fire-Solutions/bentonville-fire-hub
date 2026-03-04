import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Calendar, AlertCircle } from 'lucide-react';
import { format, isPast, differenceInDays } from 'date-fns';
import GlassCard from '@/components/ui/GlassCard';

export default function MaintenanceScheduleWidget() {
  const { data: schedules = [] } = useQuery({
    queryKey: ['maintenance-schedule-widget'],
    queryFn: () => base44.entities.MaintenanceCalendar.list(),
    staleTime: 5 * 60 * 1000
  });

  const now = new Date();
  const upcoming = schedules
    .filter(s => !isPast(new Date(s.scheduled_date)))
    .sort((a, b) => new Date(a.scheduled_date) - new Date(b.scheduled_date))
    .slice(0, 3);

  const overdue = schedules.filter(s => isPast(new Date(s.scheduled_date)) && s.status !== 'completed').length;

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center">
            <Calendar className="w-4 h-4 text-orange-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Maintenance Due</h3>
        </div>
      </div>

      {overdue > 0 && (
        <div className="mb-2 bg-red-500/10 border border-red-500/30 rounded-lg p-2 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 text-red-400 flex-shrink-0" />
          <span className="text-[10px] text-red-300">{overdue} overdue</span>
        </div>
      )}

      {upcoming.length > 0 ? (
        <div className="space-y-2">
          {upcoming.map(item => (
            <div key={item.id} className="bg-slate-800/40 rounded-lg p-2 border border-slate-700/50">
              <p className="text-[10px] font-medium text-slate-300 truncate">{item.equipment_name}</p>
              <p className="text-[9px] text-orange-400 mt-0.5">
                {format(new Date(item.scheduled_date), 'MMM d')} ({differenceInDays(new Date(item.scheduled_date), now)}d)
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-400 text-xs">No maintenance scheduled</p>
      )}
    </GlassCard>
  );
}