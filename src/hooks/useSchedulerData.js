import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { getShiftForDate } from '../utils/shiftUtils';
import { getUserDisplayName } from '../components/utils/userUtils';

export function useSchedulerData({ currentUser, isAdmin, currentMonth }) {
  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const { data: users = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: isAdmin,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const { data: manualShifts = [], isLoading: isLoadingShifts } = useQuery({
    queryKey: ['employee-shifts'],
    queryFn: () => base44.entities.EmployeeShift.list('-start_date', 500),
    staleTime: 10 * 60 * 1000,
  });

  const { data: timeOffRequests = [], isLoading: isLoadingTimeOff } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200),
    staleTime: 10 * 60 * 1000,
  });

  const { data: shiftSwaps = [], isLoading: isLoadingSwaps } = useQuery({
    queryKey: ['shift-swaps'],
    queryFn: () => base44.entities.ShiftSwap.list('-created_date', 100),
    staleTime: 10 * 60 * 1000,
  });

  const { data: leaveBalance } = useQuery({
    queryKey: ['leave-balance', currentUser?.email],
    queryFn: async () => {
      const balances = await base44.entities.LeaveBalance.filter({ employee_email: currentUser.email, year: new Date().getFullYear() });
      return balances[0] || null;
    },
    enabled: !!currentUser,
  });

  const { data: employeeRoles = [] } = useQuery({
    queryKey: ['employee-roles'],
    queryFn: () => base44.entities.EmployeeRole.filter({ is_active: true }),
    enabled: isAdmin,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const autoShifts = React.useMemo(() => {
    if (!users.length) return [];
    const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    const manualMap = new Map(manualShifts.map(s => [`${s.employee_email}-${s.start_date}`, true]));
    const result = [];

    const activeUsers = users.filter(u =>
      u.assigned_shift && u.assigned_station && u.assigned_role && u.is_active !== false &&
      !u.email?.toLowerCase().includes('test') &&
      !getUserDisplayName(u)?.toLowerCase().includes('test')
    );

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const shiftType = getShiftForDate(d);
      const dateStr = format(d, 'yyyy-MM-dd');
      activeUsers
        .filter(u => u.assigned_shift === shiftType && !manualMap.has(`${u.email}-${dateStr}`))
        .forEach(u => result.push({
          id: `auto-${u.email}-${dateStr}`,
          employee_email: u.email,
          employee_name: getUserDisplayName(u),
          shift_type: shiftType,
          station: u.assigned_station,
          role: u.assigned_role,
          start_date: dateStr,
          end_date: dateStr,
          start_time: '07:00',
          end_time: '07:00',
          status: 'scheduled',
          is_auto_generated: true,
        }));
    }
    return result;
  }, [users, manualShifts, currentMonth]);

  const shifts = React.useMemo(() => [...manualShifts, ...autoShifts], [manualShifts, autoShifts]);

  const isLoading = isLoadingShifts || isLoadingTimeOff || isLoadingSwaps || (isAdmin && isLoadingUsers);

  return { stations, users, manualShifts, shifts, timeOffRequests, shiftSwaps, leaveBalance, employeeRoles, isLoading };
}