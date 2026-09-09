import React, { useMemo } from 'react';
import { Truck, Users } from 'lucide-react';
import { filterActiveShifts } from '../../../utils/shiftUtils';
import { dateInRange, todayStr } from '../../../utils/dateUtils';
import { getStationApparatus, getStationStaffing } from '../../../utils/apparatusStaffing';
import { ROLE_ABBR } from '../../../constants/scheduler';

export default function StationCoverageGrid({ shifts, stations, apparatus, onOpenStaffing }) {
  const today = todayStr();
  const grid = useMemo(() => [...stations]
    .sort((a, b) => parseInt(a.number) - parseInt(b.number))
    .map(station => {
      const dayShifts = filterActiveShifts(shifts).filter(s => dateInRange(today, s.start_date, s.end_date) && s.station === station.id);
      const units = getStationApparatus(apparatus, station.id);
      const { minimums, assigned, gaps, cascadedInto } = getStationStaffing(apparatus, station.id, dayShifts);
      const roles = Array.from(new Set([...Object.keys(minimums), ...Object.keys(assigned)]));
      const rows = roles.map(role => ({
        role,
        count: assigned[role] || 0,
        min: minimums[role] || 0,
        cascaded: cascadedInto[role] || 0,
        gap: gaps[role] || 0,
      }));
      const totalMin = Object.values(minimums).reduce((s, v) => s + v, 0);
      const totalCount = dayShifts.length;
      const hasGaps = Object.keys(gaps).length > 0;
      return { station, units, rows, totalMin, totalCount, hasGaps };
    }), [shifts, stations, apparatus, today]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-400" />
          Station Coverage
        </h3>
        {onOpenStaffing && (
          <button onClick={() => onOpenStaffing()} className="text-xs text-blue-400 hover:text-blue-300">Daily Staffing →</button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {grid.map(({ station, units, rows, totalMin, totalCount, hasGaps }) => {
          const isBelow = totalMin > 0 && hasGaps;
          const isAtMin = totalMin > 0 && !hasGaps && totalCount === totalMin;
          return (
            <div key={station.id} className={`p-3 rounded-lg border ${isBelow ? 'border-red-500/40 bg-red-500/5' : isAtMin ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-700/50 bg-slate-800/40'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-white">Station {station.number}</span>
                {totalMin > 0 && (
                  <span className={`text-xs font-bold ${isBelow ? 'text-red-400' : 'text-green-400'}`}>
                    {totalCount}/{totalMin}
                  </span>
                )}
              </div>
              {units.length === 0 ? (
                <p className="text-[10px] text-slate-500">No apparatus assigned</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {units.map(u => (
                      <span key={u.id} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-700/50 text-[10px] text-slate-300">
                        <Truck className="w-2.5 h-2.5" />{u.unit_id}
                      </span>
                    ))}
                  </div>
                  <div className="space-y-0.5">
                    {rows.map(r => {
                      const effective = r.count + r.cascaded;
                      const met = effective >= r.min;
                      const filledByCascade = r.cascaded > 0 && r.gap === 0;
                      const color = r.min === 0 ? 'text-slate-500' : met ? (filledByCascade ? 'text-blue-400' : 'text-green-400') : 'text-red-400';
                      return (
                        <div key={r.role} className={`flex items-center justify-between text-[11px] ${color}`}>
                          <span>{ROLE_ABBR[r.role] || r.role}</span>
                          <span>
                            {effective}/{r.min || 0}
                            {r.cascaded > 0 && <span className="text-blue-400/70 text-[9px]"> ↻{r.cascaded}</span>}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}