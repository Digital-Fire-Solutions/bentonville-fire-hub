import React, { useMemo } from 'react';
import { Truck, Users } from 'lucide-react';
import { filterActiveShifts } from '../../../utils/shiftUtils';
import { dateInRange, todayStr } from '../../../utils/dateUtils';
import { getStationApparatus, getStationRoleMinimums } from '../../../utils/apparatusStaffing';
import { ROLE_ABBR } from '../../../constants/scheduler';

export default function StationCoverageGrid({ shifts, stations, apparatus, onOpenStaffing }) {
  const today = todayStr();
  const grid = useMemo(() => [...stations]
    .sort((a, b) => parseInt(a.number) - parseInt(b.number))
    .map(station => {
      const dayShifts = filterActiveShifts(shifts).filter(s => dateInRange(today, s.start_date, s.end_date) && s.station === station.id);
      const units = getStationApparatus(apparatus, station.id);
      const mins = getStationRoleMinimums(apparatus, station.id);
      const roles = Array.from(new Set([...Object.keys(mins), ...dayShifts.map(s => s.role).filter(Boolean)]));
      const rows = roles.map(role => ({ role, count: dayShifts.filter(s => s.role === role).length, min: mins[role] || 0 }));
      const totalMin = Object.values(mins).reduce((s, v) => s + v, 0);
      const totalCount = dayShifts.length;
      return { station, units, rows, totalMin, totalCount };
    }), [shifts, stations, apparatus, today]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-400" />
          Station Coverage
        </h3>
        {onOpenStaffing && (
          <button onClick={onOpenStaffing} className="text-xs text-blue-400 hover:text-blue-300">Daily Staffing →</button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {grid.map(({ station, units, rows, totalMin, totalCount }) => {
          const isBelow = totalMin > 0 && totalCount < totalMin;
          const isAtMin = totalMin > 0 && totalCount === totalMin;
          return (
            <div key={station.id} className={`p-3 rounded-lg border ${isBelow ? 'border-red-500/40 bg-red-500/5' : isAtMin ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-700/50 bg-slate-800/40'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-white">Station {station.number}</span>
                {totalMin > 0 && (
                  <span className={`text-xs font-bold ${isBelow ? 'text-red-400' : isAtMin ? 'text-amber-400' : 'text-green-400'}`}>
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
                    {rows.map(r => (
                      <div key={r.role} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">{ROLE_ABBR[r.role] || r.role}</span>
                        <span className={r.count >= r.min ? 'text-green-400' : 'text-red-400'}>{r.count}/{r.min || 0}</span>
                      </div>
                    ))}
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