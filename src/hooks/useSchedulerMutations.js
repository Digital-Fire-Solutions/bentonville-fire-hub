import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { getUserDisplayName } from '../components/utils/userUtils';
import { adjustLeaveBalance } from '../utils/leaveBalance';

export function useSchedulerMutations({ currentUser, users, shifts }) {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
    queryClient.invalidateQueries({ queryKey: ['payroll-shifts'] });
  };
  const invalidateTimeOff = () => {
    queryClient.invalidateQueries({ queryKey: ['time-off-requests'] });
    queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
    queryClient.invalidateQueries({ queryKey: ['payroll-timeoff'] });
  };

  const createShiftMutation = useMutation({
    mutationFn: async ({ affectedUser, ...data }) => {
      const shift = await base44.entities.EmployeeShift.create(data);
      // A notification failure must never make a saved shift look like it failed.
      try {
        await base44.functions.invoke('scheduleNotifications', { action: 'create', shift, affectedEmployee: affectedUser });
      } catch { /* shift is saved; notification is best-effort */ }
      return shift;
    },
    onSuccess: () => { invalidate(); toast.success('Shift created'); },
    onError: () => toast.error('Could not create the shift. Please try again.'),
  });

  const updateShiftMutation = useMutation({
    mutationFn: async ({ id, data, affectedUser }) => {
      const oldShift = shifts.find(s => s.id === id);
      const updated = await base44.entities.EmployeeShift.update(id, data);
      if (affectedUser) {
        try {
          await base44.functions.invoke('scheduleNotifications', { action: 'update', shift: updated, oldShift, affectedEmployee: affectedUser });
        } catch { /* best-effort */ }
      }
      return updated;
    },
    onSuccess: () => { invalidate(); toast.success('Shift updated'); },
    onError: () => toast.error('Could not update the shift. Please try again.'),
  });

  const deleteShiftMutation = useMutation({
    mutationFn: async (id) => {
      const shift = shifts.find(s => s.id === id);
      await base44.entities.EmployeeShift.delete(id);
      if (shift) {
        const affected = users.find(u => u.email === shift.employee_email) || { email: shift.employee_email, full_name: shift.employee_name };
        try {
          await base44.functions.invoke('scheduleNotifications', { action: 'delete', oldShift: shift, affectedEmployee: affected });
        } catch { /* best-effort */ }
      }
    },
    onSuccess: () => { invalidate(); toast.success('Shift deleted'); },
    onError: () => toast.error('Could not delete the shift. Please try again.'),
  });

  const createTimeOffMutation = useMutation({
    mutationFn: (data) => base44.entities.TimeOffRequest.create({
      ...data,
      employee_email: currentUser.email,
      employee_name: getUserDisplayName(currentUser),
      status: 'pending',
    }),
    onSuccess: () => { invalidateTimeOff(); toast.success('Time off request submitted'); },
    onError: () => toast.error('Could not submit your request. Please try again.'),
  });

  // Tells the employee the outcome of their request (SMS when they have a number on file).
  // A notification failure must never make a recorded decision look like it failed.
  const notifyTimeOffDecision = (req, decision, note) => {
    const affectedEmployee = users?.find(u => u.email === req.employee_email)
      || { email: req.employee_email, full_name: req.employee_name };
    base44.functions.invoke('scheduleNotifications', {
      action: 'time_off_decision',
      timeOff: req,
      decision,
      note: note || '',
      affectedEmployee,
    }).catch(() => { /* decision is saved; notification is best-effort */ });
  };

  const readDecision = (payload) => (payload?.req ? payload : { req: payload, note: '' });

  const approveTimeOffMutation = useMutation({
    mutationFn: async (payload) => {
      const { req, note } = readDecision(payload);
      await base44.entities.TimeOffRequest.update(req.id, {
        status: 'approved',
        admin_notes: note || 'Approved',
        reviewed_by: getUserDisplayName(currentUser),
        reviewed_date: new Date().toISOString(),
      });
      // Approving leave draws the hours out of the employee's bank.
      const balance = await adjustLeaveBalance({
        employee_email: req.employee_email,
        leave_type: req.leave_type,
        hours: req.hours_requested,
        direction: -1,
        on_date: req.start_date,
      });
      notifyTimeOffDecision(req, 'approved', note);
      return { req, balance };
    },
    onSuccess: ({ req, balance }) => {
      invalidateTimeOff();
      if (balance?.insufficient) {
        toast.warning(`Approved — ${req.employee_name} only had ${balance.before}h of ${req.leave_type} time. Balance is now 0.`);
      } else if (balance) {
        toast.success(`Request approved — ${balance.after}h of ${req.leave_type} time remaining`);
      } else {
        toast.success('Request approved');
      }
    },
    onError: () => toast.error('Could not approve the request. Please try again.'),
  });

  const denyTimeOffMutation = useMutation({
    mutationFn: async (payload) => {
      const { req, note } = readDecision(payload);
      await base44.entities.TimeOffRequest.update(req.id, {
        status: 'denied',
        admin_notes: note || 'Denied',
        reviewed_by: getUserDisplayName(currentUser),
        reviewed_date: new Date().toISOString(),
      });
      notifyTimeOffDecision(req, 'denied', note);
    },
    onSuccess: () => { invalidateTimeOff(); toast.success('Request denied'); },
    onError: () => toast.error('Could not deny the request. Please try again.'),
  });

  const cancelTimeOffMutation = useMutation({
    mutationFn: async (req) => base44.functions.invoke('manageScheduleRequest', { action: 'cancel_time_off', data: { request_id: req.id } }),
    onSuccess: () => { invalidateTimeOff(); toast.success('Request cancelled'); },
    onError: (e) => toast.error(e?.response?.data?.error || 'Could not cancel the request. Please try again.'),
  });

  const createSwapMutation = useMutation({
    mutationFn: async (data) => {
      const myName = getUserDisplayName(currentUser);
      return Promise.all(data.target_employee_emails.map(email => {
        const target = users.find(u => u.email === email);
        return base44.entities.ShiftSwap.create({
          requesting_employee_email: currentUser.email,
          requesting_employee_name: myName,
          target_employee_email: email,
          target_employee_name: getUserDisplayName(target),
          my_shift_start_date: data.my_shift_start_date,
          my_shift_end_date: data.my_shift_end_date || data.my_shift_start_date,
          my_shift_start_time: data.my_shift_start_time,
          my_shift_end_time: data.my_shift_end_time,
          their_shift_start_date: data.their_shift_start_date,
          their_shift_end_date: data.their_shift_end_date || data.their_shift_start_date,
          their_shift_start_time: data.their_shift_start_time,
          their_shift_end_time: data.their_shift_end_time,
          hours_requested: data.hours_requested,
          reason: data.reason,
          status: 'pending_employee',
          employee_approved: false,
          admin_approved: false,
        });
      }));
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['shift-swaps'] });
      toast.success(`Swap request sent to ${vars.target_employee_emails.length} employee(s)`);
      // Notify each target employee (best-effort).
      const requesterName = getUserDisplayName(currentUser);
      vars.target_employee_emails.forEach(email => {
        const target = users.find(u => u.email === email);
        if (!target) return;
        base44.functions.invoke('scheduleNotifications', {
          action: 'swap_request',
          swap: { requesting_employee_name: requesterName },
          affectedEmployee: { email: target.email, full_name: getUserDisplayName(target) },
        }).catch(() => {});
      });
    },
    onError: () => toast.error('Could not send the trade request. Please try again.'),
  });

  return { createShiftMutation, updateShiftMutation, deleteShiftMutation, createTimeOffMutation, approveTimeOffMutation, denyTimeOffMutation, cancelTimeOffMutation, createSwapMutation };
}