import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, FileText, Download, Calendar, Filter } from 'lucide-react';
import { format, subDays } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

export default function ReportGenerator({ stationId }) {
  const [dateRange, setDateRange] = useState('7');
  const [selectedApparatus, setSelectedApparatus] = useState('all');

  const startDate = format(subDays(new Date(), parseInt(dateRange)), 'yyyy-MM-dd');

  const { data: completions = [] } = useQuery({
    queryKey: ['check-completions-report', stationId, startDate],
    queryFn: async () => {
      const allCompletions = await base44.entities.CheckCompletion.filter({ 
        station_id: stationId 
      }, '-completed_date');
      return allCompletions.filter(c => c.check_date >= startDate);
    }
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['check-documents-report', stationId],
    queryFn: () => base44.entities.CheckDocument.filter({ station_id: stationId }, '-upload_date')
  });

  const { data: apparatuses = [] } = useQuery({
    queryKey: ['apparatus-status-report', stationId],
    queryFn: () => base44.entities.ApparatusStatus.filter({ station_id: stationId })
  });

  const { data: apparatusDocuments = [] } = useQuery({
    queryKey: ['apparatus-documents-report'],
    queryFn: () => base44.entities.ApparatusDocument.list('-upload_date', 500)
  });

  const alerts = completions.filter(c => c.status === 'alert' || c.status === 'fail');
  const filteredAlerts = selectedApparatus === 'all' 
    ? alerts 
    : alerts; // Would need to join with line items to filter by apparatus

  const generateReport = () => {
    const reportData = {
      station: stationId,
      dateRange: `${startDate} to ${format(new Date(), 'yyyy-MM-dd')}`,
      totalChecks: completions.length,
      alerts: alerts.length,
      documents: documents.length,
      alertDetails: filteredAlerts.map(a => ({
        date: a.check_date,
        completedBy: a.completed_by,
        status: a.status,
        notes: a.notes
      }))
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `department-checks-report-${format(new Date(), 'yyyy-MM-dd')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <h3 className="text-lg font-bold text-white mb-4">Report Generator</h3>
        
        <div className="grid sm:grid-cols-2 gap-4 mb-4">
          <div>
            <Label className="text-sm text-slate-400 mb-2">Date Range</Label>
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-700">
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="14">Last 14 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-sm text-slate-400 mb-2">Apparatus Filter</Label>
            <Select value={selectedApparatus} onValueChange={setSelectedApparatus}>
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-900 border-slate-700">
                <SelectItem value="all">All Apparatus</SelectItem>
                {apparatuses.map(a => (
                  <SelectItem key={a.id} value={a.apparatus_name}>
                    {a.apparatus_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          onClick={generateReport}
          className="w-full bg-gradient-to-r from-emerald-500 to-teal-600"
        >
          <Download className="w-4 h-4 mr-2" />
          Generate Report
        </Button>
      </GlassCard>

      {/* Summary Stats */}
      <div className="grid sm:grid-cols-3 gap-4">
        <GlassCard className="p-4">
          <div className="text-center">
            <div className="text-3xl font-bold text-white mb-1">{completions.length}</div>
            <div className="text-sm text-slate-400">Total Checks</div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-center">
            <div className="text-3xl font-bold text-amber-400 mb-1">{alerts.length}</div>
            <div className="text-sm text-slate-400">Alerts & Failures</div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="text-center">
            <div className="text-3xl font-bold text-emerald-400 mb-1">{documents.length}</div>
            <div className="text-sm text-slate-400">Documents</div>
          </div>
        </GlassCard>
      </div>

      {/* Alert Details */}
      <GlassCard className="p-4">
        <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          Recent Alerts & Failures
        </h4>
        
        <div className="space-y-2">
          {filteredAlerts.slice(0, 10).map(alert => {
            const docs = documents.filter(d => d.completion_id === alert.id);
            return (
              <div key={alert.id} className="bg-slate-800/30 rounded-lg p-3 border border-slate-700/50">
                <div className="flex items-start justify-between mb-2">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    alert.status === 'fail' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {alert.status}
                  </span>
                  <span className="text-xs text-slate-500">
                    {format(new Date(alert.completed_date), 'MMM d, h:mm a')}
                  </span>
                </div>
                {alert.notes && (
                  <p className="text-sm text-slate-300 mb-2">{alert.notes}</p>
                )}
                <div className="text-xs text-slate-500">
                  Checked by: {alert.completed_by}
                </div>
                {docs.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700/30">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <FileText className="w-3 h-3" />
                      {docs.length} document(s) attached
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}