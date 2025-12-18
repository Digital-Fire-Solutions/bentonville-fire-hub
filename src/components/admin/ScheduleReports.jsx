import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { 
  BarChart3, Download, Calendar, Clock, Users, 
  TrendingUp, FileSpreadsheet, Filter
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion } from 'framer-motion';
import { format, startOfMonth, endOfMonth, subMonths, differenceInHours, parseISO } from 'date-fns';
import { toast } from 'sonner';

function ReportCard({ icon: Icon, title, value, subtitle, color }) {
  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      className="bg-slate-900/50 border border-slate-700/50 rounded-xl p-4"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-400 text-sm mb-1">{title}</p>
          <p className={`text-3xl font-bold ${color}`}>{value}</p>
          {subtitle && <p className="text-slate-500 text-xs mt-1">{subtitle}</p>}
        </div>
        <div className={`w-12 h-12 rounded-xl ${color.replace('text-', 'bg-')}/20 flex items-center justify-center`}>
          <Icon className={`w-6 h-6 ${color}`} />
        </div>
      </div>
    </motion.div>
  );
}

export default function ScheduleReports() {
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [selectedUser, setSelectedUser] = useState('all');
  const [employeeFilter, setEmployeeFilter] = useState('');

  const monthStart = startOfMonth(parseISO(selectedMonth + '-01'));
  const monthEnd = endOfMonth(parseISO(selectedMonth + '-01'));

  const { data: users = [] } = useQuery({
    queryKey: ['users-reports'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['shifts-reports', selectedMonth],
    queryFn: async () => {
      const allShifts = await base44.entities.EmployeeShift.list();
      return allShifts.filter(shift => {
        const shiftDate = parseISO(shift.start_date);
        return shiftDate >= monthStart && shiftDate <= monthEnd;
      });
    }
  });

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['timeoff-reports', selectedMonth],
    queryFn: async () => {
      const allRequests = await base44.entities.TimeOffRequest.list();
      return allRequests.filter(req => {
        const reqDate = parseISO(req.start_date);
        return reqDate >= monthStart && reqDate <= monthEnd && req.status === 'approved';
      });
    }
  });

  const { data: leaveBalances = [] } = useQuery({
    queryKey: ['leave-balances-reports'],
    queryFn: () => base44.entities.LeaveBalance.list()
  });

  // Calculate metrics
  const filteredShifts = selectedUser === 'all' 
    ? shifts 
    : shifts.filter(s => s.employee_email === selectedUser);

  const filteredTimeOff = selectedUser === 'all'
    ? timeOffRequests
    : timeOffRequests.filter(r => r.employee_email === selectedUser);

  const totalHoursWorked = filteredShifts.reduce((sum, shift) => {
    if (shift.start_time && shift.end_time) {
      const start = parseISO(`${shift.start_date}T${shift.start_time}`);
      const end = parseISO(`${shift.end_date}T${shift.end_time}`);
      return sum + Math.abs(differenceInHours(end, start));
    }
    return sum + 24; // Default 24h shift
  }, 0);

  const overtimeHours = filteredShifts.filter(s => s.is_overtime).reduce((sum, shift) => {
    if (shift.start_time && shift.end_time) {
      const start = parseISO(`${shift.start_date}T${shift.start_time}`);
      const end = parseISO(`${shift.end_date}T${shift.end_time}`);
      return sum + Math.abs(differenceInHours(end, start));
    }
    return sum + 24;
  }, 0);

  const vacationHoursUsed = filteredTimeOff
    .filter(r => r.leave_type === 'vacation')
    .reduce((sum, r) => sum + (r.hours_requested || 0), 0);

  const sickHoursUsed = filteredTimeOff
    .filter(r => r.leave_type === 'sick')
    .reduce((sum, r) => sum + (r.hours_requested || 0), 0);

  const personalHoursUsed = filteredTimeOff
    .filter(r => r.leave_type === 'personal')
    .reduce((sum, r) => sum + (r.hours_requested || 0), 0);

  const fmlaHoursUsed = filteredTimeOff
    .filter(r => r.leave_type === 'fmla')
    .reduce((sum, r) => sum + (r.hours_requested || 0), 0);

  // Generate months dropdown
  const months = [];
  for (let i = 0; i < 12; i++) {
    const date = subMonths(new Date(), i);
    months.push({
      value: format(date, 'yyyy-MM'),
      label: format(date, 'MMMM yyyy')
    });
  }

  const exportToCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    
    if (selectedUser === 'all') {
      // Summary by employee
      csvContent += "Employee,Email,Total Hours,Overtime Hours,Vacation Used,Sick Used,Personal Used,FMLA Used\n";
      
      users.forEach(user => {
        const userShifts = shifts.filter(s => s.employee_email === user.email);
        const userTimeOff = timeOffRequests.filter(r => r.employee_email === user.email);
        
        const hours = userShifts.reduce((sum, shift) => {
          if (shift.start_time && shift.end_time) {
            const start = parseISO(`${shift.start_date}T${shift.start_time}`);
            const end = parseISO(`${shift.end_date}T${shift.end_time}`);
            return sum + Math.abs(differenceInHours(end, start));
          }
          return sum + 24;
        }, 0);
        
        const ot = userShifts.filter(s => s.is_overtime).reduce((sum, shift) => {
          if (shift.start_time && shift.end_time) {
            const start = parseISO(`${shift.start_date}T${shift.start_time}`);
            const end = parseISO(`${shift.end_date}T${shift.end_time}`);
            return sum + Math.abs(differenceInHours(end, start));
          }
          return sum + 24;
        }, 0);
        
        const vac = userTimeOff.filter(r => r.leave_type === 'vacation').reduce((s, r) => s + (r.hours_requested || 0), 0);
        const sick = userTimeOff.filter(r => r.leave_type === 'sick').reduce((s, r) => s + (r.hours_requested || 0), 0);
        const pers = userTimeOff.filter(r => r.leave_type === 'personal').reduce((s, r) => s + (r.hours_requested || 0), 0);
        const fmla = userTimeOff.filter(r => r.leave_type === 'fmla').reduce((s, r) => s + (r.hours_requested || 0), 0);
        
        csvContent += `${user.full_name || 'No name'},${user.email},${hours},${ot},${vac},${sick},${pers},${fmla}\n`;
      });
    } else {
      // Detailed report for selected user
      const user = users.find(u => u.email === selectedUser);
      csvContent += `Report for ${user?.full_name || user?.email}\n`;
      csvContent += `Month: ${months.find(m => m.value === selectedMonth)?.label}\n\n`;
      csvContent += "Date,Type,Description,Hours\n";
      
      filteredShifts.forEach(shift => {
        const hours = shift.start_time && shift.end_time 
          ? Math.abs(differenceInHours(
              parseISO(`${shift.end_date}T${shift.end_time}`),
              parseISO(`${shift.start_date}T${shift.start_time}`)
            ))
          : 24;
        csvContent += `${shift.start_date},Shift,${shift.shift_type}${shift.is_overtime ? ' (OT)' : ''},${hours}\n`;
      });
      
      filteredTimeOff.forEach(req => {
        csvContent += `${req.start_date},Time Off,${req.leave_type},${req.hours_requested}\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `schedule_report_${selectedMonth}_${selectedUser === 'all' ? 'all' : 'individual'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.success('Report exported successfully');
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-48 bg-slate-700/50 border-slate-600/50 text-white">
            <Calendar className="w-4 h-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            {months.map(month => (
              <SelectItem key={month.value} value={month.value}>
                {month.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedUser} onValueChange={setSelectedUser}>
          <SelectTrigger className="w-48 bg-slate-700/50 border-slate-600/50 text-white">
            <Users className="w-4 h-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Employees</SelectItem>
            {users.map(user => (
              <SelectItem key={user.id} value={user.email}>
                {user.full_name || user.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          onClick={exportToCSV}
          className="ml-auto bg-green-600 hover:bg-green-700"
        >
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Metrics Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <ReportCard
          icon={TrendingUp}
          title="Overtime Hours"
          value={overtimeHours.toLocaleString()}
          subtitle={`${filteredShifts.filter(s => s.is_overtime).length} OT shifts`}
          color="text-purple-400"
        />
        <ReportCard
          icon={Calendar}
          title="Vacation Used"
          value={vacationHoursUsed.toLocaleString()}
          subtitle="hours"
          color="text-green-400"
        />
        <ReportCard
          icon={FileSpreadsheet}
          title="Sick Time Used"
          value={sickHoursUsed.toLocaleString()}
          subtitle="hours"
          color="text-red-400"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <ReportCard
          icon={Calendar}
          title="Personal Time Used"
          value={personalHoursUsed.toLocaleString()}
          subtitle="hours"
          color="text-orange-400"
        />
        <ReportCard
          icon={FileSpreadsheet}
          title="FMLA Hours Used"
          value={fmlaHoursUsed.toLocaleString()}
          subtitle="hours"
          color="text-cyan-400"
        />
      </div>

      {/* Employee Summary Table */}
      {selectedUser === 'all' && (
        <div className="bg-slate-900/50 border border-slate-700/50 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-700/50 flex items-center justify-between gap-4">
            <h4 className="text-white font-semibold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-400" />
              Employee Summary
            </h4>
            <div className="flex items-center gap-2 flex-1 max-w-xs">
              <Filter className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Filter employees..."
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                className="flex-1 bg-slate-700/50 border border-slate-600/50 text-white placeholder:text-slate-500 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-800/50">
                <tr>
                  <th className="text-left text-slate-400 text-sm font-medium p-3">Employee</th>
                  <th className="text-right text-slate-400 text-sm font-medium p-3">Total Hours</th>
                  <th className="text-right text-slate-400 text-sm font-medium p-3">OT Hours</th>
                  <th className="text-right text-slate-400 text-sm font-medium p-3">Vacation</th>
                  <th className="text-right text-slate-400 text-sm font-medium p-3">Sick</th>
                </tr>
              </thead>
              <tbody>
                {users.filter(user => {
                  if (!employeeFilter) return true;
                  const searchTerm = employeeFilter.toLowerCase();
                  return (user.full_name?.toLowerCase().includes(searchTerm) || 
                          user.email.toLowerCase().includes(searchTerm));
                }).map(user => {
                  const userShifts = shifts.filter(s => s.employee_email === user.email);
                  const userTimeOff = timeOffRequests.filter(r => r.employee_email === user.email);
                  
                  const hours = userShifts.reduce((sum, shift) => {
                    if (shift.start_time && shift.end_time) {
                      const start = parseISO(`${shift.start_date}T${shift.start_time}`);
                      const end = parseISO(`${shift.end_date}T${shift.end_time}`);
                      return sum + Math.abs(differenceInHours(end, start));
                    }
                    return sum + 24;
                  }, 0);
                  
                  const ot = userShifts.filter(s => s.is_overtime).reduce((sum, shift) => {
                    if (shift.start_time && shift.end_time) {
                      const start = parseISO(`${shift.start_date}T${shift.start_time}`);
                      const end = parseISO(`${shift.end_date}T${shift.end_time}`);
                      return sum + Math.abs(differenceInHours(end, start));
                    }
                    return sum + 24;
                  }, 0);
                  
                  const vac = userTimeOff.filter(r => r.leave_type === 'vacation').reduce((s, r) => s + (r.hours_requested || 0), 0);
                  const sick = userTimeOff.filter(r => r.leave_type === 'sick').reduce((s, r) => s + (r.hours_requested || 0), 0);
                  
                  return (
                    <tr key={user.id} className="border-t border-slate-700/50 hover:bg-slate-800/30">
                      <td className="p-3 text-white">{user.full_name || user.email}</td>
                      <td className="p-3 text-right text-blue-400 font-medium">{hours}</td>
                      <td className="p-3 text-right text-purple-400 font-medium">{ot}</td>
                      <td className="p-3 text-right text-green-400 font-medium">{vac}</td>
                      <td className="p-3 text-right text-red-400 font-medium">{sick}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}