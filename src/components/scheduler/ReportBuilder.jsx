import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Download, Play } from 'lucide-react';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

const DATA_SOURCES = [
  { value: 'shifts', label: 'Employee Shifts', fields: ['employee_name', 'shift_type', 'station', 'role', 'start_date', 'end_date', 'is_overtime', 'status', 'hours'] },
  { value: 'time_off', label: 'Time-Off Requests', fields: ['employee_name', 'leave_type', 'start_date', 'end_date', 'hours_requested', 'status', 'reason', 'reviewed_by'] },
  { value: 'swaps', label: 'Shift Swaps', fields: ['requesting_employee_name', 'target_employee_name', 'my_shift_start_date', 'their_shift_start_date', 'status', 'reason', 'hours_requested'] },
  { value: 'overtime', label: 'Overtime Assignments', fields: ['employee_name', 'shift_date', 'shift_type', 'station', 'role', 'hours', 'reason', 'status'] },
  { value: 'callbacks', label: 'Callback Requests', fields: ['shift_date', 'shift_type', 'station', 'role', 'reason', 'priority', 'status', 'assigned_to', 'hours'] },
];

export default function ReportBuilder({ stations, users }) {
  const [form, setForm] = useState({
    data_source: 'shifts',
    start_date: '',
    end_date: '',
    station: '',
    employee_email: '',
    status: '',
  });
  const [results, setResults] = useState(null);

  const currentSource = DATA_SOURCES.find(s => s.value === form.data_source);

  const runMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke('runScheduleReport', { data_source: data.data_source, filters: data }),
    onSuccess: (res) => {
      setResults(res.data);
      toast.success(`${res.data.count} records found`);
    },
    onError: (e) => toast.error(e?.response?.data?.error || 'Report failed'),
  });

  const exportCSV = () => {
    if (!results?.records?.length) return;
    const headers = currentSource.fields;
    const rows = results.records.map(r => headers.map(h => {
      const val = r[h];
      if (val === null || val === undefined) return '';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    }).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${form.data_source}_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported');
  };

  return (
    <div className="space-y-4">
      <GlassCard className="p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/20 flex items-center justify-center">
            <FileText className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h3 className="text-white font-semibold text-sm">Custom Report Builder</h3>
            <p className="text-slate-400 text-xs">Query scheduling data and export to CSV</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1 col-span-2">
            <Label className="text-xs text-slate-300">Data Source</Label>
            <Select value={form.data_source} onValueChange={v => { setForm({ ...form, data_source: v, station: '', employee_email: '', status: '' }); setResults(null); }}>
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {DATA_SOURCES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Start Date</Label>
            <Input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">End Date</Label>
            <Input type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Station</Label>
            <Select value={form.station} onValueChange={v => setForm({ ...form, station: v })}>
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white"><SelectValue placeholder="All stations" /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                <SelectItem value={null}>All stations</SelectItem>
                {stations?.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Employee</Label>
            <Select value={form.employee_email} onValueChange={v => setForm({ ...form, employee_email: v })}>
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white"><SelectValue placeholder="All employees" /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                <SelectItem value={null}>All employees</SelectItem>
                {users?.filter(u => u.is_active !== false).map(u => <SelectItem key={u.email} value={u.email}>{u.full_name || u.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <Button
            size="sm"
            onClick={() => runMutation.mutate(form)}
            disabled={runMutation.isPending}
            className="bg-gradient-to-r from-cyan-500 to-blue-600 text-xs"
          >
            <Play className="w-3.5 h-3.5 mr-1.5" />
            {runMutation.isPending ? 'Running...' : 'Run Report'}
          </Button>
          {results?.records?.length > 0 && (
            <Button size="sm" variant="outline" onClick={exportCSV} className="border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/10 text-xs">
              <Download className="w-3.5 h-3.5 mr-1.5" />
              Export CSV
            </Button>
          )}
        </div>
      </GlassCard>

      {results && (
        <GlassCard className="p-0 overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-700/50 bg-slate-800/30 flex items-center justify-between">
            <span className="text-slate-300 text-xs font-medium">{results.count} records</span>
          </div>
          {results.records.length === 0 ? (
            <p className="text-slate-400 text-center text-sm py-8">No records match these filters.</p>
          ) : (
            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-900">
                  <tr className="border-b border-slate-700/50">
                    {currentSource.fields.map(f => (
                      <th key={f} className="text-left p-2 text-slate-400 font-medium whitespace-nowrap">{f.replace(/_/g, ' ')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.records.slice(0, 200).map((r, i) => (
                    <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      {currentSource.fields.map(f => (
                        <td key={f} className="p-2 text-slate-300 whitespace-nowrap">{r[f] ?? '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {results.records.length > 200 && (
                <p className="text-slate-500 text-xs text-center py-2">Showing first 200 of {results.records.length} — export CSV for all.</p>
              )}
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}