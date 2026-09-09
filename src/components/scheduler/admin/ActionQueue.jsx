import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { Check, X, Clock, ArrowLeftRight, Phone, AlertTriangle, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GlassCard from '../../ui/GlassCard';
import { isSwapPending } from '../../../utils/swapUtils';
import { parseDateOnly, todayStr } from '../../../utils/dateUtils';
import { computeOpenShiftsForDates } from '../../../utils/openShifts';
import { getStationName, ROLE_ABBR } from '../../../constants/scheduler';

export default function ActionQueue({ timeOffRequests, shiftSwaps, shifts, stations, apparatus, currentUser, onApprove, onDeny, onNavigateToTab, onCreateCallback }) {
  const { data: callbacks = [] } = useQuery({
    queryKey: ['callback-requests'],
    queryFn: () => base44.entities.CallbackRequest.list('-created_date', 50),
    staleTime: 2 * 60 * 1000,
  });

  const pendingTimeOff = useMemo(() => timeOffRequests.filter(r => r.status === 'pending').sort((a, b) => new Date(b.created_date) - new Date(a.created_date)), [timeOffRequests]);
  const pendingSwaps = useMemo(() => shiftSwaps.filter(s => isSwapPending(s.status)), [shiftSwaps]);
  const openCallbacks = useMemo(() => callbacks.filter(c => c.status === 'open'), [callbacks]);
  const todayGaps = useMemo(() => computeOpenShiftsForDates({ shifts, stations, apparatus, timeOffRequests, dates: [todayStr()] }), [shifts, stations, apparatus, timeOffRequests]);

  const formatDate = d => { const p = parseDateOnly(d); return p ? format(p, 'MMM d') : ''; };
  const hasActions = pendingTimeOff.length > 0 || pendingSwaps.length > 0 || openCallbacks.length > 0 || todayGaps.length > 0;

  if (!hasActions) {
    return (
      <GlassCard className="p-6">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-2">
          <Check className="w-4 h-4 text-green-400" />Action Queue
        </h3>
        <p className="text-xs text-slate-500 text-center py-4">All clear — no pending actions ✓</p>
      </GlassCard>
    );
  }

  return (
    <GlassCard className="p-4">
      <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
        <AlertTriangle className="w-4 h-4 text-amber-400" />Action Queue
      </h3>
      <div className="space-y-3">
        {todayGaps.length > 0 && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-red-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />Today: {todayGaps.length} gap{todayGaps.length > 1 ? 's' : ''}
              </span>
              <button onClick={() => onNavigateToTab('callbacks')} className="text-[10px] text-red-400 hover:text-red-300">Manage →</button>
            </div>
            <div className="space-y-1">
              {todayGaps.slice(0, 3).map(g => (
                <div key={g.id} className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{getStationName(stations, g.station)} • {ROLE_ABBR[g.role] || g.role}</span>
                  <button onClick={() => onCreateCallback?.(g)} className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 whitespace-nowrap">+ Callback</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {pendingTimeOff.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />Pending Time Off
                <span className="px-1.5 py-0.5 bg-amber-500/20 rounded text-[10px]">{pendingTimeOff.length}</span>
              </span>
              <button onClick={() => onNavigateToTab('requests')} className="text-[10px] text-slate-400 hover:text-white">All →</button>
            </div>
            <div className="space-y-2">
              {pendingTimeOff.slice(0, 3).map(req => (
                <div key={req.id} className="p-2 rounded-lg bg-slate-700/30 border border-slate-600/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-white font-medium">{req.employee_name}</span>
                    <span className="text-[10px] text-slate-400 capitalize">{req.leave_type}</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mb-2">{formatDate(req.start_date)}{req.end_date !== req.start_date ? ` – ${formatDate(req.end_date)}` : ''}{req.hours_requested ? ` · ${req.hours_requested}h` : ''}</p>
                  <div className="flex gap-1.5">
                    <Button size="sm" className="flex-1 h-7 text-[11px] bg-green-600 hover:bg-green-700" onClick={() => onApprove(req)}>
                      <Check className="w-3 h-3" />Approve
                    </Button>
                    <Button size="sm" variant="outline" className="flex-1 h-7 text-[11px] border-red-500/50 text-red-400 hover:bg-red-500/10" onClick={() => onDeny(req)}>
                      <X className="w-3 h-3" />Deny
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {pendingSwaps.length > 0 && (
          <button onClick={() => onNavigateToTab('requests')} className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-700/30 border border-slate-600/50 hover:bg-slate-700/50 transition-colors">
            <span className="text-xs font-semibold text-blue-400 flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />Pending Swaps
              <span className="px-1.5 py-0.5 bg-blue-500/20 rounded text-[10px]">{pendingSwaps.length}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </button>
        )}

        {openCallbacks.length > 0 && (
          <button onClick={() => onNavigateToTab('callbacks')} className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-700/30 border border-slate-600/50 hover:bg-slate-700/50 transition-colors">
            <span className="text-xs font-semibold text-orange-400 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" />Open Callbacks
              <span className="px-1.5 py-0.5 bg-orange-500/20 rounded text-[10px]">{openCallbacks.length}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </button>
        )}
      </div>
    </GlassCard>
  );
}