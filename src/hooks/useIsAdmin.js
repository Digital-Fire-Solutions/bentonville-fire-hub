import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

/**
 * Returns true if the current user's DepartmentRank has is_admin === true.
 * Falls back to false while loading or if no rank is assigned.
 */
export function useIsAdmin(currentUser) {
  const { data: rank } = useQuery({
    queryKey: ['department-rank-single', currentUser?.department_rank_id],
    queryFn: () => base44.entities.DepartmentRank.filter({ id: currentUser.department_rank_id }),
    enabled: !!currentUser?.department_rank_id,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    select: (data) => data[0] || null,
  });

  return rank?.is_admin === true;
}