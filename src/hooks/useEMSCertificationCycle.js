import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { isPast, isBefore, addYears, differenceInDays } from 'date-fns';

export function useEMSCertificationCycle(userEmail) {
  const { data: emsCert } = useQuery({
    queryKey: ['ems-certification', userEmail],
    queryFn: () => base44.entities.EMSCertification.filter({ user_email: userEmail }),
    enabled: !!userEmail
  });

  const cert = emsCert?.[0];

  // Calculate cycle info
  const getCycleInfo = () => {
    if (!cert) return null;

    const nremtExp = new Date(cert.nremt_expiration_date);
    const stateLicExp = cert.state_license_expiration_date 
      ? new Date(cert.state_license_expiration_date) 
      : null;

    // Current cycle end is the earlier of the two expirations
    const cycleEnd = stateLicExp && isBefore(stateLicExp, nremtExp) ? stateLicExp : nremtExp;
    
    // Cycle start is 2 years before cycle end (standard EMS recert cycle)
    const cycleStart = addYears(cycleEnd, -2);

    const now = new Date();
    const isExpired = isPast(cycleEnd);
    const daysRemaining = differenceInDays(cycleEnd, now);
    const percentComplete = Math.max(0, Math.min(100, 
      ((differenceInDays(now, cycleStart) / differenceInDays(cycleEnd, cycleStart)) * 100)
    ));

    return {
      cycleStart,
      cycleEnd,
      isExpired,
      isExpiringSoon: daysRemaining <= 30 && daysRemaining > 0,
      daysRemaining: Math.max(0, daysRemaining),
      percentComplete,
      ceuRequired: cert.ceus_required || 0,
      nremtLevel: cert.nremt_level,
      nremtNumber: cert.nremt_number
    };
  };

  const filterCEUsByCurrentCycle = (ceuRecords = []) => {
    const cycle = getCycleInfo();
    if (!cycle) return { current: [], past: [] };

    const cycleStart = new Date(cycle.cycleStart);
    const cycleEnd = new Date(cycle.cycleEnd);

    return {
      current: ceuRecords.filter(ceu => {
        const compDate = new Date(ceu.completion_date);
        return compDate >= cycleStart && compDate <= cycleEnd;
      }),
      past: ceuRecords.filter(ceu => {
        const compDate = new Date(ceu.completion_date);
        return compDate < cycleStart;
      })
    };
  };

  return {
    cert,
    cycleInfo: getCycleInfo(),
    filterCEUsByCurrentCycle,
    hasValidCert: !!cert && !getCycleInfo()?.isExpired
  };
}