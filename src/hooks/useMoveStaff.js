import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { getStationName } from '../constants/scheduler';

function calcDuration(start, end) {
  if (start === end) return 24;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  return (diff < 0 ? diff + 1440 : diff) / 60;
}

export function useMoveStaff(shifts, stations) {
  const [isSaving, setIsSaving] = useState(false);
  const queryClient = useQueryClient();

  const executeMove = async ({ shift, targetStation, moveStart, moveEnd }) => {
    const duration = calcDuration(moveStart, moveEnd);
    const origStart = shift.start_time || '07:00';
    const origEnd = shift.end_time || '07:00';
    const base = { employee_email: shift.employee_email, employee_name: shift.employee_name, shift_type: shift.shift_type, role: shift.role, start_date: shift.start_date, end_date: shift.end_date, status: 'scheduled' };

    // Fatigue-check the move before committing it.
    try {
      const fatigue = await base44.functions.invoke('checkFatigueLimits', {
        employeeEmail: shift.employee_email,
        proposedStartDate: shift.start_date,
        proposedEndDate: shift.end_date,
        proposedStartTime: moveStart,
        proposedEndTime: moveEnd,
      });
      if (fatigue?.data?.hasFatigueViolations) {
        toast.error('Fatigue violation: ' + (fatigue.data.violations || []).map(v => v.message).join(', '));
        return;
      }
    } catch {
      toast.warning('Could not verify fatigue limits — please double-check manually.');
    }

    const idsToDelete = shifts
      .filter(s => s.employee_email === shift.employee_email && s.start_date === shift.start_date && !s.id?.toString().startsWith('auto-'))
      .map(s => s.id);

    setIsSaving(true);
    try {
      for (const id of idsToDelete) await base44.entities.EmployeeShift.delete(id);
      await base44.entities.EmployeeShift.create({ ...base, station: targetStation, start_time: moveStart, end_time: moveEnd, notes: `Temp from ${getStationName(stations, shift.station)}` });
      if (duration < 24) {
        if (moveStart !== origStart) await base44.entities.EmployeeShift.create({ ...base, station: shift.station, start_time: origStart, end_time: moveStart });
        if (moveEnd !== origEnd) await base44.entities.EmployeeShift.create({ ...base, station: shift.station, start_time: moveEnd, end_time: origEnd });
        toast.success(`${shift.employee_name} → ${getStationName(stations, targetStation)} for ${duration}h`);
      } else {
        toast.success(`${shift.employee_name} moved to ${getStationName(stations, targetStation)}`);
      }
      queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
    } catch { toast.error('Failed to move staff'); }
    finally { setIsSaving(false); }
  };

  return { isSaving, executeMove };
}