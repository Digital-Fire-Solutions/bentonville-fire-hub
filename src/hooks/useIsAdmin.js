import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

/**
 * Returns true if the current user's DepartmentRank has is_admin === true.
 * Falls back to false while loading or if no rank is assigned.
 */
export function useIsAdmin(currentUser) {
  const { data: ranks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
    enabled: !!currentUser?.department_rank_id,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  if (currentUser?.role === 'admin') return true;
  if (!currentUser?.department_rank_id) return false;
  const rank = ranks.find(r => r.id === currentUser.department_rank_id);
  return rank?.is_admin === true;
}