import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, TrendingUp, Clock, Users, CheckCircle, AlertTriangle, Calendar } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, subMonths, differenceInDays } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchAll } from '@/utils/fetchAll';

export default function Analytics() {
  const [timeRange, setTimeRange] = useState('month');
  const [selectedStation, setSelectedStation] = useState('all');

  const getDateRange = () => {
    const now = new Date();
    switch (timeRange) {
      case 'week':
        return { start: startOfWeek(now), end: endOfWeek(now) };
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'quarter':
        return { start: subMonths(startOfMonth(now), 3), end: endOfMonth(now) };
      default:
        return { start: startOfMonth(now), end: endOfMonth(now) };
    }
  };

  const { start: dateStart, end: dateEnd } = getDateRange();

  // Fetch all relevant data
  const { data: shifts = [] } = useQuery({
    queryKey: ['analytics-shifts', dateStart, dateEnd],
    queryFn: () => fetchAll(base44.entities.EmployeeShift, {}, { sort: '-start_date' }),
    select: (data) => data.filter(s => {
      const shiftDate = new Date(s.start_date);
      return shiftDate >= dateStart && shiftDate <= dateEnd;
    })
  });

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['analytics-timeoff', dateStart, dateEnd],
    queryFn: () => fetchAll(base44.entities.TimeOffRequest, {}, { sort: '-created_date' }),
    select: (data) => data.filter(r => {
      const requestDate = new Date(r.start_date);
      return requestDate >= dateStart && requestDate <= dateEnd;
    })
  });

  const { data: overtimeAssignments = [] } = useQuery({
    queryKey: ['analytics-overtime', dateStart, dateEnd],
    queryFn: () => fetchAll(base44.entities.OvertimeAssignment, {}, { sort: '-shift_date' }),
    select: (data) => data.filter(o => {
      const overtimeDate = new Date(o.shift_date);
      return overtimeDate >= dateStart && overtimeDate <= dateEnd;
    })
  });

  const { data: chores = [] } = useQuery({
    queryKey: ['analytics-chores', dateStart, dateEnd],
    queryFn: () => fetchAll(base44.entities.ChoreAssignment, {}, { sort: '-due_date' }),
    select: (data) => data.filter(c => {
      const choreDate = new Date(c.due_date);
      return choreDate >= dateStart && choreDate <= dateEnd;
    })
  });

  const { data: equipment = [] } = useQuery({
    queryKey: ['analytics-equipment'],
    queryFn: () => base44.entities.EquipmentStatus.list('-updated_date', 200)
  });

  const { data: checklistLogs = [] } = useQuery({
    queryKey: ['analytics-checklist', dateStart, dateEnd],
    queryFn: () => base44.entities.ChecklistLog.list('-created_date', 1000),
    select: (data) => data.filter(log => {
      const logDate = new Date(log.created_date);
      return logDate >= dateStart && logDate <= dateEnd;
    })
  });

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number')
  });

  // Calculate metrics
  const filteredShifts = selectedStation === 'all' ? shifts : shifts.filter(s => s.station === selectedStation);
  
  const totalShifts = filteredShifts.length;
  const overtimeShifts = filteredShifts.filter(s => s.is_overtime).length;
  const totalOvertimeHours = overtimeAssignments.reduce((sum, o) => sum + (o.hours || 0), 0);
  
  const timeOffStats = {
    total: timeOffRequests.length,
    approved: timeOffRequests.filter(r => r.status === 'approved').length,
    denied: timeOffRequests.filter(r => r.status === 'denied').length,
    pending: timeOffRequests.filter(r => r.status === 'pending').length
  };

  const choreStats = {
    total: chores.length,
    completed: chores.filter(c => c.status === 'completed').length,
    overdue: chores.filter(c => c.status === 'overdue').length,
    completionRate: chores.length > 0 ? Math.round((chores.filter(c => c.status === 'completed').length / chores.length) * 100) : 0
  };

  const equipmentStats = {
    inService: equipment.filter(e => e.status === 'in_service').length,
    outOfService: equipment.filter(e => e.status === 'out_of_service').length,
    maintenance: equipment.filter(e => e.status === 'maintenance').length,
    overdueChecks: equipment.filter(e => e.next_check_due && new Date(e.next_check_due) < new Date()).length
  };

  const checklistStats = {
    total: checklistLogs.length,
    passed: checklistLogs.filter(l => l.status === 'pass').length,
    failed: checklistLogs.filter(l => l.status === 'fail').length,
    needsAttention: checklistLogs.filter(l => l.status === 'needs_attention').length
  };

  // Chart data
  const shiftsByStation = stations.map(station => ({
    name: `Station ${station.number}`,
    shifts: shifts.filter(s => s.station === station.id).length,
    overtime: shifts.filter(s => s.station === station.id && s.is_overtime).length
  }));

  const overtimeByReason = Object.entries(
    overtimeAssignments.reduce((acc, o) => {
      acc[o.reason || 'other'] = (acc[o.reason || 'other'] || 0) + 1;
      return acc;
    }, {})
  ).map(([reason, count]) => ({
    name: reason.replace('_', ' '),
    value: count
  }));

  const timeOffByType = Object.entries(
    timeOffRequests.reduce((acc, r) => {
      acc[r.leave_type] = (acc[r.leave_type] || 0) + 1;
      return acc;
    }, {})
  ).map(([type, count]) => ({
    name: type,
    value: count
  }));

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <PageContainer>
      <PageHeader
        title="Analytics & Reports"
        subtitle="Comprehensive insights into scheduling, checks, and operations"
        icon={BarChart3}
        iconColor="bg-gradient-to-br from-purple-500 to-pink-600"
        iconGlow="bg-purple-500/40"
      />

      <ContentContainer maxWidth="7xl">
        {/* Filters */}
        <div className="flex gap-3 mb-6 flex-wrap">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-36 bg-slate-900/40 border-white/10 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-slate-700">
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">Last 3 Months</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedStation} onValueChange={setSelectedStation}>
            <SelectTrigger className="w-36 bg-slate-900/40 border-white/10 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-slate-700">
              <SelectItem value="all">All Stations</SelectItem>
              {stations.map(station => (
                <SelectItem key={station.id} value={station.id}>Station {station.number}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tabs defaultValue="scheduling" className="space-y-6">
          <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 grid grid-cols-2 sm:grid-cols-4 gap-1">
            <TabsTrigger value="scheduling" className="text-xs">Scheduling</TabsTrigger>
            <TabsTrigger value="timeoff" className="text-xs">Time Off</TabsTrigger>
            <TabsTrigger value="checks" className="text-xs">Checks</TabsTrigger>
            <TabsTrigger value="equipment" className="text-xs">Equipment</TabsTrigger>
          </TabsList>

          {/* Scheduling Analytics */}
          <TabsContent value="scheduling" className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{totalShifts}</p>
                    <p className="text-xs text-slate-400">Total Shifts</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{overtimeShifts}</p>
                    <p className="text-xs text-slate-400">Overtime Shifts</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{totalOvertimeHours}h</p>
                    <p className="text-xs text-slate-400">Overtime Hours</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                    <Users className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{stations.length}</p>
                    <p className="text-xs text-slate-400">Active Stations</p>
                  </div>
                </div>
              </GlassCard>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <GlassCard className="p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Shifts by Station</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={shiftsByStation}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="name" stroke="#94a3b8" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
                    <Legend />
                    <Bar dataKey="shifts" fill="#3b82f6" name="Regular" />
                    <Bar dataKey="overtime" fill="#f59e0b" name="Overtime" />
                  </BarChart>
                </ResponsiveContainer>
              </GlassCard>

              <GlassCard className="p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Overtime by Reason</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie data={overtimeByReason} cx="50%" cy="50%" labelLine={false} label={(entry) => entry.name} outerRadius={80} fill="#8884d8" dataKey="value">
                      {overtimeByReason.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </GlassCard>
            </div>
          </TabsContent>

          {/* Time Off Analytics */}
          <TabsContent value="timeoff" className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{timeOffStats.total}</p>
                    <p className="text-xs text-slate-400">Total Requests</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{timeOffStats.approved}</p>
                    <p className="text-xs text-slate-400">Approved</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{timeOffStats.denied}</p>
                    <p className="text-xs text-slate-400">Denied</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{timeOffStats.pending}</p>
                    <p className="text-xs text-slate-400">Pending</p>
                  </div>
                </div>
              </GlassCard>
            </div>

            <GlassCard className="p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Time Off by Type</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={timeOffByType} cx="50%" cy="50%" labelLine={false} label={(entry) => entry.name} outerRadius={80} fill="#8884d8" dataKey="value">
                    {timeOffByType.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            </GlassCard>
          </TabsContent>

          {/* Checks Analytics */}
          <TabsContent value="checks" className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{checklistStats.total}</p>
                    <p className="text-xs text-slate-400">Total Checks</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{checklistStats.passed}</p>
                    <p className="text-xs text-slate-400">Passed</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{checklistStats.failed}</p>
                    <p className="text-xs text-slate-400">Failed</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{choreStats.completionRate}%</p>
                    <p className="text-xs text-slate-400">Chore Completion</p>
                  </div>
                </div>
              </GlassCard>
            </div>
          </TabsContent>

          {/* Equipment Analytics */}
          <TabsContent value="equipment" className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{equipmentStats.inService}</p>
                    <p className="text-xs text-slate-400">In Service</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{equipmentStats.outOfService}</p>
                    <p className="text-xs text-slate-400">Out of Service</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{equipmentStats.maintenance}</p>
                    <p className="text-xs text-slate-400">Maintenance</p>
                  </div>
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{equipmentStats.overdueChecks}</p>
                    <p className="text-xs text-slate-400">Overdue Checks</p>
                  </div>
                </div>
              </GlassCard>
            </div>
          </TabsContent>
        </Tabs>
      </ContentContainer>
    </PageContainer>
  );
}