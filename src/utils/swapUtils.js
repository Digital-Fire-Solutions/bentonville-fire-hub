import { base44 } from '@/api/base44Client';
import { eachDateStr, parseDateOnly } from './dateUtils';
import { getShiftForDate } from './shiftUtils';

export const SWAP_STATUS_LABELS = {
  pending_employee: 'Awaiting Employee',
  pending_admin: 'Awaiting Admin',
  approved: 'Approved',
  declined_employee: 'Declined by Employee',
  denied_admin: 'Denied by Admin',
};

export const SWAP_STATUS_STYLES = {
  pending_employee: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  pending_admin: 'bg-blue-500/15 border-blue-500/40 text-blue-300',
  approved: 'bg-green-500/15 border-green-500/40 text-green-300',
  declined_employee: 'bg-red-500/15 border-red-500/40 text-red-300',
  denied_admin: 'bg-red-500/15 border-red-500/40 text-red-300',
};

export const isSwapPending = (status) =>
  status === 'pending_employee' || status === 'pending_admin';

export const isSwapDeclined = (status) =>
  status === 'declined_employee' || status === 'denied_admin';

/**
 * Figures out which station/role/shift-type the covering employee needs to fill,
 * based on the shift the giver is handing over.
 */
function resolveCoverage(email, dateStr, shifts, users) {
  const user = users.find((u) => u.email === email);
  const existing = shifts.find(
    (s) =>
      s.employee_email === email &&
      s.status !== 'cancelled' &&
      s.start_date <= dateStr &&
      (s.end_date || s.start_date) >= dateStr
  );
  return {
    station: existing?.station || user?.assigned_station || '',
    role: existing?.role || user?.assigned_role || 'firefighter',
    shift_type: existing?.shift_type || getShiftForDate(parseDateOnly(dateStr)),
  };
}

/**
 * Confirms a person actually has an active shift covering every day of the
 * requested range — stops a user from trading a shift they don't own.
 */
export function ownsShiftRange(email, startDate, endDate, shifts = []) {
  const dates = eachDateStr(startDate, endDate);
  return dates.every(d =>
    shifts.some(s =>
      s.employee_email === email &&
      s.status !== 'cancelled' &&
      s.start_date <= d &&
      (s.end_date || s.start_date) >= d
    )
  );
}

/**
 * Resolves the role each party would need to fill in a swap:
 * the target works the requester's shift (needs the requester's role),
 * and the requester works the target's shift (needs the target's role).
 */
export function getSwapRoleRequirements(swap, shifts = [], users = []) {
  const findShift = (email, dateStr) => shifts.find(s =>
    s.employee_email === email && s.status !== 'cancelled' &&
    s.start_date <= dateStr && (s.end_date || s.start_date) >= dateStr
  );
  const findUser = (email) => users.find(u => u.email === email);
  const requesterShift = findShift(swap.requesting_employee_email, swap.my_shift_start_date);
  const targetShift = findShift(swap.target_employee_email, swap.their_shift_start_date);
  const requesterUser = findUser(swap.requesting_employee_email);
  const targetUser = findUser(swap.target_employee_email);
  return {
    targetNeedsRole: requesterShift?.role || requesterUser?.assigned_role || 'firefighter',
    requesterNeedsRole: targetShift?.role || targetUser?.assigned_role || 'firefighter',
  };
}

/**
 * Builds the shift records for one leg of a trade (pure — no DB writes):
 * `giver` comes off the schedule, `taker` is scheduled in their place.
 * The giver gets a `cancelled` marker so the auto rotation is suppressed and
 * the audit trail is preserved.
 */
function buildLeg(records, { giver, taker, startDate, endDate, startTime, endTime, shifts, users, swapId }) {
  const dates = eachDateStr(startDate, endDate);
  for (const dateStr of dates) {
    const { station, role, shift_type } = resolveCoverage(giver.email, dateStr, shifts, users);
    const base = {
      shift_type,
      station,
      role,
      start_date: dateStr,
      end_date: dateStr,
      start_time: startTime || '07:00',
      end_time: endTime || '07:00',
      is_swap: true,
      swap_id: swapId,
    };
    records.push({
      ...base,
      employee_email: giver.email,
      employee_name: giver.name,
      status: 'cancelled',
      notes: `Traded away — covered by ${taker.name}`,
    });
    records.push({
      ...base,
      employee_email: taker.email,
      employee_name: taker.name,
      status: 'scheduled',
      notes: `Shift trade — covering for ${giver.name}`,
    });
  }
}

/**
 * Applies an approved swap to the schedule atomically:
 * the target works the requester's shift, and the requester works the target's.
 * Validates ownership first and writes all records in a single bulkCreate so a
 * partial failure can't leave the schedule half-applied.
 */
export async function applySwapSchedule(swap, shifts = [], users = []) {
  const requester = { email: swap.requesting_employee_email, name: swap.requesting_employee_name };
  const target = { email: swap.target_employee_email, name: swap.target_employee_name };

  if (!ownsShiftRange(requester.email, swap.my_shift_start_date, swap.my_shift_end_date, shifts)) {
    throw new Error(`${requester.name} does not have an active shift covering ${swap.my_shift_start_date}–${swap.my_shift_end_date}`);
  }
  if (!ownsShiftRange(target.email, swap.their_shift_start_date, swap.their_shift_end_date, shifts)) {
    throw new Error(`${target.name} does not have an active shift covering ${swap.their_shift_start_date}–${swap.their_shift_end_date}`);
  }

  const records = [];
  buildLeg(records, {
    giver: requester, taker: target,
    startDate: swap.my_shift_start_date, endDate: swap.my_shift_end_date,
    startTime: swap.my_shift_start_time, endTime: swap.my_shift_end_time,
    shifts, users, swapId: swap.id,
  });
  buildLeg(records, {
    giver: target, taker: requester,
    startDate: swap.their_shift_start_date, endDate: swap.their_shift_end_date,
    startTime: swap.their_shift_start_time, endTime: swap.their_shift_end_time,
    shifts, users, swapId: swap.id,
  });

  await base44.entities.EmployeeShift.bulkCreate(records);
  return records.length;
}

/**
 * When one trade offer is approved, the requester's other outstanding offers for
 * the same shift must close out so two people don't both get scheduled.
 */
export async function declineSiblingSwaps(swap, allSwaps = []) {
  const siblings = allSwaps.filter(
    (s) =>
      s.id !== swap.id &&
      s.requesting_employee_email === swap.requesting_employee_email &&
      s.my_shift_start_date === swap.my_shift_start_date &&
      isSwapPending(s.status)
  );
  for (const sibling of siblings) {
    await base44.entities.ShiftSwap.update(sibling.id, {
      status: 'denied_admin',
      admin_notes: 'Closed automatically — the shift was traded with another employee.',
      reviewed_date: new Date().toISOString(),
    });
  }
  return siblings.length;
}