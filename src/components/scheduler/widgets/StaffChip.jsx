import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GripVertical, ArrowRight, GripHorizontal } from 'lucide-react';
import { getRoleLabel, ROLE_COLORS } from '../../../constants/scheduler';

export default function StaffChip({ shift, users, departmentRanks, isAdmin, getDisplayName, dateStr, onCreateShift, onDeleteShift, onManualMove, onDragStart, onDragEnd }) {
  return (
    <div
      draggable={isAdmin}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`flex items-center gap-1 p-1.5 rounded border transition-colors bg-slate-700/50 border-slate-600/50 ${isAdmin ? 'cursor-move hover:bg-slate-700/70 active:opacity-50' : ''}`}
    >
      <GripVertical className="w-3 h-3 text-slate-500 flex-shrink-0 pointer-events-none" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-xs font-medium truncate text-white">
            {getDisplayName(shift.employee_email, shift.employee_name)}
          </span>
          {(() => {
            const user = users.find(u => u.email === shift.employee_email);
            const rank = departmentRanks.find(r => r.id === user?.department_rank_id);
            const emsLevel = user?.ems_level;
            const rankColor = rank?.color
              ? `${rank.color} text-white`
              : (ROLE_COLORS[shift.role] || 'bg-slate-600/50 text-slate-300');
            return (
              <span className="flex items-center gap-1 flex-wrap">
                <span className={`text-[9px] px-1.5 py-0.5 rounded border font-medium ${rankColor}`}>
                  {rank ? (rank.abbreviation || rank.name) : getRoleLabel(shift.role)}
                </span>
                {emsLevel && (
                  <span className={`text-[9px] px-1.5 py-0.5 rounded border font-medium ${
                    emsLevel?.toLowerCase().includes('paramedic')
                      ? 'bg-yellow-500/20 border-yellow-400/50 text-yellow-300'
                      : 'bg-white/10 border-white/30 text-white'
                  }`}>
                    {emsLevel}
                  </span>
                )}
              </span>
            );
          })()}
        </div>
        {shift.start_time && shift.end_time && (
          <div className="text-[10px] text-slate-500">{shift.start_time}-{shift.end_time}</div>
        )}
      </div>
      {isAdmin && (
        <>
          <Select
            value=""
            onValueChange={(value) => {
              if (value === 'delete') {
                onDeleteShift(shift.id);
              } else {
                onCreateShift({
                  employee_email: shift.employee_email,
                  employee_name: shift.employee_name,
                  shift_type: value,
                  station: shift.station,
                  apparatus_id: shift.apparatus_id || '',
                  role: shift.role,
                  start_date: dateStr,
                  end_date: dateStr,
                  start_time: shift.start_time || '07:00',
                  end_time: shift.end_time || '19:00',
                  status: 'scheduled'
                });
                onDeleteShift(shift.id);
              }
            }}
          >
            <SelectTrigger
              className="h-6 w-6 p-0 border-0 hover:bg-slate-600/50 flex-shrink-0"
              draggable={false}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <GripHorizontal className="w-3 h-3 text-slate-400 pointer-events-none" />
            </SelectTrigger>
            <SelectContent className="bg-slate-700 border-slate-600">
              <SelectItem value="move" disabled className="text-xs font-semibold">Change To:</SelectItem>
              <SelectItem value="Vacation" className="text-xs">Vacation</SelectItem>
              <SelectItem value="Training" className="text-xs">Training</SelectItem>
              <SelectItem value="Kelly Day" className="text-xs">Kelly Day</SelectItem>
              <SelectItem value="Other" className="text-xs">Sick Leave</SelectItem>
              <SelectItem value="delete" className="text-xs text-red-400">Remove</SelectItem>
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 w-6 p-0 hover:bg-blue-500/20 flex-shrink-0"
            draggable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onManualMove(shift); }}
          >
            <ArrowRight className="w-3 h-3 text-blue-400 pointer-events-none" />
          </Button>
        </>
      )}
    </div>
  );
}