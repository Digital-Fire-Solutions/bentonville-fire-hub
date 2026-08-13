import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Calendar, FileText, ArrowRightLeft, Clock, Plus } from 'lucide-react';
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

  return (
    <div className="space-y-4">
      {/* Today's Staffing / Next Shift */}
      <div className="rounded-xl border border-red-900/50 bg-gradient-to-r from-zinc-950 to-red-950/30 p-4 shadow-lg shadow-red-950/20">
        {isAdmin ? (
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-1 h-6 bg-gradient-to-b from-red-500 to-orange-500 rounded-full" />
                <h3 className="text-lg font-black text-white tracking-wide uppercase">{format(new Date(), 'EEEE, MMMM d')}</h3>
              </div>
              <p className="text-slate-500 text-xs pl-3">View full staffing, move personnel, add notes</p>
            </div>
            <Button onClick={onOpenStaffing} className="bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 font-bold tracking-wide shadow-lg shadow-red-900/40">
              <Calendar className="w-4 h-4 mr-2" />Today's Staffing
            </Button>
          </div>
        ) : (
          <>
            <h3 className="text-lg font-black text-white mb-3 flex items-center gap-2 uppercase tracking-wide">
              <div className="w-1 h-5 bg-gradient-to-b from-red-500 to-orange-500 rounded-full" />Next Shift
            </h3>
            {myShifts.length === 0 ? (
              <p className="text-slate-500 text-center py-8 text-sm">No upcoming shifts scheduled</p>
            ) : (
              <div className={`p-4 border rounded-lg ${SHIFT_COLORS[myShifts[0].shift_type]}`}>
                <div className="flex items-center gap-3 flex-wrap mb-2">
                  <span className="text-xl font-black tracking-widest">{myShifts[0].shift_type}</span>
                  {myShifts[0].station && <span className="text-sm opacity-90">{stations.find(s => s.id === myShifts[0].station)?.name || myShifts[0].station}</span>}
                  {myShifts[0].role && <span className="text-xs px-2 py-1 bg-white/10 rounded capitalize">{myShifts[0].role}</span>}
                </div>
                <p className="text-sm">📅 {format(parseDateOnly(myShifts[0].start_date), 'EEEE, MMM d, yyyy')}{myShifts[0].start_time && ` 🕐 ${myShifts[0].start_time} - ${myShifts[0].end_time}`}</p>
                {myShifts[0].notes && <p className="text-xs mt-1 opacity-80 italic">{myShifts[0].notes}</p>}
              </div>
            )}
          </>
        )}
      </div>

      {/* Time Off + Shift Trades */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2 uppercase tracking-wide"><FileText className="w-4 h-4 text-orange-400" />Time Off</h3>
            <Button size="sm" onClick={onOpenTimeOff} className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 h-8 font-bold"><Plus className="w-4 h-4 mr-1" />Request</Button>
          </div>
          {nextApproved ? (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold capitalize text-sm text-white">{nextApproved.leave_type}</span>
                <span className="text-xs px-2 py-1 bg-green-500/20 rounded text-green-300">Approved</span>
              </div>
              <p className="text-sm text-white">{formatDate(nextApproved.start_date)} - {formatDate(nextApproved.end_date)}{nextApproved.hours_requested ? ` (${nextApproved.hours_requested}h)` : ''}</p>
            </div>
          ) : (
            <p className="text-slate-500 text-center py-4 text-sm mb-3">No upcoming time off</p>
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

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2 uppercase tracking-wide"><ArrowRightLeft className="w-4 h-4 text-red-400" />Shift Trades</h3>
            <Button size="sm" onClick={onOpenSwap} className="bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-800 hover:to-orange-700 h-8 font-bold"><Plus className="w-4 h-4 mr-1" />Request</Button>
          </div>
          {activeSwap ? (
            <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-3 mb-3">
              <span className="text-xs px-2 py-1 bg-orange-500/20 rounded text-orange-300 block mb-2">{SWAP_STATUS_LABELS[activeSwap.status] || activeSwap.status}</span>
              <p className="text-sm text-white">
                Giving: {formatDate(activeSwap.my_shift_start_date)} - {formatDate(activeSwap.my_shift_end_date)}<br />
                Working: {formatDate(activeSwap.their_shift_start_date)} - {formatDate(activeSwap.their_shift_end_date)}
              </p>
            </div>
          ) : (
            <p className="text-slate-500 text-center py-4 text-sm mb-3">No active trades</p>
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

      {pendingTimeOff.length > 0 && (
        <div className="rounded-xl border border-amber-900/40 bg-zinc-950/80 p-4">
          <h3 className="text-base font-bold text-white mb-3 flex items-center gap-2 uppercase tracking-wide"><Clock className="w-4 h-4 text-amber-400" />Pending Requests</h3>
          <div className="space-y-2">
            {pendingTimeOff.map(r => (
              <div key={r.id} className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white capitalize">{r.leave_type}</span>
                  <span className="text-xs px-2 py-1 bg-amber-500/20 rounded text-amber-300">Pending</span>
                </div>
                <p className="text-sm text-white">{formatDate(r.start_date)} - {formatDate(r.end_date)}{r.hours_requested ? ` (${r.hours_requested}h)` : ''}</p>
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