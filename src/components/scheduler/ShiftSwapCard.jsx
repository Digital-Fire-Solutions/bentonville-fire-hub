import React from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Check, X, Clock, ArrowRightLeft } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function ShiftSwapCard({ swap, shifts, isAdmin, currentUser }) {
  const queryClient = useQueryClient();

  const respondToSwapMutation = useMutation({
    mutationFn: ({ id, status, response }) => 
      base44.entities.ShiftSwap.update(id, {
        status,
        target_response: response,
        target_response_date: new Date().toISOString()
      }),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-swaps']);
      toast.success('Response recorded');
    }
  });

  const adminReviewMutation = useMutation({
    mutationFn: ({ id, status, notes }) =>
      base44.entities.ShiftSwap.update(id, {
        status,
        admin_notes: notes,
        reviewed_by: currentUser.full_name,
        reviewed_date: new Date().toISOString()
      }),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-swaps']);
      toast.success('Swap request reviewed');
    }
  });

  const originalShift = shifts.find(s => s.id === swap.original_shift_id);
  const swapShift = swap.swap_shift_id ? shifts.find(s => s.id === swap.swap_shift_id) : null;

  const statusColors = {
    pending: 'bg-amber-500/10 border-amber-500/30',
    accepted: 'bg-blue-500/10 border-blue-500/30',
    declined: 'bg-red-500/10 border-red-500/30',
    approved: 'bg-green-500/10 border-green-500/30',
    denied: 'bg-red-500/10 border-red-500/30'
  };

  const isTargetUser = currentUser?.email === swap.target_employee_email;
  const canRespond = isTargetUser && swap.status === 'pending';
  const canAdminReview = isAdmin && swap.status === 'accepted';

  return (
    <div className={`p-3 sm:p-4 border rounded-lg ${statusColors[swap.status]}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="px-2 py-0.5 sm:py-1 rounded text-xs font-medium bg-slate-700/50 capitalize">
              {swap.status}
            </span>
            <span className="text-xs text-slate-500">
              {format(new Date(swap.created_date), 'MMM d, h:mm a')}
            </span>
          </div>
          <p className="text-white text-sm font-medium mb-1">
            {swap.requesting_employee_name} → {swap.target_employee_name}
          </p>
          {swap.reason && (
            <p className="text-slate-400 text-xs sm:text-sm mb-2">{swap.reason}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4 mb-3 text-xs sm:text-sm flex-wrap">
        {originalShift && (
          <div className="flex-1 min-w-0 bg-slate-800/50 p-2 rounded">
            <p className="text-slate-400 text-xs mb-1">Original Shift</p>
            <p className="text-white font-medium truncate">{originalShift.shift_type}</p>
            <p className="text-slate-500 text-xs">
              {format(new Date(originalShift.start_date), 'MMM d')} • {originalShift.station}
            </p>
          </div>
        )}
        {swapShift && (
          <>
            <ArrowRightLeft className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <div className="flex-1 min-w-0 bg-slate-800/50 p-2 rounded">
              <p className="text-slate-400 text-xs mb-1">Swap For</p>
              <p className="text-white font-medium truncate">{swapShift.shift_type}</p>
              <p className="text-slate-500 text-xs">
                {format(new Date(swapShift.start_date), 'MMM d')} • {swapShift.station}
              </p>
            </div>
          </>
        )}
      </div>

      {swap.target_response && (
        <p className="text-slate-300 text-xs sm:text-sm bg-slate-800/50 p-2 rounded mb-2">
          Response: {swap.target_response}
        </p>
      )}

      {swap.admin_notes && (
        <p className="text-slate-300 text-xs sm:text-sm bg-slate-800/50 p-2 rounded mb-2">
          Admin: {swap.admin_notes}
        </p>
      )}

      {canRespond && (
        <div className="flex gap-2 mt-3">
          <Button
            size="sm"
            className="flex-1 bg-green-600 hover:bg-green-700 text-xs sm:text-sm"
            onClick={() => {
              const response = prompt('Add a note (optional):');
              respondToSwapMutation.mutate({
                id: swap.id,
                status: 'accepted',
                response: response || 'Accepted'
              });
            }}
          >
            <Check className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            Accept
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs sm:text-sm"
            onClick={() => {
              const response = prompt('Reason for declining:');
              if (response) {
                respondToSwapMutation.mutate({
                  id: swap.id,
                  status: 'declined',
                  response
                });
              }
            }}
          >
            <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            Decline
          </Button>
        </div>
      )}

      {canAdminReview && (
        <div className="flex gap-2 mt-3">
          <Button
            size="sm"
            className="flex-1 bg-green-600 hover:bg-green-700 text-xs sm:text-sm"
            onClick={() => {
              const notes = prompt('Admin notes (optional):');
              adminReviewMutation.mutate({
                id: swap.id,
                status: 'approved',
                notes: notes || 'Approved'
              });
            }}
          >
            <Check className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs sm:text-sm"
            onClick={() => {
              const notes = prompt('Reason for denial:');
              if (notes) {
                adminReviewMutation.mutate({
                  id: swap.id,
                  status: 'denied',
                  notes
                });
              }
            }}
          >
            <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            Deny
          </Button>
        </div>
      )}
    </div>
  );
}