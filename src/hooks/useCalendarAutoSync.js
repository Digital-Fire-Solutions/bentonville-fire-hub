import { useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';

const DEBOUNCE_MS = 4000;

/**
 * Keeps the signed-in user's personal calendar in step with their shifts.
 * Runs a catch-up sync on load and again whenever one of the user's own
 * shifts or time off requests changes.
 */
export function useCalendarAutoSync(userEmail) {
  const timerRef = useRef(null);
  const runningRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (!userEmail) return undefined;
    let stopped = false;

    const run = async () => {
      if (runningRef.current) {
        pendingRef.current = true;
        return;
      }
      runningRef.current = true;
      try {
        await base44.functions.invoke('syncCalendar', { action: 'auto' });
      } catch (error) {
        // Not connected, or sync disabled — nothing to do.
      }
      runningRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        schedule();
      }
    };

    const schedule = () => {
      if (stopped) return;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(run, DEBOUNCE_MS);
    };

    const isMine = (record) => record && record.employee_email === userEmail;

    schedule();

    const unsubShift = base44.entities.EmployeeShift.subscribe((event) => {
      if (isMine(event.data)) schedule();
    });
    const unsubTimeOff = base44.entities.TimeOffRequest.subscribe((event) => {
      if (isMine(event.data)) schedule();
    });

    window.addEventListener('focus', schedule);

    return () => {
      stopped = true;
      clearTimeout(timerRef.current);
      unsubShift();
      unsubTimeOff();
      window.removeEventListener('focus', schedule);
    };
  }, [userEmail]);
}

export default useCalendarAutoSync;