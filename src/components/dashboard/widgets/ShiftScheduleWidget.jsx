import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Clock, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '@/components/ui/GlassCard';

export default function ShiftScheduleWidget({ currentUser }) {
  const { data: shifts = [] } = useQuery({
    queryKey: ['my-shifts-widget', currentUser?.email],
    queryFn: () => base44.entities.EmployeeShift.filter({ email: currentUser?.email }),
    enabled: !!currentUser?.email
  });

  const today = new Date();
  const upcomingShifts = shifts
    .filter(s => new Date(s.shift_date) >= today)
    .sort((a, b) => new Date(a.shift_date) - new Date(b.shift_date))
    .slice(0, 2);

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">My Schedule</h3>
        </div>
      </div>

      {upcomingShifts.length > 0 ? (
        <div className="space-y-2">
          {upcomingShifts.map(shift => (
            <div key={shift.id} className="bg-slate-800/40 rounded-lg p-3 border border-slate-700/50">
              <div className="flex items-start justify-between mb-2">
                <span className="text-xs font-bold text-cyan-300">Shift {shift.shift}</span>
                <span className="text-[9px] text-slate-400">{format(new Date(shift.shift_date), 'MMM d')}</span>
              </div>
              {shift.station_name && (
                <div className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-500" />
                  <span className="text-[9px] text-slate-400">{shift.station_name}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-400 text-xs">No upcoming shifts scheduled</p>
      )}
    </GlassCard>
  );
}