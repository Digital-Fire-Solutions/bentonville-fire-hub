import React from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Check, X, Clock, ArrowRightLeft } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function ShiftSwapCard({ swap, shifts, isAdmin, currentUser }) {
  const queryClient = useQueryClient();

  const deleteSwapMutation = useMutation({
    mutationFn: (id) => base44.entities.ShiftSwap.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-swaps']);
      toast.success('Swap request cancelled');
    }
  });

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
    <div className="bg-[#441d1d] p-3 rounded-lg sm:p-4 border border-amber-500/30">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="bg-slate-700/50 text-slate-300 px-2 py-0.5 text-xs font-medium capitalize rounded sm:py-1">
              {swap.status === 'pending' ? 'Awaiting Employee' :
              swap.status === 'accepted' ? 'Awaiting Admin' :
              swap.status}
            </span>
            <span className="text-xs text-slate-500">
              {format(new Date(swap.created_date), 'MMM d, h:mm a')}
            </span>
          </div>
          <p className="text-white text-sm font-medium mb-1">
            {swap.requesting_employee_name} → {swap.target_employee_name}
          </p>
          {swap.reason &&
          <p className="text-slate-400 text-xs sm:text-sm mb-2">{swap.reason}</p>
          }
        </div>
      </div>

      <div className="space-y-2 mb-3">
        <div className="bg-slate-800/50 p-2 rounded">
          <p className="text-slate-400 text-xs mb-1">{swap.requesting_employee_name}'s Shift (giving away)</p>
          <p className="text-white font-medium">
            {(swap.my_shift_start_date || swap.my_shift_date) && 
              format(new Date(swap.my_shift_start_date || swap.my_shift_date), 'EEEE, MMM d, yyyy')}
            {swap.my_shift_start_time && swap.my_shift_end_time && (
              <span className="text-slate-400 text-xs ml-2">
                {swap.my_shift_start_time} - {swap.my_shift_end_time}
              </span>
            )}
          </p>
        </div>
        <div className="bg-slate-800/50 p-2 rounded">
          <p className="text-slate-400 text-xs mb-1">{swap.target_employee_name}'s Shift (working for them)</p>
          <p className="text-white font-medium">
            {(swap.their_shift_start_date || swap.their_shift_date) && 
              format(new Date(swap.their_shift_start_date || swap.their_shift_date), 'EEEE, MMM d, yyyy')}
            {swap.their_shift_start_time && swap.their_shift_end_time && (
              <span className="text-slate-400 text-xs ml-2">
                {swap.their_shift_start_time} - {swap.their_shift_end_time}
              </span>
            )}
          </p>
        </div>
      </div>

      {swap.target_response &&
      <p className="text-slate-300 text-xs sm:text-sm bg-slate-800/50 p-2 rounded mb-2">
          Response: {swap.target_response}
        </p>
      }

      {swap.admin_notes &&
      <p className="text-slate-300 text-xs sm:text-sm bg-slate-800/50 p-2 rounded mb-2">
          Admin: {swap.admin_notes}
        </p>
      }

      {canRespond &&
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
          }}>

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
          }}>

            <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            Decline
          </Button>
        </div>
      }

      {canAdminReview &&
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
          }}>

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
          }}>

            <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            Deny
          </Button>
        </div>
      }

      {swap.requesting_employee_email === currentUser?.email && (swap.status === 'pending' || swap.status === 'accepted') && (
        <Button
          size="sm"
          variant="outline"
          className="w-full mt-2 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs sm:text-sm"
          onClick={() => {
            if (confirm('Cancel this swap request?')) {
              deleteSwapMutation.mutate(swap.id);
            }
          }}
        >
          Cancel Request
        </Button>
      )}
    </div>);

}