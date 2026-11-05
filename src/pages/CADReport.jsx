import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Clock, Siren, Activity, Gauge, RefreshCw, AlertTriangle, Download, FileSpreadsheet, FileText, FileType } from 'lucide-react';
import { STATUS_STYLES, STATUS_ORDER, ON_CALL_STATUSES, formatDuration } from '@/components/home/cadConstants';
import { getCurrentTourStart, getShiftForDate, SHIFT_COLORS } from '@/utils/shiftUtils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { exportCADReportCSV, exportCADReportPDF, exportCADReportWord } from '@/utils/cadReportExport';
import { useRotationConfig } from '@/hooks/useRotationConfig';

const STATUS_COLORS = {};
STATUS_ORDER.forEach(s => { STATUS_COLORS[s] = STATUS_STYLES[s]?.hex || '#64748b'; });

function fmtMin(min) {
  if (min == null || isNaN(min)) return '--';
  return formatDuration(min);
}
function hoursTick(min) {
  if (!min) return '0h';
  return `${Math.round((min / 60) * 10) / 10}h`;
}
function dayLabel(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString([], { weekday: 'short', month: 'numeric', day: 'numeric' });
}
function responseTone(min) {
  if (min == null) return 'text-slate-400';
  if (min <= 5) return 'text-green-400';
  if (min <= 9) return 'text-amber-400';
  return 'text-red-400';
}

function StatCard({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-white/10 bg-gradient-to-br from-slate-900/80 to-slate-900/30 p-3 sm:p-4">
      <div className="flex items-center justify-between mb-2">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${tone || 'bg-slate-700/50'}`}>
          <Icon className="w-4 h-4 text-slate-100" />
        </div>
      </div>
      <p className="text-xl sm:text-2xl font-bold text-white leading-tight">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">{label}</p>
      {sub && <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function Card({ title, right, children, className = '' }) {
  return (
    <div className={`rounded-xl border border-white/10 bg-slate-900/50 p-3 sm:p-4 ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-white font-semibold text-sm">{title}</h2>
        {right}
      </div>
      {children}
    </div>
  );
}

function ChartSkeleton({ h = 'h-64' }) {
  return (
    <div className={`${h} flex items-center justify-center`}>
      <div className="w-6 h-6 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
    </div>
  );
}

