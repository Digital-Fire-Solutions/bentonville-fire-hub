import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

/**
 * Updates the current user's preference record, creating it the first time.
 * Invalidates the shared preference caches so theme, chat name and the shift
 * used for chat rooms update everywhere the moment something is saved.
 */
export default function useSavePreferences(preferences, email) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) =>
      preferences?.id
        ? base44.entities.UserPreferences.update(preferences.id, data)
        : base44.entities.UserPreferences.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-preferences', email] });
      queryClient.invalidateQueries({ queryKey: ['user-preferences-all'] });
    },
  });
}