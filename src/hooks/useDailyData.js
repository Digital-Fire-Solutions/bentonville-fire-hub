import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAllPreferences } from './useUserPreferences';
import { useStandbyMutations } from './useStandbyMutations';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { generateAutoShifts, getShiftForDate } from '../utils/shiftUtils';
import { getUserDisplayName } from '../components/utils/userUtils';

/**
 * Centralizes all per-day data fetching and derivation for the Daily Staffing Modal.
 * Reuses global query keys (time-off-requests, shift-swaps) so results are cached.
 */
export function useDailyData({ date, shifts, users: propUsers }) {
  const dateStr = date ? format(date, 'yyyy-MM-dd') : null;

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200),
    staleTime: 10 * 60 * 1000,
    enabled: !!date,
  });

  const { data: shiftSwaps = [] } = useQuery({
    queryKey: ['shift-swaps'],
    queryFn: () => base44.entities.ShiftSwap.list('-created_date', 100),
    staleTime: 10 * 60 * 1000,
    enabled: !!date,
  });

  const { data: userPreferences = [] } = useAllPreferences();

  // Fetch users and ranks directly so auto-shifts always work regardless of parent role
  const { data: fetchedUsers = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!date,
  });

  const { data: departmentRanks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!date,
  });

  const users = useMemo(() => (propUsers?.length > 0 ? propUsers : fetchedUsers), [propUsers, fetchedUsers]);

  const { data: standbyEvents = [] } = useQuery({
    queryKey: ['standby-events', dateStr],
    queryFn: () => base44.entities.StandbyEvent.list(),
    enabled: !!date,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: dailyNotes = [] } = useQuery({
    queryKey: ['daily-notes', dateStr],
    queryFn: () => base44.entities.DailyNote.list('-created_date', 50),
    enabled: !!date,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const dayTimeOff = useMemo(() => {
    if (!dateStr) return [];
    return timeOffRequests.filter(r => {
      const name = r.employee_name?.toLowerCase() || '';
      const email = r.employee_email?.toLowerCase() || '';
      if (name.includes('test') || email.includes('test')) return false;
      const check = new Date(dateStr);
      return check >= new Date(r.start_date) && check <= new Date(r.end_date) && r.status === 'approved';
    });
  }, [timeOffRequests, dateStr]);

  const timeOffEmails = useMemo(() => dayTimeOff.map(r => r.employee_email), [dayTimeOff]);

  // Generate auto-shifts locally for the selected month so we always have full coverage
  const localAutoShifts = useMemo(() => {
    if (!date || !users.length) return [];
    const month = new Date(date.getFullYear(), date.getMonth(), 1);
    return generateAutoShifts(users, shifts.filter(s => !s.id?.startsWith('auto-')), month, getUserDisplayName, getShiftForDate, format, departmentRanks);
  }, [date, users, shifts, departmentRanks]);

  // Merge parent shifts with locally generated auto-shifts (deduplicate by id)
  const allShifts = useMemo(() => {
    const ids = new Set(shifts.map(s => s.id));
    const extra = localAutoShifts.filter(s => !ids.has(s.id));
    return [...shifts, ...extra];
  }, [shifts, localAutoShifts]);

  const dayShifts = useMemo(
    () => allShifts.filter(s => s.start_date === dateStr && !timeOffEmails.includes(s.employee_email)),
    [allShifts, dateStr, timeOffEmails]
  );

  const daySwaps = useMemo(
    () => shiftSwaps.filter(s => s.my_shift_date === dateStr || s.their_shift_date === dateStr),
    [shiftSwaps, dateStr]
  );

  const dayStandbyEvents = useMemo(
    () => standbyEvents.filter(e => e.date === dateStr),
    [standbyEvents, dateStr]
  );

  const dayNotes = useMemo(
    () => dailyNotes.filter(n => n.date === dateStr),
    [dailyNotes, dateStr]
  );

  const getDisplayName = (email, fullName) => {
    const prefs = userPreferences.find(p => p.created_by === email);
    if (prefs?.chat_display_name) return prefs.chat_display_name;
    const user = users?.find(u => u.email === email);
    return (user?.first_name && user?.last_name) ? `${user.first_name} ${user.last_name}` : fullName;
  };

  return {
    dateStr,
    userPreferences,
    users,
    dayTimeOff,
    timeOffEmails,
    dayShifts,
    daySwaps,
    dayStandbyEvents,
    dayNotes,
    getDisplayName,
  };
}