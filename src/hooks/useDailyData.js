import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { generateAutoShifts, getShiftForDate, filterActiveShifts } from '../utils/shiftUtils';
import { dateInRange } from '../utils/dateUtils';
import { seatShiftsOnApparatus } from '../utils/apparatusStaffing';
import { getUserDisplayName } from '../components/utils/userUtils';
import { fetchAll } from '../utils/fetchAll';
import { useRotationConfig } from './useRotationConfig';

/**
 * Centralizes all per-day data fetching and derivation for the Daily Staffing Modal.
 * Reuses global query keys (time-off-requests, shift-swaps) so results are cached.
 */
export function useDailyData({ date, shifts, users: propUsers }) {
  const dateStr = date ? format(date, 'yyyy-MM-dd') : null;

  const rotation = useRotationConfig();

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => fetchAll(base44.entities.TimeOffRequest, {}, { sort: '-created_date', maxRows: 3000 }),
    staleTime: 10 * 60 * 1000,
    enabled: !!date,
  });

  const { data: shiftSwaps = [] } = useQuery({
    queryKey: ['shift-swaps'],
    queryFn: () => base44.entities.ShiftSwap.list('-created_date', 100),
    staleTime: 10 * 60 * 1000,
    enabled: !!date,
  });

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

  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-active'],
    queryFn: () => base44.entities.Apparatus.filter({ is_active: true }),
    staleTime: 5 * 60 * 1000,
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
      return r.status === 'approved' && dateInRange(dateStr, r.start_date, r.end_date);
    });
  }, [timeOffRequests, dateStr]);

  const timeOffEmails = useMemo(() => dayTimeOff.map(r => r.employee_email), [dayTimeOff]);

  // Generate auto-shifts locally for the selected month so we always have full coverage
  const localAutoShifts = useMemo(() => {
    if (!date || !users.length) return [];
    const month = new Date(date.getFullYear(), date.getMonth(), 1);
    return generateAutoShifts(users, shifts.filter(s => !s.id?.startsWith('auto-')), month, getUserDisplayName, getShiftForDate, format, departmentRanks);
  }, [date, users, shifts, departmentRanks, rotation]);

  // Merge parent shifts with locally generated auto-shifts (deduplicate by id)
  const allShifts = useMemo(() => {
    const ids = new Set(shifts.map(s => s.id));
    const extra = localAutoShifts.filter(s => !ids.has(s.id));
    return [...shifts, ...extra];
  }, [shifts, localAutoShifts]);

  // Cancelled (traded-away) shifts are removed, and multi-day shifts count on
  // every day they actually cover.
  const dayShifts = useMemo(
    () => filterActiveShifts(allShifts).filter(s =>
      dateInRange(dateStr, s.start_date, s.end_date) && !timeOffEmails.includes(s.employee_email)
    ),
    [allShifts, dateStr, timeOffEmails]
  );

  // Auto-populate apparatus assignments with the shared seating logic so ranks
  // cascade down to open seats and no rig starves another at the same station.
  const dayShiftsWithApparatus = useMemo(
    () => seatShiftsOnApparatus(dayShifts, apparatus, users),
    [dayShifts, apparatus, users]
  );

  const daySwaps = useMemo(
    () => shiftSwaps.filter(s =>
      dateInRange(dateStr, s.my_shift_start_date, s.my_shift_end_date) ||
      dateInRange(dateStr, s.their_shift_start_date, s.their_shift_end_date)
    ),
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
    const user = users?.find(u => u.email === email);
    if (user?.first_name && user?.last_name) return `${user.first_name} ${user.last_name}`;
    if (user?.full_name) return user.full_name;
    return fullName || email || '';
  };

  return {
    dateStr,
    userPreferences: [],
    users,
    departmentRanks,
    dayTimeOff,
    timeOffEmails,
    dayShifts: dayShiftsWithApparatus,
    daySwaps,
    dayStandbyEvents,
    dayNotes,
    getDisplayName,
  };
}