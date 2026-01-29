import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export function useApparatusData() {
  const queryClient = useQueryClient();

  // Fetch apparatus categories
  const { data: categories = [], ...categoriesQuery } = useQuery({
    queryKey: ['apparatus-shared'],
    queryFn: () => base44.entities.CheckCategory.filter({ is_active: true }),
    staleTime: 30 * 1000 // 30 seconds
  });

  // Fetch history for all apparatus
  const { data: history = [] } = useQuery({
    queryKey: ['apparatus-history-shared'],
    queryFn: () => base44.entities.CheckCategoryHistory.list('-created_date'),
    staleTime: 30 * 1000
  });

  // Real-time subscription for category changes
  useEffect(() => {
    const unsubscribe = base44.entities.CheckCategory.subscribe((event) => {
      if (event.type === 'update' || event.type === 'create' || event.type === 'delete') {
        queryClient.invalidateQueries({ queryKey: ['apparatus-shared'] });
      }
    });

    return unsubscribe;
  }, [queryClient]);

  // Real-time subscription for history changes
  useEffect(() => {
    const unsubscribe = base44.entities.CheckCategoryHistory.subscribe((event) => {
      if (event.type === 'create' || event.type === 'update') {
        queryClient.invalidateQueries({ queryKey: ['apparatus-history-shared'] });
      }
    });

    return unsubscribe;
  }, [queryClient]);

  return {
    categories,
    history,
    ...categoriesQuery
  };
}