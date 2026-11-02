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
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 flex flex-col">
      <div className="p-2 border-b border-slate-700/50 flex items-center justify-between flex-shrink-0">
        <h3 className="text-xs font-semibold">Time Off / Unavailable</h3>
      </div>

      <div className="p-2 space-y-1.5 overflow-y-auto flex-1 max-h-48">
          {timeOffRequests.length === 0 && shiftSwaps.length === 0 ? (
            <p className="text-slate-500 text-[10px]">No absences or swaps</p>
          ) : (
            <>
              {timeOffRequests
                .filter(request => {
                  const name = request.employee_name?.toLowerCase() || '';
                  const email = request.employee_email?.toLowerCase() || '';
                  return !name.includes('test') && !email.includes('test');
                })
                .map(request => {
                  const startDate = new Date(request.start_date + 'T12:00:00');
                  const endDate = new Date(request.end_date + 'T12:00:00');
                  return (
                    <div key={request.id} className={`p-2 rounded border ${getLeaveTypeColor(request.leave_type)}`}>
                      <div className="text-white text-xs font-medium">{getDisplayName(request.employee_email, request.employee_name)}</div>
                      <div className="text-[10px] capitalize font-semibold mt-0.5">{request.leave_type.replace('_', ' ')}</div>
                      <div className="text-[10px] mt-0.5 text-white">
                        {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - {endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                      {request.hours_requested && (
                        <div className="text-[10px] mt-0.5 font-semibold text-white">{request.hours_requested} hrs</div>
                      )}
                    </div>
                  );
                })
              }
              {shiftSwaps.map(swap => {
                const isMyShift = swap.my_shift_start_date === dateStr;
                const swapDay = isMyShift ? swap.my_shift_start_date : swap.their_shift_start_date;
                const swapDate = swapDay ? new Date(swapDay + 'T12:00:00') : null;
                return (
                  <div key={swap.id} className="bg-slate-700/50 p-2 rounded border border-slate-600">
                    <div className="text-white text-xs font-medium">
                      {getDisplayName(
                        isMyShift ? swap.requesting_employee_email : swap.target_employee_email,
                        isMyShift ? swap.requesting_employee_name : swap.target_employee_name
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">Swap Request</div>
                    <div className="text-[10px] mt-0.5 text-white">
                      {swapDate ? swapDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                    </div>
                    <div className={`text-[10px] mt-0.5 capitalize ${
                      swap.status === 'approved' ? 'text-green-400' :
                      swap.status === 'declined' || swap.status === 'denied' ? 'text-red-400' :
                      'text-amber-400'
                    }`}>
                      {swap.status}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
    </div>
  );
}