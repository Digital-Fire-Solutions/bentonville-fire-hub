import React, { useState, useMemo } from 'react';
import { format, eachDayOfInterval } from 'date-fns';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import GlassCard from '@/components/ui/GlassCard';

// Mirrors the same anchor used in EmployeeScheduler
function getShiftForDate(date) {
  const baseDate = new Date(2025, 11, 10);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  const daysDiff = Math.round((checkDate - baseDate) / (1000 * 60 * 60 * 24));
  const cycleDay = ((daysDiff % 6) + 6) % 6;
  if (cycleDay === 0 || cycleDay === 1) return 'C';
  if (cycleDay === 2 || cycleDay === 3) return 'A';
  return 'B';
}

function calcHours(startTime, endTime) {
  if (!startTime || !endTime) return 24;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff <= 0) diff += 24 * 60;
  return Math.round((diff / 60) * 100) / 100;
}

export default function PayrollExport({ users, stations, manualShifts }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const stationMap = useMemo(() => {
    const map = {};
    stations.forEach(s => { map[s.id] = `Station ${s.number}`; });
    return map;
  }, [stations]);

  const exportData = useMemo(() => {
    if (!startDate || !endDate) return [];
    const start = new Date(startDate + 'T00:00:00');
    const end = new Date(endDate + 'T00:00:00');
    if (start > end) return [];

    const days = eachDayOfInterval({ start, end });

    const manualMap = new Map();
    manualShifts.forEach(s => {
      const key = `${s.employee_email}-${s.start_date}`;
      manualMap.set(key, s);
    });

    const activeUsers = users.filter(u =>
      u.assigned_shift && u.assigned_station && u.assigned_role &&
      u.is_active !== false &&
      !u.email?.toLowerCase().includes('test') &&
      !(u.full_name || '').toLowerCase().includes('test')
    );

    const rows = [];

    // Auto-generated shifts
    days.forEach(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      const shiftType = getShiftForDate(day);
      activeUsers.forEach(user => {
        if (user.assigned_shift !== shiftType) return;
        if (manualMap.has(`${user.email}-${dateStr}`)) return;
        rows.push({
          employee_name: user.full_name || user.email,
          employee_email: user.email,
          date: dateStr,
          shift_type: shiftType,
          station: stationMap[user.assigned_station] || user.assigned_station || '',
          role: user.assigned_role,
          hours: 24,
          is_overtime: false,
          source: 'scheduled',
          notes: ''
        });
      });
    });

    // Manual shifts overlapping the range
    manualShifts.forEach(shift => {
      const shiftStart = new Date(shift.start_date + 'T00:00:00');
      const shiftEnd = new Date(shift.end_date + 'T00:00:00');
      const rangeStart = new Date(startDate + 'T00:00:00');
      const rangeEnd = new Date(endDate + 'T00:00:00');
      const overlapStart = shiftStart < rangeStart ? rangeStart : shiftStart;
      const overlapEnd = shiftEnd > rangeEnd ? rangeEnd : shiftEnd;
      if (overlapStart > overlapEnd) return;

      const overlapDays = eachDayOfInterval({ start: overlapStart, end: overlapEnd });
      const hoursPerDay = calcHours(shift.start_time, shift.end_time);
      overlapDays.forEach(day => {
        rows.push({
          employee_name: shift.employee_name,
          employee_email: shift.employee_email,
          date: format(day, 'yyyy-MM-dd'),
          shift_type: shift.shift_type,
          station: stationMap[shift.station] || shift.station || '',
          role: shift.role || '',
          hours: hoursPerDay,
          is_overtime: shift.is_overtime || false,
          source: 'manual',
          notes: shift.notes || ''
        });
      });
    });

    return rows.sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : a.employee_name.localeCompare(b.employee_name)
    );
  }, [startDate, endDate, users, manualShifts, stationMap]);

  const employeeSummary = useMemo(() => {
    const map = {};
    exportData.forEach(row => {
      if (!map[row.employee_email]) {
        map[row.employee_email] = {
          employee_name: row.employee_name,
          employee_email: row.employee_email,
          total_hours: 0,
          overtime_hours: 0,
          counts: { A: 0, B: 0, C: 0, 'Kelly Day': 0, Training: 0, Other: 0 }
        };
      }
      map[row.employee_email].total_hours += row.hours;
      if (row.is_overtime) map[row.employee_email].overtime_hours += row.hours;
      if (row.shift_type in map[row.employee_email].counts) {
        map[row.employee_email].counts[row.shift_type]++;
      }
    });
    return Object.values(map).sort((a, b) => a.employee_name.localeCompare(b.employee_name));
  }, [exportData]);

  const downloadCSV = (type) => {
    let csv = '';
    if (type === 'detail') {
      csv = 'Employee Name,Employee Email,Date,Shift Type,Station,Role,Hours,Is Overtime,Source,Notes\n';
      exportData.forEach(r => {
        csv += `"${r.employee_name}","${r.employee_email}","${r.date}","${r.shift_type}","${r.station}","${r.role}","${r.hours}","${r.is_overtime}","${r.source}","${r.notes}"\n`;
      });
    } else {
      csv = 'Employee Name,Employee Email,Total Hours,Overtime Hours,A-Shift Days,B-Shift Days,C-Shift Days,Kelly Days,Training Days,Other Days\n';
      employeeSummary.forEach(emp => {
        const c = emp.counts;
        csv += `"${emp.employee_name}","${emp.employee_email}","${emp.total_hours}","${emp.overtime_hours}","${c.A}","${c.B}","${c.C}","${c['Kelly Day']}","${c.Training}","${c.Other}"\n`;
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

        {exportData.length > 0 && (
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

      {startDate && endDate && exportData.length === 0 && (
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