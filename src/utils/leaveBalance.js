import { base44 } from '@/api/base44Client';

/** Which balance bucket each leave type draws from. Types not listed are unpaid//tracked elsewhere. */
export const LEAVE_TYPE_FIELDS = {
  vacation: 'vacation_hours',
  sick: 'sick_hours',
  personal: 'personal_hours',
  comp: 'comp_hours',
};

/**
 * Adjusts an employee's leave bank.
 * direction -1 deducts (on approval), +1 restores (on cancellation of an approved request).
 * Returns null when the leave type isn't bank-backed or the employee has no balance record.
 */
export async function adjustLeaveBalance({ employee_email, leave_type, hours, direction = -1, on_date }) {
  const field = LEAVE_TYPE_FIELDS[leave_type];
  if (!field || !hours || !employee_email) return null;

  // Draw from the bank for the year the leave actually falls in, not the year it was approved.
  const year = Number(String(on_date || '').slice(0, 4)) || new Date().getFullYear();
  const balances = await base44.entities.LeaveBalance.filter({ employee_email, year });
  const balance = balances[0];
  if (!balance) return null;

  const before = balance[field] || 0;
  const after = Math.max(0, before + direction * hours);
  await base44.entities.LeaveBalance.update(balance.id, { [field]: after });

  return { field, before, after, insufficient: direction < 0 && before < hours };
}