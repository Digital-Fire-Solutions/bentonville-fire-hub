import React, { useState, useMemo } from 'react';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWithinInterval, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GlassCard from '../../ui/GlassCard';
import { SHIFT_COLORS, getShiftForDate } from '../../../utils/shiftUtils';

export default function CalendarTab({ shifts, stations, onDayClick }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calStart = new Date(monthStart);
    calStart.setDate(calStart.getDate() - monthStart.getDay());
    const calEnd = new Date(monthEnd);
    calEnd.setDate(calEnd.getDate() + (6 - monthEnd.getDay()));
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentMonth]);

  const totalMinStaffing = useMemo(() => stations.reduce((sum, s) => sum + (s.min_staffing ? Object.values(s.min_staffing).reduce((a, v) => a + (v || 0), 0) : 0), 0), [stations]);

  // Build a Map keyed by 'yyyy-MM-dd' for O(1) day lookup instead of O(n) filter per cell
  const shiftsByDate = useMemo(() => {
    const map = {};
    shifts.forEach(s => {
      const interval = { start: parseISO(s.start_date), end: parseISO(s.end_date) };
      days.forEach(day => {
        if (isWithinInterval(day, interval)) {
          const key = format(day, 'yyyy-MM-dd');
          if (!map[key]) map[key] = [];
          map[key].push(s);
        }
      });
    });
    return map;
  }, [shifts, days]);

  return (
    <div className="space-y-4">
      <div className="flex justify-center">
        <div className="flex gap-2 items-center">
          <Button size="sm" variant="outline" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}><ChevronLeft className="w-4 h-4" /></Button>
          <span className="text-sm sm:text-base font-bold text-white px-4">{format(currentMonth, 'MMMM yyyy')}</span>
          <Button size="sm" variant="outline" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}><ChevronRight className="w-4 h-4" /></Button>
        </div>
      </div>
      <GlassCard className="p-2 sm:p-4">
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
          {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
            <div key={d} className="text-center text-slate-400 text-[10px] sm:text-sm font-medium p-1">
              <span className="hidden sm:inline">{d}</span>
              <span className="sm:hidden">{d[0]}</span>
            </div>
          ))}
          {days.map((day, i) => {
            const dayShifts = shiftsByDate[format(day, 'yyyy-MM-dd')] || [];
            const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
            const expectedShift = getShiftForDate(day);
            const hasOpen = dayShifts.length < totalMinStaffing && isCurrentMonth;
            return (
              <div key={i} onClick={() => onDayClick(day)} className={`relative min-h-16 sm:min-h-20 p-1 sm:p-2 border border-slate-700/50 rounded cursor-pointer hover:bg-slate-700/30 transition-colors ${isCurrentMonth ? 'bg-slate-800/30' : 'bg-slate-900/20'} ${isSameDay(day, new Date()) ? 'ring-2 ring-orange-500/60' : ''}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs sm:text-sm font-medium ${isCurrentMonth ? 'text-white' : 'text-slate-600'}`}>{format(day, 'd')}</span>
                  <span className={`text-[8px] sm:text-[10px] px-1.5 py-0.5 rounded ${SHIFT_COLORS[expectedShift]}`}>{expectedShift}</span>
                </div>
                {hasOpen && <div className="absolute bottom-1 right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" title="Open Shift Available" />}
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}