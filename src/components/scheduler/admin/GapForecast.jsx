import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Calendar } from 'lucide-react';
import { computeOpenShifts } from '../../../utils/openShifts';
import { parseDateOnly } from '../../../utils/dateUtils';
import { getStationName, ROLE_ABBR } from '../../../constants/scheduler';

export default function GapForecast({ shifts, stations, apparatus, timeOffRequests, onCreateCallback }) {
  const gaps = useMemo(() => computeOpenShifts({ shifts, stations, apparatus, timeOffRequests, days: 14 }), [shifts, stations, apparatus, timeOffRequests]);
  const byDate = useMemo(() => {
    const map = {};
    gaps.forEach(g => { (map[g.date] = map[g.date] || []).push(g); });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [gaps]);

  if (gaps.length === 0) {
    return (
      <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-2">
          <Calendar className="w-4 h-4 text-blue-400" />14-Day Gap Forecast
        </h3>
        <p className="text-xs text-slate-500 text-center py-4">No coverage gaps forecasted ✓</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
      <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
        <Calendar className="w-4 h-4 text-blue-400" />
        14-Day Gap Forecast
        <span className="text-xs text-slate-500 font-normal">({gaps.length} gaps)</span>
      </h3>
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {byDate.map(([date, dayGaps]) => (
          <div key={date} className="flex items-start gap-3 p-2 rounded-lg bg-slate-900/40">
            <div className="text-center min-w-[48px]">
              <p className="text-[10px] text-slate-500 uppercase">{format(parseDateOnly(date), 'EEE')}</p>
              <p className="text-sm font-bold text-white">{format(parseDateOnly(date), 'MMM d')}</p>
            </div>
            <div className="flex-1 space-y-1">
              {dayGaps.map(g => (
                <div key={g.id} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                    <span className="text-slate-300">{getStationName(stations, g.station)}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-400">{ROLE_ABBR[g.role] || g.role}</span>
                  </div>
                  {onCreateCallback && (
                    <button onClick={() => onCreateCallback(g)} className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 whitespace-nowrap">+ Callback</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}