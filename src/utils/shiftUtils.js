import { eachDateStr } from './dateUtils';

// ANCHOR: Dec 10, 2025 = C shift day 0. Pattern: CCAABB (each pair = 48h shift)
const BASE_DATE = new Date(2025, 11, 10);

export const SHIFT_COLORS = {
  A: 'bg-blue-500/20 border-blue-500/40 text-blue-300',
  B: 'bg-red-500/20 border-red-500/40 text-red-300',
  C: 'bg-green-500/20 border-green-500/40 text-green-300',
  'Kelly Day': 'bg-purple-500/20 border-purple-500/40 text-purple-300',
  Training: 'bg-amber-500/20 border-amber-500/40 text-amber-300',
  Other: 'bg-slate-500/20 border-slate-500/40 text-slate-300',
};

export function getShiftForDate(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const cycleDay = ((Math.round((d - BASE_DATE) / 86400000) % 6) + 6) % 6;
  if (cycleDay < 2) return 'C';
  if (cycleDay < 4) return 'A';
  return 'B';
}

// Start of the current 48h tour (07:00 of the tour's first day) under the 48/96 rotation.
export function getCurrentTourStart(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const totalDays = Math.round((d - BASE_DATE) / 86400000);
  const tourStartDay = Math.floor(totalDays / 2) * 2;
  const start = new Date(BASE_DATE.getTime() + tourStartDay * 86400000);
  start.setHours(7, 0, 0, 0);
  return start;
}

export function calcHours(startTime, endTime) {
  if (!startTime || !endTime) return 24;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff <= 0) diff += 24 * 60;
  return Math.round((diff / 60) * 100) / 100;
}

/**
 * Generates auto-shift records for all active users across a given month.
 * Pure function — no side effects, easy to test.
 *
 * Role resolution priority:
 *  1. u.assigned_role (legacy direct field)
 *  2. DepartmentRank.name lowercased (derived from u.department_rank_id)
 *  3. Fallback: 'firefighter'
 */
export function generateAutoShifts(users, manualShifts, currentMonth, getDisplayName, getShift, formatDate, departmentRanks = []) {
  const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
  // Suppress the auto rotation shift on EVERY day a manual shift covers, not just
  // its first day — otherwise multi-day overrides get double-counted.
  const manualMap = new Map();
  manualShifts.forEach(s => {
    eachDateStr(s.start_date, s.end_date).forEach(d => manualMap.set(`${s.employee_email}-${d}`, true));
  });
  const result = [];

  // Build a rank lookup: rankId -> normalized role string
  const rankRoleMap = new Map();
  const VALID_ROLES = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];
  departmentRanks.forEach(rank => {
    // Try to match rank name to a known role key (case-insensitive, space→underscore)
    const normalized = rank.name?.toLowerCase().replace(/[\s/]+/g, '_');
    const matched = VALID_ROLES.find(r => normalized?.includes(r));
    rankRoleMap.set(rank.id, matched || 'firefighter');
  });

  const resolveRole = (u) => {
    if (u.assigned_role) return u.assigned_role;
    if (u.department_rank_id && rankRoleMap.has(u.department_rank_id)) return rankRoleMap.get(u.department_rank_id);
    return 'firefighter';
  };

  const activeUsers = users.filter(u =>
    u.assigned_shift && u.assigned_station && u.is_active !== false &&
    !u.email?.toLowerCase().includes('test') &&
    !getDisplayName(u)?.toLowerCase().includes('test')
  );

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const shiftType = getShift(d);
    const dateStr = formatDate(d, 'yyyy-MM-dd');
    activeUsers
      .filter(u => u.assigned_shift === shiftType && !manualMap.has(`${u.email}-${dateStr}`))
      .forEach(u => result.push({
        id: `auto-${u.email}-${dateStr}`,
        employee_email: u.email,
        employee_name: getDisplayName(u),
        shift_type: shiftType,
        station: u.assigned_station,
        role: resolveRole(u),
        start_date: dateStr,
        end_date: dateStr,
        start_time: '07:00',
        end_time: '07:00',
        status: 'scheduled',
        is_auto_generated: true,
      }));
  }
  return result;
}

/**
 * Set of `${email}|${dateStr}` keys a person has been taken OFF the schedule for
 * (traded away, removed, etc.) via a `cancelled` shift record.
 */
export function buildCancelledKeys(shifts = []) {
  const keys = new Set();
  shifts.forEach(s => {
    if (s.status === 'cancelled') {
      eachDateStr(s.start_date, s.end_date).forEach(d => keys.add(`${s.employee_email}|${d}`));
    }
  });
  return keys;
}

/**
 * Removes cancellation markers AND the shifts they cancel out.
 * Use this at every point where shifts are displayed or counted.
 */
export function filterActiveShifts(shifts = []) {
  const cancelled = buildCancelledKeys(shifts);
  if (cancelled.size === 0) return shifts.filter(s => s.status !== 'cancelled');
  return shifts.filter(s =>
    s.status !== 'cancelled' &&
    !(s.start_date === (s.end_date || s.start_date) && cancelled.has(`${s.employee_email}|${s.start_date}`))
  );
}

export const INITIAL_SHIFT_FORM = { employee_email: '', employee_name: '', shift_type: 'A', station: '', role: 'firefighter', start_date: '', end_date: '', start_time: '07:00', end_time: '07:00', notes: '' };
export const INITIAL_TIME_OFF_FORM = { leave_type: 'vacation', start_date: '', start_time: '07:00', end_date: '', end_time: '07:00', hours_requested: 0, reason: '' };
export const INITIAL_SWAP_FORM = { my_shift_start_date: '', my_shift_end_date: '', my_shift_start_time: '07:00', my_shift_end_time: '07:00', their_shift_start_date: '', their_shift_end_date: '', their_shift_start_time: '07:00', their_shift_end_time: '07:00', hours_requested: 0, reason: '', target_employee_emails: [], role_filters: [] };