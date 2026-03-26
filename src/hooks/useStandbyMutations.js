import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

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
        const emails = targets.map(u => u.email);
        for (const p of prefs.filter(p => p.sms_notifications_enabled && p.phone_number && emails.includes(p.created_by))) {
          await base44.functions.invoke('sendSMS', {
            to: p.phone_number,
            message: `🚨 COVERAGE NEEDED: ${data.event_name} on ${data.date} ${data.start_time}-${data.end_time}. ${data.description || ''}`,
          }).catch(() => {});
        }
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