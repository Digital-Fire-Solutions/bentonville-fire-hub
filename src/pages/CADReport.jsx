import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Clock, Siren, Activity, Gauge, BarChart3 } from 'lucide-react';
import { STATUS_STYLES, STATUS_ORDER, ON_CALL_STATUSES, formatDuration } from '@/components/home/cadConstants';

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

function StatCard({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3 sm:p-4">
      <div className="flex items-center gap-2 mb-1">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${tone || 'bg-slate-700/50'}`}>
          <Icon className="w-3.5 h-3.5 text-slate-200" />
        </div>
        <p className="text-[10px] uppercase tracking-wider text-slate-400">{label}</p>
      </div>
      <p className="text-xl sm:text-2xl font-bold text-white leading-tight">{value}</p>
      {sub && <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function CADReport() {
  const { data, isLoading } = useQuery({
    queryKey: ['cad-report'],
    queryFn: async () => (await base44.functions.invoke('getCADReport')).data,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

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

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center">
          <BarChart3 className="w-5 h-5 text-red-400" />
        </div>
        <div>
          <h1 className="text-white font-bold text-lg sm:text-xl leading-tight">CAD Activity Report</h1>
          <p className="text-xs text-slate-400">Response times & unit status activity · last 7 days</p>
        </div>
      </div>

      {data?.source === 'sample' && (
        <div className="text-[11px] text-amber-300/80 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
          Sample data — real history accumulates automatically once the CAD feed is connected and logging begins.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={Clock}
          label="Avg Response Time"
          value={fmtMin(data?.overall?.avg_response_time)}
          sub="Dispatch → On Scene (enroute avg)"
          tone="bg-red-500/20"
        />
        <StatCard
          icon={Siren}
          label="Total Calls"
          value={data?.overall?.total_calls ?? '--'}
          sub="dispatches this week"
          tone="bg-amber-500/20"
        />
        <StatCard
          icon={Activity}
          label="On-Call Hours"
          value={data?.overall?.total_on_call_minutes ? hoursTick(data.overall.total_on_call_minutes) : '--'}
          sub="time spent on calls"
          tone="bg-orange-500/20"
        />
        <StatCard
          icon={Gauge}
          label="Busiest Unit"
          value={busiest?.unit_name || '--'}
          sub={busiest ? `${fmtMin(busiest.on_call_minutes)} on calls · ${busiest.call_count} runs` : ''}
          tone="bg-sky-500/20"
        />
      </div>

      <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3 sm:p-4">
        <h2 className="text-white font-semibold text-sm mb-3">Time at Each Status by Unit</h2>
        {isLoading ? (
          <div className="h-72 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
          </div>
        ) : unitChart.length === 0 ? (
          <p className="text-slate-500 text-center py-12 text-sm">No activity recorded yet.</p>
        ) : (
          <div className="h-80 w-full">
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
                  <Bar key={s} dataKey={s} stackId="a" fill={STATUS_COLORS[s]} radius={[0, 0, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3 sm:p-4">
        <h2 className="text-white font-semibold text-sm mb-3">Daily Activity by Status</h2>
        {isLoading ? (
          <div className="h-64 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
          </div>
        ) : dailyChart.length === 0 ? (
          <p className="text-slate-500 text-center py-12 text-sm">No daily activity recorded yet.</p>
        ) : (
          <div className="h-64 w-full">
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
      </div>

      <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3 sm:p-4 overflow-x-auto">
        <h2 className="text-white font-semibold text-sm mb-3">Per-Unit Breakdown</h2>
        <table className="w-full text-xs min-w-[640px]">
          <thead>
            <tr className="text-slate-400 text-left border-b border-white/10">
              <th className="py-2 pr-3 font-medium">Unit</th>
              <th className="py-2 px-3 font-medium">Runs</th>
              <th className="py-2 px-3 font-medium">Avg Response</th>
              <th className="py-2 px-3 font-medium">On-Call Time</th>
              {STATUS_ORDER.map(s => (
                <th key={s} className="py-2 px-2 font-medium whitespace-nowrap" title={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.units?.map(u => (
              <tr key={u.unit_id} className="border-b border-white/5 hover:bg-white/5">
                <td className="py-2 pr-3 text-white font-medium">{u.unit_name}</td>
                <td className="py-2 px-3 text-slate-300">{u.call_count}</td>
                <td className="py-2 px-3 text-slate-300">{fmtMin(u.response_time_avg)}</td>
                <td className="py-2 px-3 text-slate-300">{fmtMin(u.on_call_minutes)}</td>
                {STATUS_ORDER.map(s => (
                  <td key={s} className="py-2 px-2 text-slate-400">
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
    </div>
  );
}