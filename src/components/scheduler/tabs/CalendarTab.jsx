import React, { useMemo, useState } from 'react';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay } from 'date-fns';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GlassCard from '../../ui/GlassCard';
import MonthYearPicker from '../MonthYearPicker';
import { SHIFT_COLORS, getShiftForDate } from '../../../utils/shiftUtils';
import { DARK, isDarkDay } from '../../../utils/rotation';
import { toDateStr } from '../../../utils/dateUtils';
import { computeOpenShiftsForDates } from '../../../utils/openShifts';

export default function CalendarTab({ shifts, stations, apparatus = [], timeOffRequests = [], onDayClick, month, onMonthChange }) {
  const currentMonth = month || new Date();
  const setCurrentMonth = onMonthChange || (() => {});
  const [pickerOpen, setPickerOpen] = useState(false);

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calStart = new Date(monthStart);
    calStart.setDate(calStart.getDate() - monthStart.getDay());
    const calEnd = new Date(monthEnd);
    calEnd.setDate(calEnd.getDate() + (6 - monthEnd.getDay()));
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [currentMonth]);

  // A day is only "open" when a station misses a role required by the apparatus
  // housed there — comparing raw head counts flagged nearly every day.
  const openDates = useMemo(() => {
    const dates = days.filter(d => d.getMonth() === currentMonth.getMonth()).map(toDateStr);
    const gaps = computeOpenShiftsForDates({ shifts, stations, apparatus, timeOffRequests, dates });
    return new Set(gaps.map(g => g.date));
  }, [days, currentMonth, shifts, stations, apparatus, timeOffRequests]);

  return (
    <div className="space-y-4">
      <div className="flex justify-center">
        <div className="flex gap-2 items-center">
          <Button
            size="sm"
            variant="ghost"
            aria-label="Previous month"
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="h-8 w-9 rounded-lg border border-slate-700/60 bg-slate-800/50 text-slate-300 hover:bg-slate-700/60 hover:text-white"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <button
            onClick={() => setPickerOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/60 bg-slate-800/50 px-3 py-1.5 text-sm sm:text-base font-bold text-white hover:bg-slate-700/60 transition-colors"
            title="Pick a month and year"
          >
            {format(currentMonth, 'MMMM yyyy')}
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Next month"
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="h-8 w-9 rounded-lg border border-slate-700/60 bg-slate-800/50 text-slate-300 hover:bg-slate-700/60 hover:text-white"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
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
            const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
            const expectedShift = getShiftForDate(day);
            const hasOpen = isCurrentMonth && openDates.has(toDateStr(day));
            return (
              <div key={i} onClick={() => onDayClick(day)} className={`relative min-h-16 sm:min-h-20 p-1 sm:p-2 border border-slate-700/50 rounded cursor-pointer hover:bg-slate-700/30 transition-colors ${isCurrentMonth ? 'bg-slate-800/30' : 'bg-slate-900/20'} ${isSameDay(day, new Date()) ? 'ring-2 ring-orange-500/60' : ''}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs sm:text-sm font-medium ${isCurrentMonth ? 'text-white' : 'text-slate-600'}`}>{format(day, 'd')}</span>
                  <span className={`text-[8px] sm:text-[10px] px-1.5 py-0.5 rounded ${SHIFT_COLORS[expectedShift] || SHIFT_COLORS[DARK]}`}>
                    {isDarkDay(expectedShift) ? 'OFF' : expectedShift}
                  </span>
                </div>
                {hasOpen && <div className="absolute bottom-1 right-1 w-2 h-2 bg-amber-500 rounded-full animate-pulse" title="Coverage gap — station below minimum staffing" />}
              </div>
            );
          })}
        </div>
      </GlassCard>

      <MonthYearPicker open={pickerOpen} onOpenChange={setPickerOpen} value={currentMonth} onChange={setCurrentMonth} />
    </div>
  );
}