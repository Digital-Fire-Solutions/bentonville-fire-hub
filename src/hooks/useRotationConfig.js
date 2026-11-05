import { useEffect, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { getActiveRotationConfig, setActiveRotationConfig, subscribeRotationConfig } from '@/utils/rotation';

/**
 * Publishes the department's shift pattern to the rotation module and re-renders the
 * caller when it changes. Shares the ['department-config'] cache with the admin panel,
 * so changing the pattern updates every schedule on screen.
 */
export function useRotationConfig() {
  const { data: config } = useQuery({
    queryKey: ['department-config'],
    queryFn: async () => {
      const rows = await base44.entities.DepartmentConfig.list();
      return rows[0] || null;
    },
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (config) setActiveRotationConfig(config);
  }, [config]);

  return useSyncExternalStore(subscribeRotationConfig, getActiveRotationConfig, getActiveRotationConfig);
}