import React from 'react';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ShiftCalendarPicker({ value, onChange, userShift }) {
  const [currentMonth, setCurrentMonth] = React.useState(value ? new Date(value) : new Date());
  
  const getShiftForDate = (date) => {
    const baseDate = new Date(2025, 11, 10);
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    const daysDiff = Math.round((checkDate - baseDate) / (1000 * 60 * 60 * 24));
    const cycleDay = ((daysDiff % 6) + 6) % 6;
    
    if (cycleDay === 0 || cycleDay === 1) return 'C';
    if (cycleDay === 2 || cycleDay === 3) return 'A';
    return 'B';
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = new Date(monthStart);
  calendarStart.setDate(calendarStart.getDate() - monthStart.getDay());
  const calendarEnd = new Date(monthEnd);
  calendarEnd.setDate(calendarEnd.getDate() + (6 - monthEnd.getDay()));
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const shiftColors = {
    'A': 'bg-blue-500/20 border-blue-500/40 text-blue-300',
    'B': 'bg-red-500/20 border-red-500/40 text-red-300',
    'C': 'bg-green-500/20 border-green-500/40 text-green-300'
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Button 
          type="button"
          size="sm" 
          variant="ghost" 
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className="h-7 px-2"
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <span className="text-xs font-semibold text-white">
          {format(currentMonth, 'MMMM yyyy')}
        </span>
        <Button 
          type="button"
          size="sm" 
          variant="ghost" 
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="h-7 px-2"
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
          <div key={idx} className="text-center text-slate-500 text-[10px] font-medium p-1">
            {day}
          </div>
        ))}
        {calendarDays.map((day, idx) => {
          const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
          const expectedShift = getShiftForDate(day);
          const isUserShift = expectedShift === userShift;
          const dateStr = format(day, 'yyyy-MM-dd');
          const isSelected = value === dateStr;
          const isPast = day < new Date(new Date().setHours(0, 0, 0, 0));

          return (
            <button
              key={idx}
              type="button"
              onClick={() => !isPast && onChange(dateStr)}
              disabled={isPast}
              className={`
                relative min-h-9 p-1 border rounded text-[10px] transition-all
                ${isCurrentMonth ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-900/30 border-slate-800/50'}
                ${isSelected ? 'ring-2 ring-blue-500 bg-blue-500/20' : ''}
                ${isUserShift && !isPast ? 'border-2 border-yellow-500/60' : ''}
                ${isPast ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-700/50 cursor-pointer'}
              `}
            >
              <div className="flex flex-col items-center gap-0.5">
                <span className={`font-medium ${isCurrentMonth ? 'text-white' : 'text-slate-600'}`}>
                  {format(day, 'd')}
                </span>
                <span className={`text-[8px] px-1 py-0.5 rounded ${shiftColors[expectedShift]}`}>
                  {expectedShift}
                </span>
              </div>
            </button>
          );
        })}
      </div>
      
      {userShift && (
        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-2 px-1">
          <div className="w-3 h-3 border-2 border-yellow-500/60 rounded" />
          <span>Your {userShift}-Shift days</span>
        </div>
      )}
    </div>
  );
}