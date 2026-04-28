import React, { useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { format, subDays, startOfWeek } from 'date-fns';
import { CheckCircle2, AlertTriangle, XCircle, Clock, BarChart2 } from 'lucide-react';
import GlassCard from '../ui/GlassCard';

// Returns the 48-hour cycle start date string for today
function getCurrentCycleStart() {
  const baseDate = new Date('2025-12-10T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysDiff = Math.floor((today - baseDate) / (1000 * 60 * 60 * 24));
  const cycleDay = ((daysDiff % 6) + 6) % 6;
  let daysToStart;
  if (cycleDay < 2) daysToStart = cycleDay;
  else if (cycleDay < 4) daysToStart = cycleDay - 2;
  else daysToStart = cycleDay - 4;
  const cycleStart = new Date(today);
  cycleStart.setDate(cycleStart.getDate() - daysToStart);
  return format(cycleStart, 'yyyy-MM-dd');
}

export default function CheckComplianceDashboard({ stations }) {
  const cycleStart = getCurrentCycleStart();
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: allCategories = [] } = useQuery({
    queryKey: ['check-categories-compliance'],
    queryFn: () => base44.entities.CheckCategory.filter({ is_active: true }, 'order'),
    staleTime: 2 * 60 * 1000,
  });

  const { data: allLineItems = [] } = useQuery({
    queryKey: ['check-line-items-compliance'],
    queryFn: () => base44.entities.CheckLineItem.filter({ is_active: true }),
    staleTime: 2 * 60 * 1000,
  });

  const { data: recentLogs = [] } = useQuery({
    queryKey: ['check-logs-compliance', cycleStart],
    queryFn: async () => {
      const logs = await base44.entities.CheckLog.list('-check_date', 500);
      return logs.filter(l => l.check_date >= cycleStart);
    },
    staleTime: 60 * 1000,
    refetchInterval: 60000,
  });

  const { data: weekLogs = [] } = useQuery({
    queryKey: ['check-logs-week', weekStart],
    queryFn: async () => {
      const logs = await base44.entities.CheckLog.list('-check_date', 1000);
      return logs.filter(l => l.check_date >= weekStart);
    },
    staleTime: 2 * 60 * 1000,
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['checklist-alerts'],
    queryFn: () => base44.entities.ChecklistAlert.filter({ resolution_status: 'pending' }),
    staleTime: 60 * 1000,
  });

  // Per-station compliance for current cycle
  const stationCompliance = useMemo(() => {
    return stations.map(station => {
      const stationCategories = allCategories.filter(c => c.station_id === station.id);
      const stationLineItems = allLineItems.filter(li =>
        stationCategories.some(c => c.id === li.category_id)
      );
      const checkedCount = recentLogs.filter(log =>
        stationLineItems.some(li => li.id === log.line_item_id)
      ).length;
      const failCount = recentLogs.filter(log =>
        stationLineItems.some(li => li.id === log.line_item_id) && log.status === 'fail'
      ).length;
      const alertCount = recentLogs.filter(log =>
        stationLineItems.some(li => li.id === log.line_item_id) && log.status === 'alert'
      ).length;
      const total = stationLineItems.length;
      const pct = total > 0 ? Math.round((checkedCount / total) * 100) : 0;

      // Per-apparatus breakdown
      const apparatusRows = stationCategories.map(cat => {
        const catItems = allLineItems.filter(li => li.category_id === cat.id);
        const catLogs = recentLogs.filter(log => catItems.some(li => li.id === log.line_item_id));
        const catPct = catItems.length > 0 ? Math.round((catLogs.length / catItems.length) * 100) : 0;
        const catFails = catLogs.filter(l => l.status === 'fail').length;
        const catAlerts = catLogs.filter(l => l.status === 'alert').length;
        const lastChecked = catLogs.length > 0
          ? catLogs.sort((a, b) => b.check_date > a.check_date ? 1 : -1)[0]
          : null;
        return { cat, catItems, catLogs, catPct, catFails, catAlerts, lastChecked };
      });

      return { station, stationCategories, total, checkedCount, failCount, alertCount, pct, apparatusRows };
    });
  }, [stations, allCategories, allLineItems, recentLogs]);

  const totalApparatus = allCategories.length;
  const fullyChecked = stationCompliance.reduce((sum, s) =>
    sum + s.apparatusRows.filter(r => r.catPct === 100).length, 0);
  const totalFails = alerts.length;
  const notChecked = stationCompliance.reduce((sum, s) =>
    sum + s.apparatusRows.filter(r => r.catPct === 0).length, 0);

  return (
    <div className="space-y-6">
      <GlassCard className="p-5 bg-gradient-to-br from-teal-500/10 to-cyan-500/10 border-teal-500/20">
        <div className="flex items-center gap-3 mb-4">
          <BarChart2 className="w-7 h-7 text-teal-400" />
          <div>
            <h2 className="text-xl font-bold text-white">Check Compliance Report</h2>
            <p className="text-slate-400 text-sm">Current shift cycle — started {cycleStart}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: CheckCircle2, color: 'text-green-400 bg-green-500/15', label: 'Fully Checked', value: fullyChecked },
            { icon: Clock, color: 'text-slate-400 bg-slate-500/15', label: 'Not Started', value: notChecked },
            { icon: AlertTriangle, color: 'text-amber-400 bg-amber-500/15', label: 'Open Alerts', value: totalFails },
            { icon: BarChart2, color: 'text-teal-400 bg-teal-500/15', label: 'Total Units', value: totalApparatus },
          ].map(({ icon: Icon, color, label, value }) => (
            <div key={label} className="bg-slate-800/50 rounded-xl p-3 flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-lg font-bold text-white">{value}</p>
                <p className="text-xs text-slate-400">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      {stationCompliance.map(({ station, pct, failCount, alertCount, total, checkedCount, apparatusRows }) => (
        <GlassCard key={station.id} className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-lg ${station.color || 'bg-blue-600'} flex items-center justify-center text-white text-sm font-bold`}>
                {station.number}
              </div>
              <div>
                <h3 className="text-white font-semibold">{station.name || `Station ${station.number}`}</h3>
                <p className="text-xs text-slate-400">{checkedCount}/{total} items checked</p>
              </div>
            </div>
            <div className="text-right">
              <span className={`text-2xl font-bold ${pct === 100 ? 'text-green-400' : pct > 50 ? 'text-yellow-400' : 'text-red-400'}`}>{pct}%</span>
              {(failCount > 0 || alertCount > 0) && (
                <p className="text-xs text-red-400">{failCount} fail{failCount !== 1 ? 's' : ''} · {alertCount} alert{alertCount !== 1 ? 's' : ''}</p>
              )}
            </div>
          </div>

          {/* Progress bar */}
          <div className="h-2 bg-slate-700 rounded-full overflow-hidden mb-4">
            <div
              className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-500' : pct > 50 ? 'bg-yellow-500' : 'bg-red-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Per-apparatus rows */}
          <div className="space-y-2">
            {apparatusRows.length === 0 && (
              <p className="text-slate-500 text-sm">No apparatus configured for this station.</p>
            )}
            {apparatusRows.map(({ cat, catItems, catPct, catFails, catAlerts, lastChecked }) => (
              <div key={cat.id} className={`flex items-center justify-between p-2.5 rounded-lg border text-sm ${
                catPct === 100 ? 'bg-green-500/5 border-green-500/20' :
                catPct === 0 ? 'bg-slate-800/50 border-slate-700/50' :
                'bg-yellow-500/5 border-yellow-500/20'
              }`}>
                <div className="flex items-center gap-2 min-w-0">
                  {catPct === 100
                    ? <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                    : catPct === 0
                    ? <XCircle className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    : <Clock className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                  }
                  <span className={`font-medium truncate ${catPct === 0 ? 'text-slate-400' : 'text-white'}`}>{cat.name}</span>
                  {(catFails > 0 || catAlerts > 0) && (
                    <span className="text-xs text-red-400 flex-shrink-0 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />{catFails + catAlerts}
                    </span>
                  )}
                </div>
                <div className="text-right flex-shrink-0 ml-3">
                  <span className={`text-xs font-semibold ${catPct === 100 ? 'text-green-400' : catPct === 0 ? 'text-slate-500' : 'text-yellow-400'}`}>
                    {catPct}%
                  </span>
                  {lastChecked && (
                    <p className="text-[10px] text-slate-500">{lastChecked.checked_by?.split(' ')[0]}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      ))}

      {/* Open alerts section */}
      {alerts.length > 0 && (
        <GlassCard className="p-5 border-red-500/20 bg-red-500/5">
          <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            Open Unresolved Failures ({alerts.length})
          </h3>
          <div className="space-y-2">
            {alerts.map(alert => (
              <div key={alert.id} className="flex items-start justify-between p-3 bg-slate-800/50 rounded-lg border border-red-500/20 text-sm">
                <div>
                  <p className="text-white font-medium">{alert.notes || 'Item failed inspection'}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Reported by {alert.checked_by_name} · {alert.created_date ? format(new Date(alert.created_date), 'MMM d, h:mm a') : ''}</p>
                </div>
                <span className="text-xs px-2 py-1 rounded bg-red-500/20 text-red-300 ml-2 flex-shrink-0">Pending</span>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
}