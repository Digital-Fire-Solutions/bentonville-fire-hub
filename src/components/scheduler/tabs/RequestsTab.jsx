import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { Check, X, Ban, ChevronDown, ChevronUp, Filter, Clock, CheckCircle, XCircle, ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GlassCard from '../../ui/GlassCard';
import ShiftSwapCard from '../ShiftSwapCard';
import ShiftBiddingSystem from '../ShiftBiddingSystem';
import { computeOpenShifts } from '../../../utils/openShifts';
import { isSwapPending, isSwapDeclined } from '../../../utils/swapUtils';
import { parseDateOnly } from '../../../utils/dateUtils';

const STATUS_STYLES = {
  pending:  { bg: 'bg-yellow-500/15 border-yellow-500/30', text: 'text-yellow-400', label: 'Pending',  icon: Clock },
  approved: { bg: 'bg-green-500/15 border-green-500/30',  text: 'text-green-400',  label: 'Approved', icon: CheckCircle },
  denied:   { bg: 'bg-red-500/15 border-red-500/30',      text: 'text-red-400',    label: 'Denied',   icon: XCircle },
  cancelled:{ bg: 'bg-slate-500/15 border-slate-500/30',  text: 'text-slate-400',  label: 'Cancelled', icon: XCircle },
};

function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES.pending;
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${s.bg} ${s.text}`}>
      <Icon className="w-2.5 h-2.5" />{s.label}
    </span>
  );
}

function TimeOffCard({ req, isAdmin, myEmail, onApprove, onDeny, onCancel }) {
  const formatDate = d => { const p = parseDateOnly(d); return p ? format(p, 'MMM d, yyyy') : ''; };
  // Employees can pull back their own pending request; admins can also cancel an
  // approved one, which puts the hours back in the employee's bank.
  const canCancel = req.status === 'pending'
    ? (isAdmin || req.employee_email === myEmail)
    : (req.status === 'approved' && isAdmin);
  return (
    <div className="p-3 bg-slate-700/30 border border-slate-600/50 rounded-lg">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-1">
        <div>
          {isAdmin && <p className="font-semibold text-white text-sm">{req.employee_name}</p>}
          <p className="text-xs text-slate-300">{formatDate(req.start_date)} — {formatDate(req.end_date)}</p>
          <p className="text-xs text-slate-500 capitalize mt-0.5">{req.leave_type?.replace('_', ' ')}</p>
        </div>
        <StatusBadge status={req.status} />
      </div>
      {req.reason && <p className="text-xs text-slate-400 mt-1 mb-2 italic">"{req.reason}"</p>}
      <div className="flex gap-2 mt-2">
        {isAdmin && req.status === 'pending' && (
          <>
            <Button size="sm" variant="outline" className="flex-1 border-green-500/50 text-green-400 hover:bg-green-500/10 text-xs" onClick={() => onApprove(req)}>
              <Check className="w-3 h-3 mr-1" />Approve
            </Button>
            <Button size="sm" variant="outline" className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs" onClick={() => onDeny(req)}>
              <X className="w-3 h-3 mr-1" />Deny
            </Button>
          </>
        )}
        {canCancel && (
          <Button size="sm" variant="outline" className="flex-1 border-slate-500/50 text-slate-300 hover:bg-slate-500/10 text-xs" onClick={() => onCancel(req)}>
            <Ban className="w-3 h-3 mr-1" />Cancel Request
          </Button>
        )}
      </div>
    </div>
  );
}

export default function RequestsTab({ allTimeOffRequests, allSwaps, manualShifts, stations, apparatus = [], users = [], currentUser, isAdmin, shifts, onApprove, onDeny, onCancel }) {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [userFilter, setUserFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);

  // An open shift is a real coverage gap: an apparatus staffing requirement not met.
  const openShifts = useMemo(
    () => computeOpenShifts({ shifts, stations, apparatus, timeOffRequests: allTimeOffRequests, days: 14 }),
    [shifts, stations, apparatus, allTimeOffRequests]
  );

  // For non-admins: only their own requests
  const myEmail = currentUser?.email;

  const filteredTimeOff = useMemo(() => {
    let list = isAdmin ? allTimeOffRequests : allTimeOffRequests.filter(r => r.employee_email === myEmail);
    if (statusFilter !== 'all') list = list.filter(r => r.status === statusFilter);
    if (isAdmin && userFilter !== 'all') list = list.filter(r => r.employee_email === userFilter);
    return list;
  }, [allTimeOffRequests, statusFilter, userFilter, isAdmin, myEmail]);

  const filteredSwaps = useMemo(() => {
    let list = isAdmin
      ? allSwaps
      : allSwaps.filter(s => s.requesting_employee_email === myEmail || s.target_employee_email === myEmail);
    if (statusFilter !== 'all') {
      if (statusFilter === 'pending') list = list.filter(s => isSwapPending(s.status));
      else if (statusFilter === 'approved') list = list.filter(s => s.status === 'approved');
      else if (statusFilter === 'denied') list = list.filter(s => isSwapDeclined(s.status));
      else if (statusFilter === 'cancelled') list = list.filter(s => s.status === 'cancelled');
    }
    if (isAdmin && userFilter !== 'all') {
      list = list.filter(s => s.requesting_employee_email === userFilter || s.target_employee_email === userFilter);
    }
    return list;
  }, [allSwaps, statusFilter, userFilter, isAdmin, myEmail]);

  // Build unique user list for filter dropdown (admin only)
  const userOptions = useMemo(() => {
    const emails = new Set();
    allTimeOffRequests.forEach(r => { if (r.employee_email) emails.add(r.employee_email); });
    allSwaps.forEach(s => {
      if (s.requesting_employee_email) emails.add(s.requesting_employee_email);
      if (s.target_employee_email) emails.add(s.target_employee_email);
    });
    const options = [];
    emails.forEach(email => {
      const match = allTimeOffRequests.find(r => r.employee_email === email) || allSwaps.find(s => s.requesting_employee_email === email);
      options.push({ email, name: match?.employee_name || match?.requesting_employee_name || email });
    });
    return options.sort((a, b) => a.name.localeCompare(b.name));
  }, [allTimeOffRequests, allSwaps]);

  const statusOptions = [
    { value: 'pending',  label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'denied',   label: 'Denied' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'all',      label: 'All' },
  ];

  const pendingCount = allTimeOffRequests.filter(r => r.status === 'pending').length +
    allSwaps.filter(s => isSwapPending(s.status)).length;

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <GlassCard className="p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Status quick-filters */}
            <div className="flex gap-1">
              {statusOptions.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setStatusFilter(opt.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    statusFilter === opt.value
                      ? 'bg-red-500/25 text-red-300 border border-red-500/40'
                      : 'bg-slate-700/40 text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {opt.label}
                  {opt.value === 'pending' && pendingCount > 0 && isAdmin && (
                    <span className="ml-1.5 px-1.5 py-0.5 bg-red-500 text-white rounded-full text-[9px] font-bold">{pendingCount}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Admin: user filter toggle */}
          {isAdmin && (
            <button
              onClick={() => setShowFilters(f => !f)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 bg-slate-700/40 border border-transparent hover:border-slate-600 transition-all"
            >
              <Filter className="w-3 h-3" />
              {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              Filter
            </button>
          )}
        </div>

        {/* Admin extended filters */}
        {isAdmin && showFilters && (
          <div className="mt-3 pt-3 border-t border-slate-700/50">
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400 whitespace-nowrap">Filter by employee:</label>
              <select
                value={userFilter}
                onChange={e => setUserFilter(e.target.value)}
                className="flex-1 bg-slate-800 border border-slate-600 text-white text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:border-red-500"
              >
                <option value="all">All employees</option>
                {userOptions.map(u => (
                  <option key={u.email} value={u.email}>{u.name}</option>
                ))}
              </select>
              {userFilter !== 'all' && (
                <button onClick={() => setUserFilter('all')} className="text-xs text-slate-400 hover:text-white underline whitespace-nowrap">Clear</button>
              )}
            </div>
          </div>
        )}
      </GlassCard>

      {/* Time Off Requests */}
      <GlassCard className="p-4">
        <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4 text-orange-400" />
          Time Off Requests
          <span className="text-xs text-slate-500 font-normal">({filteredTimeOff.length})</span>
        </h3>
        {filteredTimeOff.length === 0 ? (
          <p className="text-slate-500 text-center py-6 text-sm">No requests found</p>
        ) : (
          <div className="space-y-2">
            {filteredTimeOff.map(req => (
              <TimeOffCard key={req.id} req={req} isAdmin={isAdmin} myEmail={myEmail} onApprove={onApprove} onDeny={onDeny} onCancel={onCancel} />
            ))}
          </div>
        )}
      </GlassCard>

      {/* Shift Swaps */}
      {filteredSwaps.length > 0 && (
        <GlassCard className="p-4">
          <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-blue-400" />
            Shift Swaps
            <span className="text-xs text-slate-500 font-normal">({filteredSwaps.length})</span>
          </h3>
          <div className="space-y-3">
            {filteredSwaps.map(swap => (
              <ShiftSwapCard key={swap.id} swap={swap} shifts={shifts} users={users} allSwaps={allSwaps} isAdmin={isAdmin} currentUser={currentUser} />
            ))}
          </div>
        </GlassCard>
      )}

      {/* Open Shifts / Bidding */}
      <GlassCard className="p-4">
        <ShiftBiddingSystem openShifts={openShifts} stations={stations} currentUser={currentUser} isAdmin={isAdmin} />
      </GlassCard>
    </div>
  );
}