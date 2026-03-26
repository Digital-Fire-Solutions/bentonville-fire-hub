import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { sendSMSToUsers } from '../utils/notifications';

export function useStandbyMutations({ users }) {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries(['standby-events']);
    queryClient.invalidateQueries(['events']);
  };

  const createStandbyMutation = useMutation({
    mutationFn: async (data) => {
      const event = await base44.entities.Event.create({
        title: data.event_name,
        date: data.date,
        time: data.start_time,
        location: data.location,
        description: data.description,
        type: 'general',
      });
      const standby = await base44.entities.StandbyEvent.create({ ...data, event_id: event.id });
      if (data.send_coverage_alert && users) {
        let targets = users;
        if (data.coverageAlertShifts?.length) targets = targets.filter(u => data.coverageAlertShifts.includes(u.assigned_shift));
        if (data.coverageAlertRoles?.length) targets = targets.filter(u => data.coverageAlertRoles.includes(u.role) || data.coverageAlertRoles.includes(u.assigned_role));
        const prefs = await base44.entities.UserPreferences.list();
        await sendSMSToUsers(
          targets,
          `🚨 COVERAGE NEEDED: ${data.event_name} on ${data.date} ${data.start_time}-${data.end_time}. ${data.description || ''}`,
          prefs
        );
      }
      return standby;
    },
    onSuccess: () => { invalidate(); toast.success('Standby event created'); },
  });

  const updateStandbyMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.StandbyEvent.update(id, data),
    onSuccess: () => invalidate(),
  });

  const deleteStandbyMutation = useMutation({
    mutationFn: (event) => base44.entities.StandbyEvent.delete(event.id),
    onSuccess: () => { invalidate(); toast.success('Standby event deleted'); },
  });

  return { createStandbyMutation, updateStandbyMutation, deleteStandbyMutation };
}