import React from 'react';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, GripHorizontal } from 'lucide-react';

export default function TimeOffWidget({
  timeOffRequests,
  shiftSwaps,
  dateStr,
  getDisplayName,
  collapsed,
  onToggleCollapse
}) {
  const getLeaveTypeColor = (leaveType) => {
    const colors = {
      vacation: 'bg-blue-500/20 border-blue-500/50 text-blue-300',
      sick: 'bg-red-500/20 border-red-500/50 text-red-300',
      fmla: 'bg-purple-500/20 border-purple-500/50 text-purple-300',
      personal: 'bg-green-500/20 border-green-500/50 text-green-300',
      training: 'bg-amber-500/20 border-amber-500/50 text-amber-300',
      military: 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300',
      other: 'bg-slate-500/20 border-slate-500/50 text-slate-300'
    };
    return colors[leaveType] || colors.other;
  };

  return (
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 h-full flex flex-col">
      <div className="p-2 border-b border-slate-700/50 flex items-center justify-between cursor-move flex-shrink-0">
        <div className="flex items-center gap-2">
          <GripHorizontal className="w-4 h-4 text-slate-500" />
          <h3 className="text-xs font-semibold whitespace-nowrap">Time Off / Unavailable</h3>
        </div>
        <Button size="sm" variant="ghost" onClick={onToggleCollapse} className="h-6 w-6 p-0 flex-shrink-0">
          {collapsed ? <ChevronDown className="w-3 h-3 rotate-90" /> : <ChevronUp className="w-3 h-3 -rotate-90" />}
        </Button>
      </div>

      {!collapsed && (
        <div className="p-2 space-y-1.5 overflow-y-auto flex-1">
          {timeOffRequests.length === 0 && shiftSwaps.length === 0 ? (
            <p className="text-slate-500 text-[10px]">No absences or swaps</p>
          ) : (
            <>
              {timeOffRequests.map(request => (
                <div key={request.id} className={`p-2 rounded border ${getLeaveTypeColor(request.leave_type)}`}>
                  <div className="text-white text-xs font-medium">{getDisplayName(request.employee_email, request.employee_name)}</div>
                  <div className="text-[10px] capitalize font-semibold mt-0.5">{request.leave_type.replace('_', ' ')}</div>
                  {request.hours_requested && (
                    <div className="text-[10px] mt-0.5 opacity-90">{request.hours_requested}h</div>
                  )}
                </div>
              ))}
              {shiftSwaps.map(swap => (
                <div key={swap.id} className="bg-slate-700/50 p-2 rounded border border-slate-600">
                  <div className="text-white text-xs font-medium">
                    {getDisplayName(
                      swap.my_shift_date === dateStr ? swap.requesting_employee_email : swap.target_employee_email,
                      swap.my_shift_date === dateStr ? swap.requesting_employee_name : swap.target_employee_name
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400">Swap Request</div>
                  <div className={`text-[10px] mt-0.5 capitalize ${
                    swap.status === 'approved' ? 'text-green-400' :
                    swap.status === 'declined' || swap.status === 'denied' ? 'text-red-400' :
                    'text-amber-400'
                  }`}>
                    {swap.status}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}