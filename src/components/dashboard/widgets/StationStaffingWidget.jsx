import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Users, AlertCircle } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

export default function StationStaffingWidget({ currentUser }) {
  const { data: shifts = [] } = useQuery({
    queryKey: ['station-staffing-widget'],
    queryFn: () => base44.entities.EmployeeShift.list()
  });

  const today = new Date().toISOString().split('T')[0];
  const todayShifts = shifts.filter(s => s.shift_date === today);
  
  const shiftLetters = ['A', 'B', 'C'];
  const staffingByShift = shiftLetters.map(letter => ({
    shift: letter,
    count: todayShifts.filter(s => s.shift === letter).length || 0
  }));

  const staffingStatus = todayShifts.length > 0 
    ? 'Staffed' 
    : 'No Data';

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
            <Users className="w-4 h-4 text-purple-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Today's Staffing</h3>
        </div>
      </div>

      <div className="space-y-2">
        {staffingByShift.map(item => (
          <div key={item.shift} className="flex items-center justify-between px-3 py-2 bg-slate-800/40 rounded-lg border border-slate-700/50">
            <span className="text-xs font-medium text-slate-300">Shift {item.shift}</span>
            <span className="text-sm font-bold text-purple-400">{item.count}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 text-[10px] text-slate-400">
        Total: {todayShifts.length} personnel scheduled
      </div>
    </GlassCard>
  );
}