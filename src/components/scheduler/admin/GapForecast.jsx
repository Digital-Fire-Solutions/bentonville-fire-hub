import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Calendar, CalendarClock } from 'lucide-react';
import { computeOpenShifts } from '../../../utils/openShifts';
import { parseDateOnly } from '../../../utils/dateUtils';
import { getStationName, ROLE_ABBR } from '../../../constants/scheduler';
import usePlatoonOptions from '../../../hooks/usePlatoonOptions';

const FILTER_TONES = {
  slate: 'bg-slate-500/30 text-white border-slate-400/50',
  blue: 'bg-blue-500/25 text-blue-200 border-blue-400/50',
  red: 'bg-red-500/25 text-red-200 border-red-400/50',
  green: 'bg-green-500/25 text-green-200 border-green-400/50',
  orange: 'bg-orange-500/25 text-orange-200 border-orange-400/50',
  cyan: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50',
  pink: 'bg-pink-500/25 text-pink-200 border-pink-400/50',
};
const PLATOON_TONES = { A: 'blue', B: 'red', C: 'green', D: 'orange', E: 'cyan', F: 'pink' };
const PLATOON_TEXT = { A: 'text-blue-400', B: 'text-red-400', C: 'text-green-400', D: 'text-orange-400', E: 'text-cyan-400', F: 'text-pink-400' };

export default function GapForecast({ shifts, stations, apparatus, timeOffRequests, onCreateCallback, onOpenStaffing, currentUser }) {
  const [shiftFilter, setShiftFilter] = useState(currentUser?.assigned_shift || 'all');
  const { platoons } = usePlatoonOptions();
  const platoonKey = platoons.join('');

  const gaps = useMemo(() => computeOpenShifts({ shifts, stations, apparatus, timeOffRequests, days: 14 }), [shifts, stations, apparatus, timeOffRequests]);

  // One filter per platoon the department actually runs.
  const shiftFilters = useMemo(() => [
    { id: 'all', label: 'All', tone: 'slate' },
    ...platoons.map(p => ({ id: p, label: p, tone: PLATOON_TONES[p] || 'slate' })),
  ], [platoonKey]);

  const counts = useMemo(() => {
    const c = { all: gaps.length };
    platoons.forEach(p => { c[p] = gaps.filter(g => g.type === p).length; });
    return c;
  }, [gaps, platoonKey]);

  const filteredGaps = useMemo(() => {
    if (shiftFilter === 'all') return gaps;
    return gaps.filter(g => g.type === shiftFilter);
  }, [gaps, shiftFilter]);

  const byDate = useMemo(() => {
    const map = {};
    filteredGaps.forEach(g => { (map[g.date] = map[g.date] || []).push(g); });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredGaps]);

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-400" />
          14-Day Gap Forecast
        </h3>
        <div className="flex gap-1">
          {shiftFilters.map(s => (
            <button
              key={s.id}
              onClick={() => setShiftFilter(s.id)}
              className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                shiftFilter === s.id
                  ? FILTER_TONES[s.tone] || FILTER_TONES.slate
                  : 'bg-slate-700/30 text-slate-400 border-transparent hover:text-white'
              }`}
            >
              {s.label}{counts[s.id] > 0 ? ` (${counts[s.id]})` : ''}
            </button>
          ))}
        </div>
      </div>

      {filteredGaps.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-4">
          {shiftFilter === 'all' ? 'No coverage gaps forecasted ✓' : `No gaps on ${shiftFilter} shift ✓`}
        </p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {byDate.map(([date, dayGaps]) => (
            <div key={date} className="flex items-start gap-3 p-2 rounded-lg bg-slate-900/40">
              <div className="text-center min-w-[48px]">
                <p className="text-[10px] text-slate-500 uppercase">{format(parseDateOnly(date), 'EEE')}</p>
                <p className="text-sm font-bold text-white">{format(parseDateOnly(date), 'MMM d')}</p>
                <span className={`text-[9px] font-bold px-1.5 rounded ${
                  PLATOON_TEXT[dayGaps[0]?.type] || 'text-green-400'
                }`}>{dayGaps[0]?.type}</span>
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
                    <div className="flex gap-1">
                      {onOpenStaffing && (
                        <button onClick={() => onOpenStaffing(parseDateOnly(g.date))} className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border border-blue-500/30 whitespace-nowrap flex items-center gap-1">
                          <CalendarClock className="w-2.5 h-2.5" />Adjust
                        </button>
                      )}
                      {onCreateCallback && (
                        <button onClick={() => onCreateCallback(g)} className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30 whitespace-nowrap">+ Callback</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}