const RANGES = [
  { id: 'tour', label: 'Tour' },
  { id: '24h', label: '24h' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
];

export default function CADReport() {
  const queryClient = useQueryClient();
  const [range, setRange] = useState('tour');
  const [stationFilter, setStationFilter] = useState('all');
  const [unitFilter, setUnitFilter] = useState('all');
  const rotation = useRotationConfig();
  const now = useMemo(() => new Date(), []);
  const rangeMeta = useMemo(() => {
    if (range === 'tour') {
      const start = getCurrentTourStart(now);
      return { since: start, label: 'Current Tour', shift: getShiftForDate(start) };
    }
    if (range === '24h') return { since: new Date(now.getTime() - 24 * 3600000), label: 'Last 24 hours' };
    if (range === '30d') return { since: new Date(now.getTime() - 30 * 86400000), label: 'Last 30 days' };
    return { since: new Date(now.getTime() - 7 * 86400000), label: 'Last 7 days' };
  }, [range, now, rotation]);

  const { data: stations = [] } = useQuery({
    queryKey: ['stations-active'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }),
    staleTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-active'],
    queryFn: () => base44.entities.Apparatus.filter({ is_active: true }),
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const stationOptions = useMemo(() => [...stations].sort((a, b) => (a.number || 0) - (b.number || 0)), [stations]);
  const unitOptions = useMemo(() => apparatus.filter(a => stationFilter === 'all' || a.station_id === stationFilter), [apparatus, stationFilter]);
  const stationName = useMemo(() => (id) => stations.find(s => s.id === id)?.name || 'Unassigned', [stations]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['cad-report', range, stationFilter, unitFilter],
    queryFn: async () => (await base44.functions.invoke('getCADReport', {
      since: rangeMeta.since.toISOString(),
      station_id: stationFilter === 'all' ? undefined : stationFilter,
      unit_id: unitFilter === 'all' ? undefined : unitFilter,
    })).data,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const exportCtx = useMemo(() => ({
    generatedAt: new Date().toLocaleString(),
    rangeLabel: rangeMeta.label,
    shift: rangeMeta.shift,
    stationLabel: stationFilter === 'all' ? 'All Stations' : (stations.find(s => s.id === stationFilter)?.name || '—'),
    unitLabel: unitFilter === 'all' ? 'All Units' : unitFilter,
    stationName,
  }), [rangeMeta, stationFilter, unitFilter, stations, stationName]);

  const unitChart = useMemo(() => {
    if (!data?.units) return [];
    return data.units
      .map(u => ({ unit: u.unit_name, ...u.status_breakdown }))
      .sort((a, b) => (b.On_Scene || 0) - (a.On_Scene || 0));
  }, [data]);

  const dailyChart = useMemo(() => {
    if (!data?.daily) return [];
    return data.daily.map(d => ({ date: dayLabel(d.date), ...d.statuses }));
  }, [data]);

  const busiest = useMemo(() => {
    if (!data?.units) return null;
    return [...data.units].sort((a, b) => (b.on_call_minutes || 0) - (a.on_call_minutes || 0))[0];
  }, [data]);

  const distribution = useMemo(() => {
    const totals = data?.status_totals || {};
    const total = Object.values(totals).reduce((a, b) => a + (b || 0), 0);
    const segs = STATUS_ORDER
      .map(s => ({ status: s, min: totals[s] || 0, hex: STATUS_COLORS[s] }))
      .filter(s => s.min > 0)
      .sort((a, b) => b.min - a.min);
    return { segs, total };
  }, [data]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-0.5 rounded-lg bg-slate-800/60 border border-white/10 gap-0.5">
            {RANGES.map(r => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  range === r.id ? 'bg-red-500/20 text-red-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {rangeMeta.shift && (
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${SHIFT_COLORS[rangeMeta.shift]}`} title={`Current tour: ${rangeMeta.shift} shift`}>
              {rangeMeta.shift} Shift
            </span>
          )}
          <span className="text-[11px] text-slate-500">
            {rangeMeta.label}{range === 'tour' ? ` · ${rangeMeta.since.toLocaleDateString([], { month: 'short', day: 'numeric' })}` : ''}
          </span>
          {data?.source === 'sample' && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-300">
              <AlertTriangle className="w-3 h-3" /> Sample
            </span>
          )}
        </div>
        <button
          onClick={() => queryClient.invalidateQueries({ queryKey: ['cad-report'] })}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/60 border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 transition-colors text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Filters & Export */}
      <div className="flex items-center gap-2 flex-wrap">
        <Select value={stationFilter} onValueChange={(v) => { setStationFilter(v); setUnitFilter('all'); }}>
          <SelectTrigger className="h-8 w-[160px] text-xs bg-slate-800/60 border-slate-700 text-slate-200">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700 text-white max-h-60">
            <SelectItem value="all">All Stations</SelectItem>
            {stationOptions.map(s => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={unitFilter} onValueChange={setUnitFilter}>
          <SelectTrigger className="h-8 w-[160px] text-xs bg-slate-800/60 border-slate-700 text-slate-200">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700 text-white max-h-60">
            <SelectItem value="all">All Units</SelectItem>
            {unitOptions.map(a => (
              <SelectItem key={a.id} value={a.unit_id}>{a.unit_id}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1.5 border-slate-700 bg-slate-800/60 text-slate-200 hover:text-white" disabled={!data?.units?.length}>
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700 text-slate-200">
              <DropdownMenuItem onClick={() => exportCADReportCSV(data, exportCtx)} className="gap-2 cursor-pointer">
                <FileSpreadsheet className="w-4 h-4 text-green-400" /> Excel (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportCADReportPDF(data, exportCtx)} className="gap-2 cursor-pointer">
                <FileText className="w-4 h-4 text-red-400" /> PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportCADReportWord(data, exportCtx)} className="gap-2 cursor-pointer">
                <FileType className="w-4 h-4 text-sky-400" /> Word
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {data?.source === 'sample' && (
        <div className="text-[11px] text-amber-300/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
          Real history accumulates automatically once the CAD feed is connected and logging begins.
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Clock} label="Avg Response" value={fmtMin(data?.overall?.avg_response_time)} sub="Dispatch → On Scene" tone="bg-red-500/20" />
        <StatCard icon={Siren} label="Total Calls" value={data?.overall?.total_calls ?? '--'} sub="dispatches this week" tone="bg-amber-500/20" />
        <StatCard icon={Activity} label="On-Call Hours" value={data?.overall?.total_on_call_minutes ? hoursTick(data.overall.total_on_call_minutes) : '--'} sub="time spent on calls" tone="bg-orange-500/20" />
        <StatCard icon={Gauge} label="Busiest Unit" value={busiest?.unit_name || '--'} sub={busiest ? `${fmtMin(busiest.on_call_minutes)} · ${busiest.call_count} runs` : ''} tone="bg-sky-500/20" />
      </div>

      {/* Status distribution */}
      <Card title="Status Distribution" right={<span className="text-[11px] text-slate-500">{distribution.total ? hoursTick(distribution.total) : '--'} total</span>}>
        {isLoading ? (
          <ChartSkeleton h="h-12" />
        ) : distribution.segs.length === 0 ? (
          <p className="text-slate-500 text-center py-4 text-sm">No activity recorded yet.</p>
        ) : (
          <>
            <div className="flex h-3 w-full rounded-full overflow-hidden bg-slate-800">
              {distribution.segs.map(s => (
                <div
                  key={s.status}
                  style={{ width: `${(s.min / distribution.total) * 100}%`, background: s.hex }}
                  className="h-full"
                  title={`${s.status}: ${fmtMin(s.min)}`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
              {distribution.segs.map(s => (
                <div key={s.status} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.hex }} />
                  <span className="text-[11px] text-slate-300">{s.status}</span>
                  <span className="text-[11px] text-slate-500">{fmtMin(s.min)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Per-unit stacked chart */}
      <Card title="Time at Each Status by Unit">
        {isLoading ? (
          <ChartSkeleton />
        ) : unitChart.length === 0 ? (
          <p className="text-slate-500 text-center py-12 text-sm">No activity recorded yet.</p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={unitChart} margin={{ top: 4, right: 8, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="unit" tick={{ fill: '#94a3b8', fontSize: 11 }} angle={-20} textAnchor="end" height={50} interval={0} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={hoursTick} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: '#e2e8f0' }}
                  formatter={(v) => [fmtMin(v), '']}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {STATUS_ORDER.map(s => (
                  <Bar key={s} dataKey={s} stackId="a" fill={STATUS_COLORS[s]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Daily chart */}
      <Card title="Daily Activity by Status">
        {isLoading ? (
          <ChartSkeleton h="h-56" />
        ) : dailyChart.length === 0 ? (
          <p className="text-slate-500 text-center py-12 text-sm">No daily activity recorded yet.</p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyChart} margin={{ top: 4, right: 8, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={hoursTick} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: '#e2e8f0' }}
                  formatter={(v) => [fmtMin(v), '']}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {STATUS_ORDER.map(s => (
                  <Bar key={s} dataKey={s} stackId="a" fill={STATUS_COLORS[s]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Per-unit table */}
      <Card title="Per-Unit Breakdown">
        <div className="overflow-x-auto -mx-3 sm:-mx-4 px-3 sm:px-4">
          <table className="w-full text-xs min-w-[680px]">
            <thead>
              <tr className="text-slate-400 text-left border-b border-white/10">
                <th className="py-2 pr-3 font-medium">Unit</th>
                <th className="py-2 px-3 font-medium text-right">Runs</th>
                <th className="py-2 px-3 font-medium text-right">Avg Response</th>
                <th className="py-2 px-3 font-medium text-right">On-Call</th>
                {STATUS_ORDER.map(s => (
                  <th key={s} className="py-2 px-2 font-medium whitespace-nowrap text-right" title={s}>
                    <span className="inline-flex items-center gap-1 justify-end">
                      <span className="w-2 h-2 rounded-sm" style={{ background: STATUS_COLORS[s] }} />
                      {s}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.units?.map(u => (
                <tr key={u.unit_id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="py-2 pr-3 text-white font-medium">{u.unit_name}</td>
                  <td className="py-2 px-3 text-slate-300 text-right">{u.call_count}</td>
                  <td className={`py-2 px-3 text-right font-medium ${responseTone(u.response_time_avg)}`}>{fmtMin(u.response_time_avg)}</td>
                  <td className="py-2 px-3 text-slate-300 text-right">{fmtMin(u.on_call_minutes)}</td>
                  {STATUS_ORDER.map(s => (
                    <td key={s} className="py-2 px-2 text-slate-400 text-right">
                      {u.status_breakdown?.[s] ? fmtMin(u.status_breakdown[s]) : '—'}
                    </td>
                  ))}
                </tr>
              ))}
              {(!data?.units || data.units.length === 0) && (
                <tr><td colSpan={4 + STATUS_ORDER.length} className="py-6 text-center text-slate-500">No data</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}