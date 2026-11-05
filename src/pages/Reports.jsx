import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { FileText, Calendar, Download, Filter, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import ReportGenerator from '../components/reports/ReportGenerator';
import { fetchAll } from '@/utils/fetchAll';

export default function Reports() {
  const [currentUser, setCurrentUser] = useState(null);
  const [timeRange, setTimeRange] = useState('week');
  const [category, setCategory] = useState('all');
  const [dateRange, setDateRange] = useState({ start: null, end: null });

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  useEffect(() => {
    const now = new Date();
    switch (timeRange) {
      case 'today':
        setDateRange({ start: new Date(now.setHours(0, 0, 0, 0)), end: new Date() });
        break;
      case 'week':
        setDateRange({ start: startOfWeek(now), end: endOfWeek(now) });
        break;
      case 'month':
        setDateRange({ start: startOfMonth(now), end: endOfMonth(now) });
        break;
      case 'custom':
        break;
      default:
        setDateRange({ start: subDays(now, 7), end: now });
    }
  }, [timeRange]);

  const { data: logs = [] } = useQuery({
    queryKey: ['report-logs', dateRange],
    queryFn: async () => {
      if (!dateRange.start) return [];
      const allLogs = await fetchAll(base44.entities.ChecklistLog, {}, { sort: '-created_date', maxRows: 5000 });
      return allLogs.filter(log => {
        const logDate = new Date(log.created_date);
        return logDate >= dateRange.start && logDate <= dateRange.end;
      });
    },
    enabled: !!dateRange.start
  });

  const { data: sections = [] } = useQuery({
    queryKey: ['checklist-sections'],
    queryFn: () => base44.entities.ChecklistSection.filter({ is_active: true })
  });

  const { data: items = [] } = useQuery({
    queryKey: ['checklist-items'],
    queryFn: () => base44.entities.ChecklistItem.filter({ is_active: true })
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['report-alerts', dateRange],
    queryFn: async () => {
      if (!dateRange.start) return [];
      const allAlerts = await fetchAll(base44.entities.ChecklistAlert, {}, { sort: '-created_date', maxRows: 3000 });
      return allAlerts.filter(alert => {
        const alertDate = new Date(alert.created_date);
        return alertDate >= dateRange.start && alertDate <= dateRange.end;
      });
    },
    enabled: !!dateRange.start
  });

  // Filter by category
  const filteredLogs = category === 'all' 
    ? logs 
    : logs.filter(log => {
        const section = sections.find(s => s.id === log.section_id);
        return section?.category === category;
      });

  const filteredAlerts = category === 'all'
    ? alerts
    : alerts.filter(alert => {
        const section = sections.find(s => s.id === alert.section_id);
        return section?.category === category;
      });

  // Calculate stats
  const totalChecks = filteredLogs.length;
  const passedChecks = filteredLogs.filter(l => l.status === 'pass').length;
  const failedChecks = filteredLogs.filter(l => l.status === 'fail').length;
  const needsAttention = filteredLogs.filter(l => l.status === 'needs_attention').length;
  const completionRate = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0;
  const pendingAlerts = filteredAlerts.filter(a => a.resolution_status === 'pending').length;
  const resolvedAlerts = filteredAlerts.filter(a => a.resolution_status === 'resolved').length;

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <PageContainer>
        <PageHeader
          title="Reports"
          subtitle="Access restricted"
          icon={FileText}
        />
        <ContentContainer>
          <GlassCard className="p-8 text-center">
            <p className="text-slate-400">Admin access required to view reports</p>
          </GlassCard>
        </ContentContainer>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Inspection Reports"
        subtitle="Generate and download comprehensive inspection reports"
        icon={FileText}
        iconColor="bg-gradient-to-br from-purple-500 to-pink-600"
        iconGlow="bg-purple-500/40"
      />

      <ContentContainer maxWidth="7xl">
        {/* Filters */}
        <GlassCard className="p-6 mb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-slate-400" />
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger className="w-40 bg-slate-700 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-slate-400" />
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-40 bg-slate-700 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="Station">Station</SelectItem>
                  <SelectItem value="Apparatus">Apparatus</SelectItem>
                  <SelectItem value="Equipment">Equipment</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {dateRange.start && (
              <div className="text-sm text-slate-400 ml-auto">
                {format(dateRange.start, 'MMM d')} - {format(dateRange.end, 'MMM d, yyyy')}
              </div>
            )}
          </div>
        </GlassCard>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">Total Inspections</p>
                <p className="text-3xl font-bold text-white mt-1">{totalChecks}</p>
              </div>
              <CheckCircle className="w-10 h-10 text-blue-400 opacity-50" />
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">Completion Rate</p>
                <p className="text-3xl font-bold text-white mt-1">{completionRate}%</p>
              </div>
              <TrendingUp className="w-10 h-10 text-green-400 opacity-50" />
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">Issues Found</p>
                <p className="text-3xl font-bold text-white mt-1">{failedChecks + needsAttention}</p>
              </div>
              <AlertCircle className="w-10 h-10 text-amber-400 opacity-50" />
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">Pending Alerts</p>
                <p className="text-3xl font-bold text-white mt-1">{pendingAlerts}</p>
              </div>
              <AlertCircle className="w-10 h-10 text-red-400 opacity-50" />
            </div>
          </GlassCard>
        </div>

        {/* Report Details */}
        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          <GlassCard className="p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <div className="w-1 h-5 bg-gradient-to-b from-blue-500 to-indigo-600 rounded-full" />
              Status Breakdown
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Passed</span>
                <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 font-semibold">
                  {passedChecks}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Needs Attention</span>
                <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 font-semibold">
                  {needsAttention}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Failed</span>
                <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 font-semibold">
                  {failedChecks}
                </span>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <div className="w-1 h-5 bg-gradient-to-b from-purple-500 to-pink-600 rounded-full" />
              Alert Status
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Pending</span>
                <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 font-semibold">
                  {pendingAlerts}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">In Progress</span>
                <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-400 font-semibold">
                  {filteredAlerts.filter(a => a.resolution_status === 'in_progress').length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Resolved</span>
                <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 font-semibold">
                  {resolvedAlerts}
                </span>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Report Generator */}
        <ReportGenerator
          logs={filteredLogs}
          alerts={filteredAlerts}
          sections={sections}
          items={items}
          dateRange={dateRange}
          category={category}
          stats={{
            totalChecks,
            passedChecks,
            failedChecks,
            needsAttention,
            completionRate,
            pendingAlerts,
            resolvedAlerts
          }}
        />
      </ContentContainer>
    </PageContainer>
  );
}