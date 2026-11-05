import { useRotationConfig } from '@/hooks/useRotationConfig';
import { platoonsOf } from '@/utils/rotation';

/**
 * The platoons the department's pattern actually uses, so any shift picker offers
 * exactly those (A–C for 24/48, A–D for 24/72, and so on) instead of a fixed three.
 */
export default function usePlatoonOptions() {
  const rotation = useRotationConfig();
  const platoons = platoonsOf(rotation.pattern);
  return {
    platoons,
    platoonsWithAdmin: [...platoons, 'Administration'],
    shiftLabel: (platoon) => `${platoon}-Shift`,
  };
}