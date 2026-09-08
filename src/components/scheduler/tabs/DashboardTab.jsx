import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Calendar, FileText, ArrowRightLeft, Clock, Plus, MapPin, CalendarDays, Timer, ChevronRight, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { parseDateOnly, todayStr } from '../../../utils/dateUtils';
import { SWAP_STATUS_LABELS, isSwapPending, isSwapDeclined } from '../../../utils/swapUtils';
import { ROLE_ORDER } from '../../../constants/scheduler';
import LeaveBalanceCard from '../LeaveBalanceCard';
import QuickOTWidget from '../widgets/QuickOTWidget';

function formatDate(d) { const p = parseDateOnly(d); return p ? format(p, 'MMM d, yyyy') : ''; }

export default function DashboardTab({ isAdmin, myShifts, stations, myTimeOffRequests, mySwaps, leaveBalance, currentUser, shifts = [], users = [], onOpenStaffing, onOpenTimeOff, onOpenSwap }) {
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
  const shiftStation = nextShift ? stations.find(s => s.id === nextShift.station) : null;
  const stationColor = shiftStation?.color || 'bg-blue-600';
  const stationBorder = stationColor.replace('bg-', 'border-');

  // Crew working the same station + shift date as the user's next shift (today)
  const crewToday = useMemo(() => {
    if (!nextShift) return [];
    const today = nextShift.start_date;
    return shifts
      .filter(s => s.station === nextShift.station && s.start_date === today && s.employee_email !== currentUser?.email && (!s.status || s.status === 'scheduled' || s.status === 'confirmed'))
      .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))
      .map(s => ({ name: s.employee_name || (users.find(u => u.email === s.employee_email)?.full_name) || s.employee_email, role: s.role, apparatus_id: s.apparatus_id }));
  }, [nextShift, shifts, users, currentUser]);

  return (
    <div className="space-y-3">
      {/* Next Shift — station-colored bento tile */}
      <div className={`relative overflow-hidden rounded-xl border border-zinc-800 border-l-4 ${stationBorder} bg-zinc-900/70 p-4`}>
        <div className={`absolute inset-0 ${stationColor} opacity-[0.06] pointer-events-none`} />
        <div className="relative">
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
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Next Shift</h3>
                {shiftStation && (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />{shiftStation.name}
                  </span>
                )}
              </div>
              {nextShift ? (
                <div>
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className={`w-11 h-11 rounded-lg ${stationColor} flex items-center justify-center text-xl font-black text-white shadow-md`}>
                      {nextShift.shift_type}
                    </div>
                    <div className="min-w-0">
                      {nextShift.role && <span className="text-xs px-2 py-0.5 bg-white/10 rounded-full capitalize font-medium text-white inline-block">{nextShift.role}</span>}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-white mt-1">
                        <span className="flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 text-slate-400" />{format(parseDateOnly(nextShift.start_date), 'EEE, MMM d')}</span>
                        {nextShift.start_time && (
                          <span className="flex items-center gap-1.5"><Timer className="w-3.5 h-3.5 text-slate-400" />{nextShift.start_time}–{nextShift.end_time}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {nextShift.notes && <p className="text-xs text-slate-400 italic bg-black/20 rounded-lg px-3 py-2 break-words">{nextShift.notes}</p>}

                  {/* My Crew Today */}
                  {crewToday.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/10">
                      <h4 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Users className="w-3 h-3" />My Crew Today
                        <span className="ml-0.5 text-[10px] px-1.5 py-0.5 bg-white/10 rounded text-slate-300">{crewToday.length}</span>
                      </h4>
                      <div className="space-y-1.5">
                        {crewToday.map((c, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded ${stationColor} text-white font-semibold capitalize shrink-0`}>{c.role || 'crew'}</span>
                            <span className="text-xs text-white truncate">{c.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-slate-500 text-sm text-center py-4">No upcoming shifts</p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Time Off + Shift Trades — 2-col bento tiles */}
      <div className="grid grid-cols-2 gap-3">
        <button onClick={onOpenTimeOff} className="text-left rounded-xl border border-zinc-800 border-l-4 border-l-green-600 bg-zinc-900/70 p-3.5 hover:bg-zinc-800/70 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="w-7 h-7 rounded-lg bg-green-500/15 flex items-center justify-center"><FileText className="w-3.5 h-3.5 text-green-400" /></span>
            <Plus className="w-4 h-4 text-slate-600" />
          </div>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Time Off</h3>
          {nextApproved ? (
            <div>
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-sm font-semibold capitalize text-white">{nextApproved.leave_type}</span>
                <span className="text-[10px] px-1.5 py-0.5 bg-green-500/20 rounded text-green-300">Approved</span>
              </div>
              <p className="text-xs text-slate-400">{formatDate(nextApproved.start_date)} – {formatDate(nextApproved.end_date)}</p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No upcoming</p>
          )}
        </button>

        <button onClick={onOpenSwap} className="text-left rounded-xl border border-zinc-800 border-l-4 border-l-orange-600 bg-zinc-900/70 p-3.5 hover:bg-zinc-800/70 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="w-7 h-7 rounded-lg bg-orange-500/15 flex items-center justify-center"><ArrowRightLeft className="w-3.5 h-3.5 text-orange-400" /></span>
            <Plus className="w-4 h-4 text-slate-600" />
          </div>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">Shift Trades</h3>
          {activeSwap ? (
            <div>
              <span className="text-[10px] px-1.5 py-0.5 bg-orange-500/20 rounded text-orange-300 inline-block mb-0.5">{SWAP_STATUS_LABELS[activeSwap.status] || activeSwap.status}</span>
              <p className="text-xs text-slate-400">{formatDate(activeSwap.my_shift_start_date)} ↔ {formatDate(activeSwap.their_shift_start_date)}</p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No active</p>
          )}
        </button>
      </div>

      {/* History dropdowns */}
      {(recentRequests.length > 0 || recentSwaps.length > 0) && (
        <div className="grid grid-cols-2 gap-3">
          {recentRequests.length > 0 && (
            <Select onValueChange={id => { const r = recentRequests.find(x => x.id === id); if (r) alert(`${r.leave_type} - ${r.status}\n${formatDate(r.start_date)} - ${formatDate(r.end_date)} (${r.hours_requested || 0}h)\n\n${r.reason || ''}${r.admin_notes ? '\nAdmin: ' + r.admin_notes : ''}`); }}>
              <SelectTrigger className="w-full bg-zinc-900/70 border-zinc-800 text-xs h-8"><SelectValue placeholder="All requests (12mo)" /></SelectTrigger>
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
          {recentSwaps.length > 0 && (
            <Select onValueChange={id => { const s = recentSwaps.find(x => x.id === id); if (s) alert(`Status: ${SWAP_STATUS_LABELS[s.status] || s.status}\n\nGiving: ${formatDate(s.my_shift_start_date)} - ${formatDate(s.my_shift_end_date)}\nWorking: ${formatDate(s.their_shift_start_date)} - ${formatDate(s.their_shift_end_date)}\n\n${s.reason || ''}`); }}>
              <SelectTrigger className="w-full bg-zinc-900/70 border-zinc-800 text-xs h-8"><SelectValue placeholder="All trades (12mo)" /></SelectTrigger>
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
      )}

      {/* Pending Requests — amber bento tile */}
      {pendingTimeOff.length > 0 && (
        <div className="rounded-xl border border-zinc-800 border-l-4 border-l-amber-500 bg-zinc-900/70 p-3.5">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide flex items-center gap-1.5 mb-2.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />Pending Requests
            <span className="ml-0.5 text-xs px-1.5 py-0.5 bg-amber-500/20 rounded text-amber-300">{pendingTimeOff.length}</span>
          </h3>
          <div className="space-y-1.5">
            {pendingTimeOff.map(r => (
              <div key={r.id} className="bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-xs text-white capitalize font-medium">{r.leave_type}</span>
                    <span className="text-[10px] px-1.5 py-0.5 bg-amber-500/20 rounded text-amber-300">Pending</span>
                  </div>
                  <p className="text-xs text-slate-400">{formatDate(r.start_date)} – {formatDate(r.end_date)}{r.hours_requested ? ` · ${r.hours_requested}h` : ''}</p>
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