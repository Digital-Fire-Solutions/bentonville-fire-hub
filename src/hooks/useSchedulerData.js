import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

import { getShiftForDate, generateAutoShifts } from '../utils/shiftUtils';
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from 'date-fns';
import { fetchAll } from '../utils/fetchAll';
import { useRotationConfig } from './useRotationConfig';
import { getUserDisplayName } from '../components/utils/userUtils';

export function useSchedulerData({ currentUser, isAdmin, currentMonth }) {
  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // Staffing minimums live on apparatus, so the scheduler needs them wherever it
  // checks coverage (calendar dots, open shifts, staffing matrix).
  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-active'],
    queryFn: () => base44.entities.Apparatus.filter({ is_active: true }),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // Non-admins get 403 on User.list() (platform-enforced), so they pull a public
  // directory via a backend function instead. Admins use the direct list.
  const { data: users = [] } = useQuery({
    queryKey: ['users-list', isAdmin],
    queryFn: async () => {
      if (isAdmin) return base44.entities.User.list();
      const res = await base44.functions.invoke('getEmployeeDirectory');
      return res.data || [];
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    retry: false,
  });

  const rotation = useRotationConfig();

  // Shifts load for the window being looked at — the visible month plus its neighbours,
  // widened to always include today. Reading "the newest 500 shifts" silently dropped
  // whole months as soon as the calendar was walked back.
  const shiftWindow = React.useMemo(() => {
    const today = new Date();
    const start = subMonths(startOfMonth(currentMonth), 1) < subMonths(startOfMonth(today), 1)
      ? subMonths(startOfMonth(currentMonth), 1)
      : subMonths(startOfMonth(today), 1);
    const end = endOfMonth(addMonths(currentMonth, 1)) > endOfMonth(addMonths(today, 1))
      ? endOfMonth(addMonths(currentMonth, 1))
      : endOfMonth(addMonths(today, 1));
    return { start: format(start, 'yyyy-MM-dd'), end: format(end, 'yyyy-MM-dd') };
  }, [currentMonth]);

  const { data: manualShifts = [], isLoading: isLoadingShifts } = useQuery({
    queryKey: ['employee-shifts', shiftWindow.start, shiftWindow.end],
    queryFn: () => fetchAll(
      base44.entities.EmployeeShift,
      { start_date: { $gte: shiftWindow.start, $lte: shiftWindow.end } },
      { sort: 'start_date' }
    ),
    staleTime: 10 * 60 * 1000,
  });

  const { data: timeOffRequests = [], isLoading: isLoadingTimeOff } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => fetchAll(base44.entities.TimeOffRequest, {}, { sort: '-created_date', maxRows: 3000 }),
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
    staleTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: employeeRoles = [] } = useQuery({
    queryKey: ['employee-roles'],
    queryFn: () => base44.entities.EmployeeRole.filter({ is_active: true }),
    enabled: isAdmin,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // Needed to resolve role from department_rank_id when assigned_role is not set
  const { data: departmentRanks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // Generate auto-shifts for prev, current, and next month so calendar navigation works
  const autoShifts = React.useMemo(() => {
    if (!users.length) return [];
    const months = [
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1),
      currentMonth,
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1),
    ];
    return months.flatMap(m => generateAutoShifts(users, manualShifts, m, getUserDisplayName, getShiftForDate, format, departmentRanks));
  }, [users, manualShifts, currentMonth, departmentRanks, rotation]);

  const shifts = React.useMemo(() => [...manualShifts, ...autoShifts], [manualShifts, autoShifts]);

  const isLoading = isLoadingShifts || isLoadingTimeOff || isLoadingSwaps;

  return { stations, apparatus, users, manualShifts, shifts, timeOffRequests, shiftSwaps, leaveBalance, employeeRoles, isLoading };
}