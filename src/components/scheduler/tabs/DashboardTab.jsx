import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Calendar, FileText, ArrowRightLeft, Clock, Plus, MapPin, CalendarDays, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SHIFT_COLORS } from '../../../utils/shiftUtils';
import { parseDateOnly } from '../../../utils/dateUtils';
import { SWAP_STATUS_LABELS, isSwapPending, isSwapDeclined } from '../../../utils/swapUtils';
import LeaveBalanceCard from '../LeaveBalanceCard';
import QuickOTWidget from '../widgets/QuickOTWidget';

function formatDate(d) { const p = parseDateOnly(d); return p ? format(p, 'MMM d, yyyy') : ''; }

export default function DashboardTab({ isAdmin, myShifts, stations, myTimeOffRequests, mySwaps, leaveBalance, currentUser, onOpenStaffing, onOpenTimeOff, onOpenSwap }) {
  const pendingTimeOff = useMemo(() => myTimeOffRequests.filter(r => r.status === 'pending'), [myTimeOffRequests]);
  const nextApproved = useMemo(() => myTimeOffRequests.find(r => r.status === 'approved' && parseDateOnly(r.end_date) >= new Date(new Date().setHours(0, 0, 0, 0))), [myTimeOffRequests]);
  const activeSwap = useMemo(() => mySwaps.find(s => isSwapPending(s.status)), [mySwaps]);
  const recentRequests = useMemo(() => {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 12);
    return myTimeOffRequests.filter(r => new Date(r.created_date) >= cutoff).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }, [myTimeOffRequests]);
  const recentSwaps = useMemo(() => {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 12);
    return mySwaps.filter(s => new Date(s.created_date) >= cutoff).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }, [mySwaps]);

  const nextShift = myShifts[0];
  const shiftColor = nextShift ? SHIFT_COLORS[nextShift.shift_type] : '';

  return (
    <div className="space-y-3">
      {/* Next Shift / Today's Staffing */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
        {isAdmin ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white">{format(new Date(), 'EEEE, MMM d')}</h3>
              <p className="text-slate-500 text-xs">View full staffing, move personnel</p>
            </div>
            <Button onClick={onOpenStaffing} size="sm" className="bg-red-600 hover:bg-red-700 font-semibold shrink-0">
              <Calendar className="w-3.5 h-3.5 mr-1.5" />Staffing
            </Button>
          </div>
        ) : (
          <>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2.5">Next Shift</h3>
            {nextShift ? (
              <div className={`rounded-lg border p-3 ${shiftColor}`}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg font-black tracking-widest leading-none">{nextShift.shift_type}</span>
                  {nextShift.role && <span className="text-xs px-2 py-0.5 bg-white/15 rounded-full capitalize font-medium">{nextShift.role}</span>}
                </div>
                {nextShift.station && (
                  <div className="mb-2">
                    <span className="text-xs px-2 py-0.5 bg-white/10 rounded-full inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />{stations.find(s => s.id === nextShift.station)?.name || nextShift.station}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 opacity-70" />{format(parseDateOnly(nextShift.start_date), 'EEE, MMM d')}</span>
                  {nextShift.start_time && (
                    <span className="flex items-center gap-1.5"><Timer className="w-3.5 h-3.5 opacity-70" />{nextShift.start_time}–{nextShift.end_time}</span>
                  )}
                </div>
                {nextShift.notes && <p className="text-xs mt-2 opacity-70 italic break-words">{nextShift.notes}</p>}
              </div>
            ) : (
              <p className="text-slate-500 text-sm text-center py-5">No upcoming shifts</p>
            )}
          </>
        )}
      </div>

      {/* Time Off + Shift Trades */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />Time Off</h3>
            <Button size="sm" variant="outline" onClick={onOpenTimeOff} className="h-7 text-xs px-2.5 border-zinc-700 bg-zinc-800 hover:bg-zinc-700">
              <Plus className="w-3 h-3 mr-1" />Request
            </Button>
          </div>
          {nextApproved ? (
            <div className="bg-green-500/10 border border-green-500/25 rounded-lg p-2.5 mb-2.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold capitalize text-white">{nextApproved.leave_type}</span>
                <span className="text-xs px-1.5 py-0.5 bg-green-500/20 rounded text-green-300">Approved</span>
              </div>
              <p className="text-xs text-slate-300">{formatDate(nextApproved.start_date)} – {formatDate(nextApproved.end_date)}{nextApproved.hours_requested ? ` · ${nextApproved.hours_requested}h` : ''}</p>
            </div>
          ) : (
            <p className="text-slate-500 text-xs text-center py-3 mb-2.5">No upcoming time off</p>
          )}
          {recentRequests.length > 0 && (
            <Select onValueChange={id => { const r = recentRequests.find(x => x.id === id); if (r) alert(`${r.leave_type} - ${r.status}\n${formatDate(r.start_date)} - ${formatDate(r.end_date)} (${r.hours_requested || 0}h)\n\n${r.reason || ''}${r.admin_notes ? '\nAdmin: ' + r.admin_notes : ''}`); }}>
              <SelectTrigger className="w-full bg-zinc-800/50 border-zinc-700/50 text-xs h-8"><SelectValue placeholder="View all requests (12 months)" /></SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-700 max-h-64">
                {recentRequests.map(r => (
                  <SelectItem key={r.id} value={r.id} className="text-white">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${r.status === 'approved' ? 'bg-green-400' : r.status === 'denied' ? 'bg-red-400' : 'bg-amber-400'}`} />
                      <span className="text-xs">{formatDate(r.start_date)} ({r.hours_requested || 0}h)</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-1.5"><ArrowRightLeft className="w-3.5 h-3.5" />Shift Trades</h3>
            <Button size="sm" variant="outline" onClick={onOpenSwap} className="h-7 text-xs px-2.5 border-zinc-700 bg-zinc-800 hover:bg-zinc-700">
              <Plus className="w-3 h-3 mr-1" />Request
            </Button>
          </div>
          {activeSwap ? (
            <div className="bg-orange-500/10 border border-orange-500/25 rounded-lg p-2.5 mb-2.5">
              <span className="text-xs px-1.5 py-0.5 bg-orange-500/20 rounded text-orange-300 inline-block mb-1.5">{SWAP_STATUS_LABELS[activeSwap.status] || activeSwap.status}</span>
              <p className="text-xs text-slate-300 leading-relaxed">
                <span className="text-slate-500">Giving:</span> {formatDate(activeSwap.my_shift_start_date)} – {formatDate(activeSwap.my_shift_end_date)}<br />
                <span className="text-slate-500">Working:</span> {formatDate(activeSwap.their_shift_start_date)} – {formatDate(activeSwap.their_shift_end_date)}
              </p>
            </div>
          ) : (
            <p className="text-slate-500 text-xs text-center py-3 mb-2.5">No active trades</p>
          )}
          {recentSwaps.length > 0 && (
            <Select onValueChange={id => { const s = recentSwaps.find(x => x.id === id); if (s) alert(`Status: ${SWAP_STATUS_LABELS[s.status] || s.status}\n\nGiving: ${formatDate(s.my_shift_start_date)} - ${formatDate(s.my_shift_end_date)}\nWorking: ${formatDate(s.their_shift_start_date)} - ${formatDate(s.their_shift_end_date)}\n\n${s.reason || ''}`); }}>
              <SelectTrigger className="w-full bg-zinc-800/50 border-zinc-700/50 text-xs h-8"><SelectValue placeholder="View all trades (12 months)" /></SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-700 max-h-64">
                {recentSwaps.map(s => (
                  <SelectItem key={s.id} value={s.id} className="text-white">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${s.status === 'approved' ? 'bg-green-400' : isSwapDeclined(s.status) ? 'bg-red-400' : 'bg-orange-400'}`} />
                      <span className="text-xs">{formatDate(s.my_shift_start_date)} ↔ {formatDate(s.their_shift_start_date)}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* Pending Requests */}
      {pendingTimeOff.length > 0 && (
        <div className="rounded-xl border border-amber-900/40 bg-zinc-900/60 p-3.5">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <Clock className="w-3.5 h-3.5 text-amber-400" />Pending Requests
            <span className="ml-0.5 text-xs px-1.5 py-0.5 bg-amber-500/20 rounded text-amber-300">{pendingTimeOff.length}</span>
          </h3>
          <div className="space-y-1.5">
            {pendingTimeOff.map(r => (
              <div key={r.id} className="bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-xs text-white capitalize font-medium">{r.leave_type}</span>
                    <span className="text-xs px-1.5 py-0.5 bg-amber-500/20 rounded text-amber-300">Pending</span>
                  </div>
                  <p className="text-xs text-slate-300">{formatDate(r.start_date)} – {formatDate(r.end_date)}{r.hours_requested ? ` · ${r.hours_requested}h` : ''}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <LeaveBalanceCard balance={leaveBalance} />
      <QuickOTWidget isAdmin={isAdmin} currentUser={currentUser} />
    </div>
  );
}