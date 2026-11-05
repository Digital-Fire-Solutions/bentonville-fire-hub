import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { Ban, AlertTriangle, Users, Clock, MapPin, Timer, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { parseDateOnly } from '../../../utils/dateUtils';
import { getTimeOffCoverage, getDaysWaiting, getNoticeHours } from '../../../utils/requestCoverage';
import { adjustLeaveBalance, LEAVE_TYPE_FIELDS } from '../../../utils/leaveBalance';
import { filterActiveShifts, getShiftForDate } from '../../../utils/shiftUtils';
import { getUserDisplayName } from '../../utils/userUtils';
import SwapResponseDialog from '../modals/SwapResponseDialog';

const STATUS_STYLES = {
  pending: { bg: 'bg-yellow-500/15 border-yellow-500/30', text: 'text-yellow-400', label: 'Pending' },
  approved: { bg: 'bg-green-500/15 border-green-500/30', text: 'text-green-400', label: 'Approved' },
  denied: { bg: 'bg-red-500/15 border-red-500/30', text: 'text-red-400', label: 'Denied' },
  cancelled: { bg: 'bg-slate-500/15 border-slate-500/30', text: 'text-slate-400', label: 'Cancelled' },
};

export default function SmartTimeOffCard({ req, isAdmin, myEmail, allTimeOffRequests, shifts, stations, apparatus, users, currentUser, onApprove, onDeny, onCancel }) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null); // 'approve' | 'deny'
  const formatDate = d => { const p = parseDateOnly(d); return p ? format(p, 'MMM d, yyyy') : ''; };
  const canCancel = req.status === 'pending' ? (isAdmin || req.employee_email === myEmail) : (req.status === 'approved' && isAdmin);

  const { data: balance } = useQuery({
    queryKey: ['leave-balance', req.employee_email],
    queryFn: async () => {
      const balances = await base44.entities.LeaveBalance.filter({ employee_email: req.employee_email, year: new Date().getFullYear() });
      return balances[0] || null;
    },
    enabled: isAdmin && req.status === 'pending',
    staleTime: 5 * 60 * 1000,
  });

  const othersOff = useMemo(() => {
    if (!isAdmin) return [];
    return allTimeOffRequests
      .filter(r => r.status === 'approved' && r.employee_email !== req.employee_email &&
        r.start_date <= req.end_date && req.start_date <= (r.end_date || r.start_date))
      .map(r => r.employee_name);
  }, [allTimeOffRequests, req, isAdmin]);

  const coverage = useMemo(
    () => (isAdmin && req.status === 'pending' ? getTimeOffCoverage({ req, shifts, stations, apparatus }) : null),
    [req, isAdmin, shifts, stations, apparatus]
  );
  const impactsStaffing = !!coverage?.impacts;

  const empShift = useMemo(() => filterActiveShifts(shifts).find(s =>
    s.employee_email === req.employee_email && s.start_date <= req.end_date && (s.end_date || s.start_date) >= req.start_date
  ), [shifts, req]);

  const approveAndFillMutation = useMutation({
    mutationFn: async (note) => {
      await base44.entities.TimeOffRequest.update(req.id, {
        status: 'approved', admin_notes: note || 'Approved + callback created', reviewed_by: getUserDisplayName(currentUser), reviewed_date: new Date().toISOString(),
      });
      await adjustLeaveBalance({ employee_email: req.employee_email, leave_type: req.leave_type, hours: req.hours_requested, direction: -1, on_date: req.start_date });
      if (empShift?.station) {
        await base44.entities.CallbackRequest.create({
          shift_date: req.start_date, shift_type: getShiftForDate(parseDateOnly(req.start_date)),
          station: empShift.station, role: empShift.role || 'firefighter',
          reason: 'vacation', priority: 'urgent', hours: 24, created_by: getUserDisplayName(currentUser),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['time-off-requests'] });
      queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
      queryClient.invalidateQueries({ queryKey: ['callback-requests'] });
      setDialog(null);
      toast.success(empShift?.station ? 'Approved + callback created to fill gap' : 'Approved — no shift found to create callback');
    },
    onError: () => toast.error('Could not complete the action'),
  });

  const status = STATUS_STYLES[req.status] || STATUS_STYLES.pending;
  const balanceField = LEAVE_TYPE_FIELDS[req.leave_type];
  const balanceHours = balance && balanceField ? balance[balanceField] : null;
  const daysWaiting = req.status === 'pending' ? getDaysWaiting(req.created_date) : null;
  const noticeHours = req.status === 'pending' ? getNoticeHours(req.start_date) : null;

  return (
    <div className={`p-3 rounded-lg border ${req.status === 'pending' && impactsStaffing ? 'bg-red-500/5 border-red-500/40' : 'bg-slate-700/30 border-slate-600/50'}`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-1">
        <div>
          {isAdmin && <p className="font-semibold text-white text-sm">{req.employee_name}</p>}
          <p className="text-xs text-slate-300">{formatDate(req.start_date)} — {formatDate(req.end_date)}</p>
          <p className="text-xs text-slate-500 capitalize mt-0.5">
            {req.leave_type?.replace('_', ' ')}
            {req.hours_requested ? ` · ${req.hours_requested}h` : ''}
          </p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${status.bg} ${status.text}`}>
            <Clock className="w-2.5 h-2.5" />{status.label}
          </span>
          {daysWaiting !== null && (
            <span className={`text-[10px] ${daysWaiting >= 2 ? 'text-amber-400' : 'text-slate-500'}`}>
              waiting {daysWaiting}d
            </span>
          )}
        </div>
      </div>

      {req.reason && <p className="text-xs text-slate-400 mt-1 mb-2 italic">"{req.reason}"</p>}

      {isAdmin && req.status === 'pending' && (
        <div className="space-y-1.5 mb-2">
          {coverage?.stationLabel && (
            <div className="flex items-start gap-1.5 text-xs text-slate-300 bg-slate-800/50 rounded px-2 py-1">
              <MapPin className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
              <span>
                {coverage.stationLabel} · {coverage.shiftType} shift
                {coverage.shortRoles.length > 0 && (
                  <> — leaves the <span className="text-red-400 font-medium">{coverage.shortRoles.join(', ')}</span> seat uncovered</>
                )}
              </span>
            </div>
          )}
          {impactsStaffing ? (
            <div className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 rounded px-2 py-1">
              <AlertTriangle className="w-3 h-3" />Drops below minimum staffing — coverage needed
            </div>
          ) : coverage?.stationLabel ? (
            <div className="flex items-center gap-1.5 text-xs text-green-400 bg-green-500/10 rounded px-2 py-1">
              <Check className="w-3 h-3" />Coverage holds without them
            </div>
          ) : null}
          {coverage?.crewNames?.length > 0 && (
            <div className="text-xs text-slate-400 px-2">
              On duty: {coverage.crewNames.slice(0, 4).join(', ')}{coverage.crewNames.length > 4 ? ` +${coverage.crewNames.length - 4}` : ''}
            </div>
          )}
          {othersOff.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 rounded px-2 py-1">
              <Users className="w-3 h-3" />Also off: {othersOff.slice(0, 3).join(', ')}{othersOff.length > 3 ? ` +${othersOff.length - 3}` : ''}
            </div>
          )}
          {balanceHours !== null && (
            <div className="text-xs text-slate-400 px-2">
              Balance: <span className={balanceHours < (req.hours_requested || 0) ? 'text-red-400 font-medium' : 'text-green-400'}>{balanceHours}h</span> {req.leave_type}
            </div>
          )}
          {noticeHours !== null && noticeHours < 48 && (
            <div className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 rounded px-2 py-1">
              <Timer className="w-3 h-3" />
              {noticeHours < 0 ? 'Request already started' : `Only ${noticeHours}h notice`}
            </div>
          )}
        </div>
      )}

      {req.status !== 'pending' && (req.reviewed_by || req.admin_notes) && (
        <p className="text-[11px] text-slate-500 mb-2">
          {req.reviewed_by ? `${req.reviewed_by}` : ''}
          {req.reviewed_date ? ` · ${format(new Date(req.reviewed_date), 'MMM d, h:mm a')}` : ''}
          {req.admin_notes ? ` — ${req.admin_notes}` : ''}
        </p>
      )}

      <div className="flex gap-2 mt-2">
        {isAdmin && req.status === 'pending' && (
          <>
            <Button size="sm" variant="outline" className="flex-1 border-green-500/50 text-green-400 hover:bg-green-500/10 text-xs" onClick={() => setDialog('approve')}>
              <Check className="w-3 h-3 mr-1" />Approve
            </Button>
            {impactsStaffing && empShift?.station && (
              <Button size="sm" className="flex-1 bg-gradient-to-r from-red-500 to-orange-600 text-xs" disabled={approveAndFillMutation.isPending} onClick={() => approveAndFillMutation.mutate('')}>
                {approveAndFillMutation.isPending ? '...' : 'Approve + Fill'}
              </Button>
            )}
            <Button size="sm" variant="outline" className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs" onClick={() => setDialog('deny')}>
              Deny
            </Button>
          </>
        )}
        {canCancel && (
          <Button size="sm" variant="outline" className="flex-1 border-slate-500/50 text-slate-300 hover:bg-slate-500/10 text-xs" onClick={() => onCancel(req)}>
            <Ban className="w-3 h-3 mr-1" />Cancel
          </Button>
        )}
      </div>

      <SwapResponseDialog
        isOpen={dialog === 'approve'}
        onClose={() => setDialog(null)}
        title={`Approve ${req.employee_name}'s time off?`}
        description={`${formatDate(req.start_date)} — ${formatDate(req.end_date)}. Hours come out of their ${req.leave_type?.replace('_', ' ')} bank and they'll be notified.`}
        noteLabel="Note to employee (optional)"
        placeholder="Anything they should know"
        confirmLabel="Approve Request"
        onConfirm={(note) => { onApprove({ req, note }); setDialog(null); }}
      />

      <SwapResponseDialog
        isOpen={dialog === 'deny'}
        onClose={() => setDialog(null)}
        title={`Deny ${req.employee_name}'s time off?`}
        description="A reason is required — it is saved to the record and sent to the employee."
        noteLabel="Reason for denial"
        placeholder="Staffing below minimum, already at leave cap, etc."
        requireNote
        confirmLabel="Deny Request"
        confirmClass="bg-red-600 hover:bg-red-700"
        onConfirm={(note) => { onDeny({ req, note }); setDialog(null); }}
      />
    </div>
  );
}