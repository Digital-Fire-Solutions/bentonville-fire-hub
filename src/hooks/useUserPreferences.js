import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const STALE_TIME = 30 * 60 * 1000;

/** Returns the current user's single preference record (or null). */
export function useMyPreferences(email) {
  return useQuery({
    queryKey: ['user-preferences', email],
    queryFn: () =>
      base44.entities.UserPreferences.filter({ created_by: email }).then(r => r[0] || null),
    enabled: !!email,
    staleTime: STALE_TIME,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

/** Returns all UserPreferences records — shared cache key used everywhere. */
export function useAllPreferences() {
  return useQuery({
    queryKey: ['user-preferences-all'],
    queryFn: () => base44.entities.UserPreferences.list(),
    staleTime: STALE_TIME,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}