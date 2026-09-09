import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { getUserDisplayName } from '../../utils/userUtils';
import DepartmentStatusBar from './DepartmentStatusBar';
import StationCoverageGrid from './StationCoverageGrid';
import ActionQueue from './ActionQueue';
import GapForecast from './GapForecast';

export default function AdminCommandCenter({ shifts, stations, apparatus, users, timeOffRequests, shiftSwaps, currentUser, onApprove, onDeny, onOpenStaffing, onNavigateToTab }) {
  const queryClient = useQueryClient();

  const createCallbackMutation = useMutation({
    mutationFn: (gap) => base44.entities.CallbackRequest.create({
      shift_date: gap.date,
      shift_type: gap.type,
      station: gap.station,
      role: gap.role,
      reason: 'minimum_staffing',
      priority: 'urgent',
      hours: gap.hours || 24,
      created_by: getUserDisplayName(currentUser),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['callback-requests'] });
      toast.success('Callback created — personnel will be notified');
    },
    onError: () => toast.error('Could not create callback'),
  });

  return (
    <div className="space-y-4">
      <DepartmentStatusBar shifts={shifts} stations={stations} apparatus={apparatus} />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-4 items-start">
        <div className="space-y-4">
          <ActionQueue
            timeOffRequests={timeOffRequests}
            shiftSwaps={shiftSwaps}
            shifts={shifts}
            stations={stations}
            apparatus={apparatus}
            currentUser={currentUser}
            onApprove={onApprove}
            onDeny={onDeny}
            onNavigateToTab={onNavigateToTab}
            onCreateCallback={createCallbackMutation.mutate}
          />
          <GapForecast
            shifts={shifts}
            stations={stations}
            apparatus={apparatus}
            timeOffRequests={timeOffRequests}
            onCreateCallback={createCallbackMutation.mutate}
            onOpenStaffing={onOpenStaffing}
            currentUser={currentUser}
          />
        </div>
        <StationCoverageGrid
          shifts={shifts}
          stations={stations}
          apparatus={apparatus}
          onOpenStaffing={onOpenStaffing}
        />
      </div>
    </div>
  );
}