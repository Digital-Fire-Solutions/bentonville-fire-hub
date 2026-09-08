import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Check, X } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { parseDateOnly } from '../../utils/dateUtils';
import {
  SWAP_STATUS_LABELS,
  SWAP_STATUS_STYLES,
  applySwapSchedule,
  declineSiblingSwaps,
  getSwapRoleRequirements,
} from '../../utils/swapUtils';
import { canFillRole, getRoleLabel } from '../../constants/scheduler';
import { getUserDisplayName } from '../utils/userUtils';
import SwapResponseDialog from './modals/SwapResponseDialog';

function ShiftLine({ label, startDate, endDate, startTime, endTime }) {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start) return null;
  const sameDay = !end || startDate === endDate;
  return (
    <div className="bg-slate-800/50 p-2 rounded">
      <p className="text-slate-400 text-xs mb-1">{label}</p>
      <p className="text-white text-sm font-medium">
        {format(start, 'EEE, MMM d, yyyy')}
        {!sameDay && ` → ${format(end, 'EEE, MMM d, yyyy')}`}
        {startTime && endTime && (
          <span className="text-slate-400 text-xs ml-2">{startTime} - {endTime}</span>
        )}
      </p>
    </div>
  );
}

export default function ShiftSwapCard({ swap, shifts = [], users = [], allSwaps = [], isAdmin, currentUser }) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null); // 'accept' | 'decline' | 'approve' | 'deny' | 'cancel'

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['shift-swaps'] });
    queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
  };

  const closeDialog = () => setDialog(null);

  // Target employee accepts or declines → moves to admin review, or closes out.
  const employeeResponseMutation = useMutation({
    mutationFn: async ({ accepted, note }) => {
      if (accepted) {
        const reqs = getSwapRoleRequirements(swap, shifts, users);
        const targetUser = users.find(u => u.email === swap.target_employee_email);
        if (!canFillRole(targetUser?.assigned_role, reqs.targetNeedsRole)) {
          throw new Error(`You are not qualified for the ${getRoleLabel(reqs.targetNeedsRole)} role on this shift`);
        }
      }
      return base44.entities.ShiftSwap.update(swap.id, {
        status: accepted ? 'pending_admin' : 'declined_employee',
        employee_approved: accepted,
        target_response: note || (accepted ? 'Accepted' : 'Declined'),
        target_response_date: new Date().toISOString(),
      });
    },
    onSuccess: (_, vars) => {
      refresh();
      closeDialog();
      toast.success(vars.accepted ? 'Trade accepted — sent for admin approval' : 'Trade declined');
    },
    onError: () => toast.error('Could not record your response. Please try again.'),
  });

  // Admin approves → fatigue is checked for both parties, then the swap is written
  // into the actual schedule atomically.
  const adminReviewMutation = useMutation({
    mutationFn: async ({ approved, note }) => {
      if (approved) {
        // Fatigue-check both parties against the shift they'd be picking up.
        const [targetCheck, requesterCheck] = await Promise.all([
          base44.functions.invoke('checkFatigueLimits', {
            employeeEmail: swap.target_employee_email,
            proposedStartDate: swap.my_shift_start_date,
            proposedEndDate: swap.my_shift_end_date,
            proposedStartTime: swap.my_shift_start_time,
            proposedEndTime: swap.my_shift_end_time,
          }),
          base44.functions.invoke('checkFatigueLimits', {
            employeeEmail: swap.requesting_employee_email,
            proposedStartDate: swap.their_shift_start_date,
            proposedEndDate: swap.their_shift_end_date,
            proposedStartTime: swap.their_shift_start_time,
            proposedEndTime: swap.their_shift_end_time,
          }),
        ]);
        const violations = [
          ...(targetCheck?.data?.violations || []),
          ...(requesterCheck?.data?.violations || []),
        ];
        if (violations.length) {
          throw new Error('Fatigue violation: ' + violations.map(v => v.message).join('; '));
        }
        const reqs = getSwapRoleRequirements(swap, shifts, users);
        const requesterUser = users.find(u => u.email === swap.requesting_employee_email);
        if (!canFillRole(requesterUser?.assigned_role, reqs.requesterNeedsRole)) {
          throw new Error(`${swap.requesting_employee_name} is not qualified for the ${getRoleLabel(reqs.requesterNeedsRole)} role`);
        }
      }
      await base44.entities.ShiftSwap.update(swap.id, {
        status: approved ? 'approved' : 'denied_admin',
        admin_approved: approved,
        admin_notes: note || (approved ? 'Approved' : 'Denied'),
        reviewed_by: getUserDisplayName(currentUser),
        reviewed_date: new Date().toISOString(),
      });
      if (approved) {
        await applySwapSchedule(swap, shifts, users);
        await declineSiblingSwaps(swap, allSwaps);
      }
    },
    onSuccess: (_, vars) => {
      refresh();
      closeDialog();
      toast.success(vars.approved ? 'Trade approved — schedule updated' : 'Trade denied');
    },
    onError: (e) => toast.error(e?.message || 'Could not complete the review. The schedule was not changed.'),
  });

  const cancelMutation = useMutation({
    mutationFn: () => base44.entities.ShiftSwap.delete(swap.id),
    onSuccess: () => { refresh(); closeDialog(); toast.success('Trade request cancelled'); },
    onError: () => toast.error('Could not cancel the request. Please try again.'),
  });

  const isTargetUser = currentUser?.email === swap.target_employee_email;
  const isRequester = currentUser?.email === swap.requesting_employee_email;
  const canRespond = isTargetUser && swap.status === 'pending_employee';
  const canAdminReview = isAdmin && swap.status === 'pending_admin';
  const canCancel = isRequester && (swap.status === 'pending_employee' || swap.status === 'pending_admin');
  const isPending = employeeResponseMutation.isPending || adminReviewMutation.isPending || cancelMutation.isPending;

  return (
    <div className="bg-[#441d1d] p-3 rounded-lg sm:p-4 border border-amber-500/30">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={`px-2 py-0.5 text-xs font-semibold rounded border ${SWAP_STATUS_STYLES[swap.status] || SWAP_STATUS_STYLES.pending_employee}`}>
              {SWAP_STATUS_LABELS[swap.status] || swap.status}
            </span>
            {swap.created_date && (
              <span className="text-xs text-slate-500">{format(new Date(swap.created_date), 'MMM d, h:mm a')}</span>
            )}
          </div>
          <p className="text-white text-sm font-medium mb-1">
            {swap.requesting_employee_name} → {swap.target_employee_name}
          </p>
          {swap.reason && <p className="text-slate-400 text-xs sm:text-sm mb-2">{swap.reason}</p>}
        </div>
      </div>

      <div className="space-y-2 mb-3">
        <ShiftLine
          label={`${swap.requesting_employee_name}'s shift (giving away)`}
          startDate={swap.my_shift_start_date}
          endDate={swap.my_shift_end_date}
          startTime={swap.my_shift_start_time}
          endTime={swap.my_shift_end_time}
        />
        <ShiftLine
          label={`${swap.target_employee_name}'s shift (working for them)`}
          startDate={swap.their_shift_start_date}
          endDate={swap.their_shift_end_date}
          startTime={swap.their_shift_start_time}
          endTime={swap.their_shift_end_time}
        />
      </div>

      {swap.target_response && (
        <p className="text-slate-300 text-xs sm:text-sm bg-slate-800/50 p-2 rounded mb-2">
          {swap.target_employee_name}: {swap.target_response}
        </p>
      )}

      {swap.admin_notes && (
        <p className="text-slate-300 text-xs sm:text-sm bg-slate-800/50 p-2 rounded mb-2">
          Admin{swap.reviewed_by ? ` (${swap.reviewed_by})` : ''}: {swap.admin_notes}
        </p>
      )}

      {canRespond && (() => {
        const reqs = getSwapRoleRequirements(swap, shifts, users);
        const targetUser = users.find(u => u.email === swap.target_employee_email);
        const qualified = canFillRole(targetUser?.assigned_role, reqs.targetNeedsRole);
        return qualified ? null : (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-2 mb-2">
            <p className="text-xs text-red-300">⚠ You are not qualified for the {getRoleLabel(reqs.targetNeedsRole)} role on this shift. Accepting will be blocked.</p>
          </div>
        );
      })()}

      {canRespond && (
        <div className="flex gap-2 mt-3">
          <Button size="sm" disabled={isPending} className="flex-1 bg-green-600 hover:bg-green-700 text-xs sm:text-sm" onClick={() => setDialog('accept')}>
            <Check className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />Accept
          </Button>
          <Button size="sm" variant="outline" disabled={isPending} className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs sm:text-sm" onClick={() => setDialog('decline')}>
            <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />Decline
          </Button>
        </div>
      )}

      {canAdminReview && (
        <div className="flex gap-2 mt-3">
          <Button size="sm" disabled={isPending} className="flex-1 bg-green-600 hover:bg-green-700 text-xs sm:text-sm" onClick={() => setDialog('approve')}>
            <Check className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />Approve
          </Button>
          <Button size="sm" variant="outline" disabled={isPending} className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs sm:text-sm" onClick={() => setDialog('deny')}>
            <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />Deny
          </Button>
        </div>
      )}

      {canCancel && (
        <Button size="sm" variant="outline" disabled={isPending} className="w-full mt-2 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs sm:text-sm" onClick={() => setDialog('cancel')}>
          Cancel Request
        </Button>
      )}

      <SwapResponseDialog
        isOpen={dialog === 'accept'}
        onClose={closeDialog}
        title="Accept this trade?"
        description="Your captain still has to approve it before the schedule changes."
        placeholder="Anything they should know?"
        confirmLabel="Accept Trade"
        isPending={employeeResponseMutation.isPending}
        onConfirm={(note) => employeeResponseMutation.mutate({ accepted: true, note })}
      />

      <SwapResponseDialog
        isOpen={dialog === 'decline'}
        onClose={closeDialog}
        title="Decline this trade?"
        noteLabel="Reason for declining"
        placeholder="Let them know why"
        requireNote
        confirmLabel="Decline Trade"
        confirmClass="bg-red-600 hover:bg-red-700"
        isPending={employeeResponseMutation.isPending}
        onConfirm={(note) => employeeResponseMutation.mutate({ accepted: false, note })}
      />

      <SwapResponseDialog
        isOpen={dialog === 'approve'}
        onClose={closeDialog}
        title="Approve this trade?"
        description="Both employees will be reassigned on the schedule immediately."
        placeholder="Admin notes (optional)"
        confirmLabel="Approve & Update Schedule"
        isPending={adminReviewMutation.isPending}
        onConfirm={(note) => adminReviewMutation.mutate({ approved: true, note })}
      />

      <SwapResponseDialog
        isOpen={dialog === 'deny'}
        onClose={closeDialog}
        title="Deny this trade?"
        noteLabel="Reason for denial"
        placeholder="Reason for denial"
        requireNote
        confirmLabel="Deny Trade"
        confirmClass="bg-red-600 hover:bg-red-700"
        isPending={adminReviewMutation.isPending}
        onConfirm={(note) => adminReviewMutation.mutate({ approved: false, note })}
      />

      <SwapResponseDialog
        isOpen={dialog === 'cancel'}
        onClose={closeDialog}
        title="Cancel this trade request?"
        description="This removes the request entirely. The schedule is not affected."
        noteLabel="Note (optional, not saved)"
        confirmLabel="Cancel Request"
        confirmClass="bg-red-600 hover:bg-red-700"
        isPending={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
      />
    </div>
  );
}