import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { getShiftForDate, calcHours, buildCancelledKeys } from '../../utils/shiftUtils';
import { eachDateStr, parseDateOnly } from '../../utils/dateUtils';
import { Download, FileText, Loader2 } from 'lucide-react';
import { fetchAll } from '../../utils/fetchAll';
import { useRotationConfig } from '@/hooks/useRotationConfig';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import GlassCard from '@/components/ui/GlassCard';

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function PayrollExport({ users, stations }) {
  useRotationConfig();
  const { platoons } = usePlatoonOptions();
  const platoonKey = platoons.join('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const rangeValid = !!(startDate && endDate && startDate <= endDate);

  // Fetch exactly the pay period, every page of it — a capped read made long ranges
  // export partially blank.
  const { data: manualShifts = [], isFetching: loadingShifts } = useQuery({
    queryKey: ['payroll-shifts', startDate, endDate],
    queryFn: () => fetchAll(
      base44.entities.EmployeeShift,
      { start_date: { $lte: endDate }, end_date: { $gte: startDate } },
      { sort: 'start_date', maxRows: 20000 }
    ),
    enabled: rangeValid,
    staleTime: 5 * 60 * 1000,
  });

  const { data: timeOffRequests = [], isFetching: loadingTimeOff } = useQuery({
    queryKey: ['payroll-timeoff', startDate, endDate],
    queryFn: () => fetchAll(
      base44.entities.TimeOffRequest,
      { status: 'approved', start_date: { $lte: endDate }, end_date: { $gte: startDate } },
      { sort: 'start_date', maxRows: 5000 }
    ),
    enabled: rangeValid,
    staleTime: 5 * 60 * 1000,
  });

  const isLoading = rangeValid && (loadingShifts || loadingTimeOff);

  const stationMap = useMemo(() => {
    const map = {};
    stations.forEach(s => { map[s.id] = `Station ${s.number}`; });
    return map;
  }, [stations]);

  const exportData = useMemo(() => {
    if (!rangeValid) return [];

    const rangeDays = eachDateStr(startDate, endDate);
    const rangeSet = new Set(rangeDays);

    // Every day a manual override covers — the rotation shift must not double-count it.
    const manualDays = new Set();
    manualShifts.forEach(s => {
      eachDateStr(s.start_date, s.end_date).forEach(d => manualDays.add(`${s.employee_email}|${d}`));
    });

    // Days a person was taken off the schedule (traded away / removed).
    const cancelledDays = buildCancelledKeys(manualShifts);

    // Approved leave is never paid as a worked 24-hour shift.
    const leaveByDay = new Map();
    timeOffRequests
      .filter(r => r.status === 'approved')
      .forEach(r => eachDateStr(r.start_date, r.end_date).forEach(d => leaveByDay.set(`${r.employee_email}|${d}`, r)));

    const activeUsers = users.filter(u =>
      u.assigned_shift && u.assigned_station && u.assigned_role &&
      u.is_active !== false &&
      !u.email?.toLowerCase().includes('test') &&
      !(u.full_name || '').toLowerCase().includes('test')
    );

    const rows = [];

    // Auto-generated rotation shifts
    rangeDays.forEach(dateStr => {
      const shiftType = getShiftForDate(parseDateOnly(dateStr));
      activeUsers.forEach(user => {
        if (user.assigned_shift !== shiftType) return;
        const key = `${user.email}|${dateStr}`;
        if (manualDays.has(key)) return;

        const leave = leaveByDay.get(key);
        rows.push({
          employee_name: user.full_name || user.email,
          employee_email: user.email,
          date: dateStr,
          shift_type: shiftType,
          station: stationMap[user.assigned_station] || user.assigned_station || '',
          role: user.assigned_role,
          hours: leave ? 0 : 24,
          is_overtime: false,
          source: leave ? 'approved_leave' : 'scheduled',
          notes: leave ? `Approved ${leave.leave_type || 'leave'}` : ''
        });
      });
    });

    // Manual shifts, expanded across every day they cover inside the range
    manualShifts.forEach(shift => {
      if (shift.status === 'cancelled') return;
      const hoursPerDay = calcHours(shift.start_time, shift.end_time);
      eachDateStr(shift.start_date, shift.end_date).forEach(dateStr => {
        if (!rangeSet.has(dateStr)) return;
        const key = `${shift.employee_email}|${dateStr}`;
        if (cancelledDays.has(key)) return;

        const leave = leaveByDay.get(key);
        rows.push({
          employee_name: shift.employee_name,
          employee_email: shift.employee_email,
          date: dateStr,
          shift_type: shift.shift_type,
          station: stationMap[shift.station] || shift.station || '',
          role: shift.role || '',
          hours: leave ? 0 : hoursPerDay,
          is_overtime: leave ? false : (shift.is_overtime || false),
          source: leave ? 'approved_leave' : 'manual',
          notes: leave ? `Approved ${leave.leave_type || 'leave'}` : (shift.notes || '')
        });
      });
    });

    return rows.sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : a.employee_name.localeCompare(b.employee_name)
    );
  }, [rangeValid, startDate, endDate, users, manualShifts, timeOffRequests, stationMap]);

  const employeeSummary = useMemo(() => {
    const map = {};
    exportData.forEach(row => {
      if (!map[row.employee_email]) {
        map[row.employee_email] = {
          employee_name: row.employee_name,
          employee_email: row.employee_email,
          total_hours: 0,
          overtime_hours: 0,
          leave_days: 0,
          // One bucket per platoon the department actually runs.
          counts: Object.fromEntries([
            ...platoons.map(p => [p, 0]),
            ['Kelly Day', 0],
            ['Training', 0],
            ['Other', 0],
          ])
        };
      }
      const emp = map[row.employee_email];
      if (row.source === 'approved_leave') {
        emp.leave_days++;
        return;
      }
      emp.total_hours += row.hours;
      if (row.is_overtime) emp.overtime_hours += row.hours;
      if (row.shift_type in emp.counts) emp.counts[row.shift_type]++;
    });
    return Object.values(map).sort((a, b) => a.employee_name.localeCompare(b.employee_name));
  }, [exportData, platoonKey]);

  const downloadCSV = (type) => {
    let csv = '';
    if (type === 'detail') {
      csv = 'Employee Name,Employee Email,Date,Shift Type,Station,Role,Hours,Is Overtime,Source,Notes\n';
      exportData.forEach(r => {
        csv += [r.employee_name, r.employee_email, r.date, r.shift_type, r.station, r.role, r.hours, r.is_overtime, r.source, r.notes]
          .map(csvCell).join(',') + '\n';
      });
    } else {
      // Columns follow the department's platoons, so a 24/72 shows an A through D column.
      const header = [
        'Employee Name', 'Employee Email', 'Total Hours', 'Overtime Hours', 'Approved Leave Days',
        ...platoons.map(p => `${p}-Shift Days`),
        'Kelly Days', 'Training Days', 'Other Days',
      ];
      csv = header.join(',') + '\n';
      employeeSummary.forEach(emp => {
        const c = emp.counts;
        csv += [
          emp.employee_name, emp.employee_email, emp.total_hours, emp.overtime_hours, emp.leave_days,
          ...platoons.map(p => c[p] ?? 0),
          c['Kelly Day'], c.Training, c.Other,
        ].map(csvCell).join(',') + '\n';
      });
    }
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = type === 'detail'
      ? `payroll-detail-${startDate}-to-${endDate}.csv`
      : `payroll-summary-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <h3 className="text-white font-semibold text-base mb-1 flex items-center gap-2">
          <FileText className="w-4 h-4 text-indigo-400" />
          Payroll Export
        </h3>
        <p className="text-slate-400 text-xs mb-4">
          Combines scheduled rotation shifts and manual overrides. Each 24-hour shift day = 24 hrs.
          Approved leave and traded-away shifts are excluded from paid hours.
        </p>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="space-y-1">
            <Label className="text-xs">Start Date</Label>
            <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">End Date</Label>
            <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
          </div>
        </div>

        {startDate && endDate && startDate > endDate && (
          <p className="text-amber-400 text-xs mb-3">End date must be on or after the start date.</p>
        )}

        {isLoading && (
          <p className="text-slate-400 text-xs flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />Loading shifts for this period…
          </p>
        )}

        {!isLoading && exportData.length > 0 && (
          <div className="flex gap-2">
            <Button onClick={() => downloadCSV('summary')} className="flex-1 bg-indigo-600 hover:bg-indigo-700 h-9 text-xs">
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Summary CSV
            </Button>
            <Button onClick={() => downloadCSV('detail')} variant="outline" className="flex-1 border-slate-600 text-slate-300 hover:bg-slate-700 h-9 text-xs">
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Detail CSV
            </Button>
          </div>
        )}
      </GlassCard>

      {rangeValid && !isLoading && exportData.length === 0 && (
        <GlassCard className="p-4">
          <p className="text-slate-400 text-sm text-center py-4">No shift data found for selected range.</p>
        </GlassCard>
      )}

      {exportData.length > 0 && (
        <GlassCard className="p-4">
          <h4 className="text-white font-semibold text-sm mb-3">
            Preview — {employeeSummary.length} employees · {exportData.length} shift-days
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-300">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="text-left py-2 pr-4 text-slate-400 font-medium">Employee</th>
                  <th className="text-right py-2 pr-3 text-slate-400 font-medium">Total Hrs</th>
                  <th className="text-right py-2 pr-3 text-slate-400 font-medium">OT Hrs</th>
                  <th className="text-right py-2 pr-3 text-orange-400 font-medium">Leave</th>
                  <th className="text-right py-2 pr-3 text-blue-400 font-medium">A</th>
                  <th className="text-right py-2 pr-3 text-red-400 font-medium">B</th>
                  <th className="text-right py-2 pr-3 text-green-400 font-medium">C</th>
                  <th className="text-right py-2 text-purple-400 font-medium">Kelly</th>
                </tr>
              </thead>
              <tbody>
                {employeeSummary.map(emp => (
                  <tr key={emp.employee_email} className="border-b border-slate-800/60">
                    <td className="py-2 pr-4 text-white">{emp.employee_name}</td>
                    <td className="text-right py-2 pr-3 text-emerald-400 font-semibold">{emp.total_hours}</td>
                    <td className="text-right py-2 pr-3 text-amber-400">{emp.overtime_hours > 0 ? emp.overtime_hours : '—'}</td>
                    <td className="text-right py-2 pr-3 text-orange-400">{emp.leave_days > 0 ? emp.leave_days : '—'}</td>
                    <td className="text-right py-2 pr-3 text-blue-400">{emp.counts.A || '—'}</td>
                    <td className="text-right py-2 pr-3 text-red-400">{emp.counts.B || '—'}</td>
                    <td className="text-right py-2 pr-3 text-green-400">{emp.counts.C || '—'}</td>
                    <td className="text-right py-2 text-purple-400">{emp.counts['Kelly Day'] || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}
    </div>
  );
}