import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Calendar, FileText, ArrowRightLeft, Clock, Plus, CalendarDays, Timer, MapPin, ChevronRight, Inbox, Sparkles } from 'lucide-react';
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
    <div className="space-y-4">
      {/* Hero — Today's Staffing / Next Shift */}
      <div className="relative overflow-hidden rounded-2xl border border-red-900/40 bg-gradient-to-br from-zinc-950 via-zinc-950 to-red-950/40 p-5 shadow-xl shadow-red-950/20">
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-red-500/10 rounded-full blur-3xl" />
        <div className="relative">
          {isAdmin ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 mb-1">
                  <div className="w-1 h-7 bg-gradient-to-b from-red-500 to-orange-500 rounded-full shadow-sm shadow-red-500/50" />
                  <h3 className="text-lg font-black text-white tracking-wide uppercase truncate">{format(new Date(), 'EEEE, MMMM d')}</h3>
                </div>
                <p className="text-slate-500 text-xs pl-3.5">View full staffing, move personnel, add notes</p>
              </div>
              <Button onClick={onOpenStaffing} className="bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 font-bold tracking-wide shadow-lg shadow-red-900/40 shrink-0">
                <Calendar className="w-4 h-4 mr-2" />Today's Staffing
              </Button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-1 h-6 bg-gradient-to-b from-red-500 to-orange-500 rounded-full shadow-sm shadow-red-500/50" />
                <h3 className="text-lg font-black text-white tracking-wide uppercase">Next Shift</h3>
              </div>
              {nextShift ? (
                <div className={`relative rounded-xl border p-4 ${shiftColor}`}>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl font-black tracking-widest leading-none">{nextShift.shift_type}</span>
                      {nextShift.role && <span className="text-xs px-2 py-1 bg-white/15 rounded-full capitalize font-semibold backdrop-blur-sm">{nextShift.role}</span>}
                    </div>
                    {nextShift.station && (
                      <span className="text-xs px-2.5 py-1 bg-white/10 rounded-full flex items-center gap-1 backdrop-blur-sm shrink-0">
                        <MapPin className="w-3 h-3" />
                        {stations.find(s => s.id === nextShift.station)?.name || nextShift.station}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <CalendarDays className="w-4 h-4 opacity-80" />
                    <span>{format(parseDateOnly(nextShift.start_date), 'EEEE, MMM d, yyyy')}</span>
                    {nextShift.start_time && (
                      <>
                        <span className="opacity-40">·</span>
                        <Timer className="w-4 h-4 opacity-80" />
                        <span>{nextShift.start_time} – {nextShift.end_time}</span>
                      </>
                    )}
                  </div>
                  {nextShift.notes && <p className="text-xs mt-2.5 opacity-75 italic bg-black/20 rounded-lg px-3 py-2">{nextShift.notes}</p>}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/40 p-6 text-center">
                  <Inbox className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-slate-500 text-sm">No upcoming shifts scheduled</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Time Off + Shift Trades */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Time Off */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 hover:border-zinc-700 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wide">
              <span className="w-7 h-7 rounded-lg bg-orange-500/15 flex items-center justify-center"><FileText className="w-3.5 h-3.5 text-orange-400" /></span>
              Time Off
            </h3>
            <Button size="sm" onClick={onOpenTimeOff} className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 h-8 font-bold text-xs">
              <Plus className="w-3.5 h-3.5 mr-1" />Request
            </Button>
          </div>
          {nextApproved ? (
            <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3 mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold capitalize text-sm text-white">{nextApproved.leave_type}</span>
                <span className="text-xs px-2 py-0.5 bg-green-500/20 rounded-full text-green-300 font-medium">Approved</span>
              </div>
              <p className="text-sm text-white flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-green-400/70" />
                {formatDate(nextApproved.start_date)} – {formatDate(nextApproved.end_date)}
                {nextApproved.hours_requested ? <span className="text-slate-400">({nextApproved.hours_requested}h)</span> : null}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 p-4 text-center mb-3">
              <p className="text-slate-500 text-xs">No upcoming time off</p>
            </div>
          )}
          {recentRequests.length > 0 && (
            <Select onValueChange={id => { const r = recentRequests.find(x => x.id === id); if (r) alert(`${r.leave_type} - ${r.status}\n${formatDate(r.start_date)} - ${formatDate(r.end_date)} (${r.hours_requested || 0}h)\n\n${r.reason || ''}${r.admin_notes ? '\nAdmin: ' + r.admin_notes : ''}`); }}>
              <SelectTrigger className="w-full bg-zinc-900 border-zinc-700 text-sm h-9"><SelectValue placeholder="View all requests (12 months)" /></SelectTrigger>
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

        {/* Shift Trades */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 hover:border-zinc-700 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 uppercase tracking-wide">
              <span className="w-7 h-7 rounded-lg bg-red-500/15 flex items-center justify-center"><ArrowRightLeft className="w-3.5 h-3.5 text-red-400" /></span>
              Shift Trades
            </h3>
            <Button size="sm" onClick={onOpenSwap} className="bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-800 hover:to-orange-700 h-8 font-bold text-xs">
              <Plus className="w-3.5 h-3.5 mr-1" />Request
            </Button>
          </div>
          {activeSwap ? (
            <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-3 mb-3">
              <span className="text-xs px-2 py-0.5 bg-orange-500/20 rounded-full text-orange-300 font-medium inline-block mb-2">{SWAP_STATUS_LABELS[activeSwap.status] || activeSwap.status}</span>
              <p className="text-sm text-white leading-relaxed">
                <span className="text-slate-400 text-xs">Giving:</span> {formatDate(activeSwap.my_shift_start_date)} – {formatDate(activeSwap.my_shift_end_date)}<br />
                <span className="text-slate-400 text-xs">Working:</span> {formatDate(activeSwap.their_shift_start_date)} – {formatDate(activeSwap.their_shift_end_date)}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 p-4 text-center mb-3">
              <p className="text-slate-500 text-xs">No active trades</p>
            </div>
          )}
          {recentSwaps.length > 0 && (
            <Select onValueChange={id => { const s = recentSwaps.find(x => x.id === id); if (s) alert(`Status: ${SWAP_STATUS_LABELS[s.status] || s.status}\n\nGiving: ${formatDate(s.my_shift_start_date)} - ${formatDate(s.my_shift_end_date)}\nWorking: ${formatDate(s.their_shift_start_date)} - ${formatDate(s.their_shift_end_date)}\n\n${s.reason || ''}`); }}>
              <SelectTrigger className="w-full bg-zinc-900 border-zinc-700 text-sm h-9"><SelectValue placeholder="View all trades (12 months)" /></SelectTrigger>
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
        <div className="rounded-2xl border border-amber-900/40 bg-zinc-950/80 p-4">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2 uppercase tracking-wide">
            <span className="w-7 h-7 rounded-lg bg-amber-500/15 flex items-center justify-center"><Clock className="w-3.5 h-3.5 text-amber-400" /></span>
            Pending Requests
            <span className="ml-1 text-xs px-2 py-0.5 bg-amber-500/20 rounded-full text-amber-300 font-medium">{pendingTimeOff.length}</span>
          </h3>
          <div className="space-y-2">
            {pendingTimeOff.map(r => (
              <div key={r.id} className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs text-white capitalize font-semibold">{r.leave_type}</span>
                    <span className="text-xs px-2 py-0.5 bg-amber-500/20 rounded-full text-amber-300">Pending</span>
                  </div>
                  <p className="text-sm text-white flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-amber-400/60" />
                    {formatDate(r.start_date)} – {formatDate(r.end_date)}
                    {r.hours_requested ? <span className="text-slate-400">({r.hours_requested}h)</span> : null}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-400/40 shrink-0" />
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