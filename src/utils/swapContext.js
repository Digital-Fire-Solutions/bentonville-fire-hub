import { eachDateStr } from './dateUtils';
import { calcHours } from './shiftUtils';

// Most departments require 24–48 hours of notice before a trade; 48 is the common standard.
export const TRADE_NOTICE_HOURS = 48;

function shiftHours(startDate, endDate, startTime, endTime) {
  const days = eachDateStr(startDate, endDate || startDate).length;
  return Math.round(calcHours(startTime, endTime) * days * 100) / 100;
}

/** Hours each side gives up, the net swing, and how much notice the trade had. */
export function getSwapContext({ swap }) {
  const requesterHours = shiftHours(swap.my_shift_start_date, swap.my_shift_end_date, swap.my_shift_start_time, swap.my_shift_end_time);
  const targetHours = shiftHours(swap.their_shift_start_date, swap.their_shift_end_date, swap.their_shift_start_time, swap.their_shift_end_time);
  const netHours = Math.round((requesterHours - targetHours) * 100) / 100;

  const firstStart = [swap.my_shift_start_date, swap.their_shift_start_date].filter(Boolean).sort()[0];
  const start = firstStart ? new Date(`${firstStart}T07:00:00`) : null;
  const noticeHours = start ? Math.round((start.getTime() - Date.now()) / 3600000) : null;
  const waitingDays = swap.created_date
    ? Math.max(0, Math.floor((Date.now() - new Date(swap.created_date).getTime()) / 86400000))
    : null;

  return {
    requesterHours,
    targetHours,
    netHours,
    even: netHours === 0,
    noticeHours,
    shortNotice: noticeHours !== null && noticeHours < TRADE_NOTICE_HOURS,
    alreadyStarted: noticeHours !== null && noticeHours < 0,
    waitingDays,
  };
}

/** The side that comes out ahead on hours (null when the trade is even). */
export function getSwapBeneficiary({ swap }) {
  const { netHours } = getSwapContext({ swap });
  if (netHours === 0) return null;
  return netHours > 0
    ? { name: swap.target_employee_name, hours: Math.abs(netHours) }
    : { name: swap.requesting_employee_name, hours: Math.abs(netHours) };
}