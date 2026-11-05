import React, { useMemo, useState } from 'react';
import { Clock, ArrowLeftRight, CheckCircle2, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import GlassCard from '../../ui/GlassCard';
import ShiftSwapCard from '../ShiftSwapCard';
import SmartTimeOffCard from './SmartTimeOffCard';
import ShiftBiddingSystem from '../ShiftBiddingSystem';
import RequestsToolbar from '../requests/RequestsToolbar';
import { computeOpenShifts } from '../../../utils/openShifts';
import { getTimeOffCoverage } from '../../../utils/requestCoverage';
import { isSwapPending, isSwapDeclined } from '../../../utils/swapUtils';
import { filterActiveShifts } from '../../../utils/shiftUtils';

function SectionHeader({ icon: Icon, iconClass, title, count, hint }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className={`w-4 h-4 ${iconClass}`} />
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <span className="text-xs text-slate-500 font-normal">({count})</span>
      {hint && <span className="text-[11px] text-slate-500 ml-auto">{hint}</span>}
    </div>
  );
}

export default function RequestsTab({ allTimeOffRequests, allSwaps, shifts, stations, apparatus = [], users = [], currentUser, isAdmin, onApprove, onDeny, onCancel, onBulkApprove, manualShifts }) {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [typeFilter, setTypeFilter] = useState('all');
  const [stationFilter, setStationFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');
  const [isBulkApproving, setIsBulkApproving] = useState(false);

  const openShifts = useMemo(
    () => computeOpenShifts({ shifts, stations, apparatus, timeOffRequests: allTimeOffRequests, days: 14 }),
    [shifts, stations, apparatus, allTimeOffRequests]
  );

  const myEmail = currentUser?.email;

  // Station a person is assigned to — drives the station filter for both request types.
  const stationByEmail = useMemo(() => {
    const map = {};
    users.forEach(u => { if (u.email && u.assigned_station) map[u.email] = u.assigned_station; });
    filterActiveShifts(shifts || []).forEach(s => {
      if (s.employee_email && s.station && !map[s.employee_email]) map[s.employee_email] = s.station;
    });
    return map;
  }, [users, shifts]);

  const scopeTimeOff = useMemo(
    () => (isAdmin ? allTimeOffRequests : allTimeOffRequests.filter(r => r.employee_email === myEmail)),
    [allTimeOffRequests, isAdmin, myEmail]
  );
  const scopeSwaps = useMemo(
    () => (isAdmin ? allSwaps : allSwaps.filter(s => s.requesting_employee_email === myEmail || s.target_employee_email === myEmail)),
    [allSwaps, isAdmin, myEmail]
  );

  const matchesStation = (email) => stationFilter === 'all' || stationByEmail[email] === stationFilter;

  const filteredTimeOff = useMemo(() => {
    let list = scopeTimeOff.filter(r => matchesStation(r.employee_email));
    if (statusFilter !== 'all') list = list.filter(r => r.status === statusFilter);
    if (isAdmin && userFilter !== 'all') list = list.filter(r => r.employee_email === userFilter);
    // Anything still waiting on a decision is ordered by the soonest shift first.
    return [...list].sort((a, b) => (
      statusFilter === 'pending'
        ? (a.start_date || '').localeCompare(b.start_date || '')
        : (b.start_date || '').localeCompare(a.start_date || '')
    ));
  }, [scopeTimeOff, statusFilter, userFilter, stationFilter, stationByEmail, isAdmin]);

  const filteredSwaps = useMemo(() => {
    let list = scopeSwaps.filter(s => matchesStation(s.requesting_employee_email));
    if (statusFilter !== 'all') {
      if (statusFilter === 'pending') list = list.filter(s => isSwapPending(s.status));
      else if (statusFilter === 'approved') list = list.filter(s => s.status === 'approved');
      else if (statusFilter === 'denied') list = list.filter(s => isSwapDeclined(s.status));
      else if (statusFilter === 'cancelled') list = list.filter(s => s.status === 'cancelled');
    }
    if (isAdmin && userFilter !== 'all') {
      list = list.filter(s => s.requesting_employee_email === userFilter || s.target_employee_email === userFilter);
    }
    return [...list].sort((a, b) => {
      if (isSwapPending(a.status) || isSwapPending(b.status)) {
        return (a.my_shift_start_date || '').localeCompare(b.my_shift_start_date || '');
      }
      return new Date(b.created_date || 0) - new Date(a.created_date || 0);
    });
  }, [scopeSwaps, statusFilter, userFilter, stationFilter, stationByEmail, isAdmin]);

  const userOptions = useMemo(() => {
    const byEmail = new Map();
    users.forEach(u => {
      if (u.email) byEmail.set(u.email, { email: u.email, name: u.full_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email });
    });
    scopeTimeOff.forEach(r => { if (r.employee_email && !byEmail.has(r.employee_email)) byEmail.set(r.employee_email, { email: r.employee_email, name: r.employee_name || r.employee_email }); });
    scopeSwaps.forEach(s => {
      if (s.requesting_employee_email && !byEmail.has(s.requesting_employee_email)) byEmail.set(s.requesting_employee_email, { email: s.requesting_employee_email, name: s.requesting_employee_name || s.requesting_employee_email });
    });
    return [...byEmail.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [users, scopeTimeOff, scopeSwaps]);

  // Requests that cost the department nothing — safe to clear in one pass.
  const noImpactRequests = useMemo(() => {
    if (!isAdmin || statusFilter !== 'pending') return [];
    return filteredTimeOff.filter(r => r.status === 'pending' && !getTimeOffCoverage({ req: r, shifts, stations, apparatus }).impacts);
  }, [filteredTimeOff, isAdmin, statusFilter, shifts, stations, apparatus]);

  const handleBulkApprove = async () => {
    setIsBulkApproving(true);
    let approved = 0;
    for (const req of noImpactRequests) {
      try { await onBulkApprove({ req }); approved += 1; } catch { /* each failure is reported on its own card */ }
    }
    setIsBulkApproving(false);
    if (approved > 0) toast.success(`Approved ${approved} request${approved === 1 ? '' : 's'} with no staffing impact`);
  };

  const pendingTimeOff = scopeTimeOff.filter(r => r.status === 'pending').length;
  const pendingSwapsCount = scopeSwaps.filter(s => isSwapPending(s.status)).length;
  const showTimeOff = typeFilter === 'all' || typeFilter === 'time_off';
  const showSwaps = typeFilter === 'all' || typeFilter === 'swap';
  const nothingWaiting = statusFilter === 'pending' && filteredTimeOff.length === 0 && filteredSwaps.length === 0;

  return (
    <div className="space-y-4">
      <GlassCard className="p-3">
        <RequestsToolbar
          statusFilter={statusFilter} setStatusFilter={setStatusFilter}
          pendingCount={pendingTimeOff + pendingSwapsCount}
          typeFilter={typeFilter} setTypeFilter={setTypeFilter}
          typeCounts={{ timeOff: pendingTimeOff, swaps: pendingSwapsCount }}
          stationFilter={stationFilter} setStationFilter={setStationFilter} stations={stations}
          userFilter={userFilter} setUserFilter={setUserFilter} userOptions={userOptions}
          isAdmin={isAdmin}
        />
      </GlassCard>

      {nothingWaiting && (
        <GlassCard className="p-8 text-center">
          <CheckCircle2 className="w-8 h-8 text-green-500/70 mx-auto mb-2" />
          <p className="text-sm text-slate-300 font-medium">Nothing waiting on you</p>
          <p className="text-xs text-slate-500 mt-1">Every time off and trade request has been answered.</p>
        </GlassCard>
      )}

      {showTimeOff && (
        <GlassCard className="p-4">
          <SectionHeader
            icon={Clock} iconClass="text-orange-400" title="Time Off Requests"
            count={filteredTimeOff.length}
            hint={statusFilter === 'pending' ? 'Soonest shift first' : null}
          />
          {filteredTimeOff.length === 0 ? (
            <p className="text-slate-500 text-center py-6 text-sm">
              {statusFilter === 'pending' ? 'No time off waiting for a decision' : 'No requests found'}
            </p>
          ) : (
            <div className="space-y-2">
              {noImpactRequests.length > 1 && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBulkApproving}
                  onClick={handleBulkApprove}
                  className="w-full border-green-500/40 text-green-400 hover:bg-green-500/10 text-xs"
                >
                  <CheckCheck className="w-3.5 h-3.5 mr-1.5" />
                  {isBulkApproving ? 'Approving…' : `Approve ${noImpactRequests.length} with no staffing impact`}
                </Button>
              )}
              {filteredTimeOff.map(req => (
                <SmartTimeOffCard
                  key={req.id} req={req} isAdmin={isAdmin} myEmail={myEmail}
                  allTimeOffRequests={allTimeOffRequests} shifts={shifts} stations={stations}
                  apparatus={apparatus} users={users} currentUser={currentUser}
                  onApprove={onApprove} onDeny={onDeny} onCancel={onCancel}
                />
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {showSwaps && (
        <GlassCard className="p-4">
          <SectionHeader
            icon={ArrowLeftRight} iconClass="text-blue-400" title="Shift Trades"
            count={filteredSwaps.length}
            hint={statusFilter === 'pending' ? 'Soonest shift first' : null}
          />
          {filteredSwaps.length === 0 ? (
            <p className="text-slate-500 text-center py-6 text-sm">
              {statusFilter === 'pending' ? 'No trades waiting for a decision' : 'No trades found'}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredSwaps.map(swap => (
                <ShiftSwapCard key={swap.id} swap={swap} shifts={shifts} users={users} allSwaps={allSwaps} isAdmin={isAdmin} currentUser={currentUser} />
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {showSwaps && (
        <GlassCard className="p-4">
          <ShiftBiddingSystem openShifts={openShifts} stations={stations} currentUser={currentUser} isAdmin={isAdmin} />
        </GlassCard>
      )}
    </div>
  );
}