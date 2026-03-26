import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { getUserDisplayName } from '../components/utils/userUtils';

export function useSchedulerMutations({ currentUser, users, shifts }) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries(['employee-shifts']);

  const createShiftMutation = useMutation({
    mutationFn: async ({ affectedUser, ...data }) => {
      const shift = await base44.entities.EmployeeShift.create(data);
      await base44.functions.invoke('scheduleNotifications', { action: 'create', shift, affectedEmployee: affectedUser });
      return shift;
    },
    onSuccess: () => { invalidate(); toast.success('Shift created'); },
  });

  const updateShiftMutation = useMutation({
    mutationFn: async ({ id, data, affectedUser }) => {
      const oldShift = shifts.find(s => s.id === id);
      const updated = await base44.entities.EmployeeShift.update(id, data);
      if (affectedUser) await base44.functions.invoke('scheduleNotifications', { action: 'update', shift: updated, oldShift, affectedEmployee: affectedUser });
      return updated;
    },
    onSuccess: () => { invalidate(); toast.success('Shift updated'); },
  });

  const deleteShiftMutation = useMutation({
    mutationFn: async (id) => {
      const shift = shifts.find(s => s.id === id);
      await base44.entities.EmployeeShift.delete(id);
      if (shift) {
        const affected = users.find(u => u.email === shift.employee_email) || { email: shift.employee_email, full_name: shift.employee_name };
        await base44.functions.invoke('scheduleNotifications', { action: 'delete', oldShift: shift, affectedEmployee: affected });
      }
    },
    onSuccess: () => { invalidate(); toast.success('Shift deleted'); },
  });

  const createTimeOffMutation = useMutation({
    mutationFn: (data) => base44.entities.TimeOffRequest.create({
      ...data,
      employee_email: currentUser.email,
      employee_name: getUserDisplayName(currentUser),
      status: 'pending',
    }),
    onSuccess: () => { queryClient.invalidateQueries(['time-off-requests']); toast.success('Time off request submitted'); },
  });

  const approveTimeOffMutation = useMutation({
    mutationFn: (req) => base44.entities.TimeOffRequest.update(req.id, {
      status: 'approved',
      reviewed_by: getUserDisplayName(currentUser),
      reviewed_date: new Date().toISOString(),
    }),
    onSuccess: () => { queryClient.invalidateQueries(['time-off-requests']); toast.success('Request approved'); },
  });

  const denyTimeOffMutation = useMutation({
    mutationFn: (req) => base44.entities.TimeOffRequest.update(req.id, {
      status: 'denied',
      reviewed_by: getUserDisplayName(currentUser),
      reviewed_date: new Date().toISOString(),
    }),
    onSuccess: () => { queryClient.invalidateQueries(['time-off-requests']); toast.success('Request denied'); },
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
      queryClient.invalidateQueries(['shift-swaps']);
      toast.success(`Swap request sent to ${vars.target_employee_emails.length} employee(s)`);
    },
  });

  return { createShiftMutation, updateShiftMutation, deleteShiftMutation, createTimeOffMutation, approveTimeOffMutation, denyTimeOffMutation, createSwapMutation };
}