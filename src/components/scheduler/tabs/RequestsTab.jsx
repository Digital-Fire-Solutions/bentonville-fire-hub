import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GlassCard from '../../ui/GlassCard';
import ShiftSwapCard from '../ShiftSwapCard';
import ShiftBiddingSystem from '../ShiftBiddingSystem';

export default function RequestsTab({ pendingRequests, pendingSwaps, manualShifts, stations, currentUser, isAdmin, shifts, onApprove, onDeny }) {
  const formatDate = d => format(new Date(d + 'T12:00:00'), 'MMM d');
  const openShifts = useMemo(() => manualShifts.filter(s => s.status === 'open' || !s.employee_email || s.employee_email === '').map(s => ({ ...s, date: s.start_date, type: s.shift_type, hours: 12 })), [manualShifts]);

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <h3 className="text-base sm:text-lg font-semibold text-white mb-3">Pending Time Off Requests</h3>
        {pendingRequests.length === 0 ? (
          <p className="text-slate-400 text-center py-8 text-sm">No pending requests</p>
        ) : (
          <div className="space-y-2">
            {pendingRequests.map(req => (
              <div key={req.id} className="p-3 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div>
                    <span className="font-semibold text-white text-sm">{req.employee_name}</span>
                    <span className="text-xs text-slate-400 ml-2">{formatDate(req.start_date)} - {formatDate(req.end_date)}</span>
                  </div>
                  <span className="text-xs text-slate-500 capitalize">{req.leave_type}</span>
                </div>
                <p className="text-xs text-slate-300 mb-2">{req.reason}</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1 border-green-500/50 text-green-400 hover:bg-green-500/10 text-xs" onClick={() => onApprove(req)}><Check className="w-3 h-3 mr-1" />Approve</Button>
                  <Button size="sm" variant="outline" className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs" onClick={() => onDeny(req)}><X className="w-3 h-3 mr-1" />Deny</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {pendingSwaps.length > 0 && (
        <GlassCard className="p-4">
          <h3 className="text-base sm:text-lg font-semibold text-white mb-3">Pending Shift Swaps</h3>
          <div className="space-y-3">
            {pendingSwaps.map(swap => <ShiftSwapCard key={swap.id} swap={swap} shifts={shifts} isAdmin={isAdmin} currentUser={currentUser} />)}
          </div>
        </GlassCard>
      )}

      <GlassCard className="p-4">
        <ShiftBiddingSystem
          openShifts={openShifts}
          stations={stations}
          currentUser={currentUser}
        />
      </GlassCard>
    </div>
  );
}