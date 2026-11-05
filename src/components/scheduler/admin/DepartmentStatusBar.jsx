import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Users, AlertTriangle, CheckCircle, Shield } from 'lucide-react';
import { getShiftForDate, filterActiveShifts } from '../../../utils/shiftUtils';
import { isDarkDay } from '../../../utils/rotation';
import { todayStr, dateInRange } from '../../../utils/dateUtils';
import { getStationRoleMinimums, getStationStaffing } from '../../../utils/apparatusStaffing';

export default function DepartmentStatusBar({ shifts, stations, apparatus }) {
  const today = todayStr();
  const shiftType = isDarkDay(getShiftForDate(new Date())) ? 'OFF' : getShiftForDate(new Date());

  const stats = useMemo(() => {
    const dayShifts = filterActiveShifts(shifts).filter(s => dateInRange(today, s.start_date, s.end_date));
    const onDuty = dayShifts.length;
    let below = 0, atMin = 0, above = 0;
    stations.forEach(st => {
      const mins = getStationRoleMinimums(apparatus, st.id);
      const totalMin = Object.values(mins).reduce((s, v) => s + v, 0);
      if (totalMin === 0) return;
      const stationShifts = dayShifts.filter(s => s.station === st.id);
      const { gaps } = getStationStaffing(apparatus, st.id, stationShifts);
      const hasGaps = Object.keys(gaps).length > 0;
      if (hasGaps) below++;
      else if (stationShifts.length === totalMin) atMin++;
      else above++;
    });
    return { onDuty, below, atMin, above };
  }, [shifts, stations, apparatus, today]);

  return (
    <div className="rounded-xl border border-slate-700/50 bg-gradient-to-r from-slate-900 to-slate-800/50 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-red-400" />
          <div>
            <p className="text-[10px] text-slate-500 uppercase tracking-wide">Today</p>
            <p className="text-sm font-semibold text-white">{format(new Date(), 'EEE, MMM d')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/50">
          <span className="text-[10px] text-slate-500 uppercase">Shift</span>
          <span className="text-lg font-black text-white">{shiftType}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/50">
          <Users className="w-4 h-4 text-blue-400" />
          <span className="text-sm font-semibold text-white">{stats.onDuty}</span>
          <span className="text-xs text-slate-500">on duty</span>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          {stats.below > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/30">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              <span className="text-sm font-bold text-red-400">{stats.below}</span>
              <span className="text-xs text-red-400/70">below min</span>
            </div>
          )}
          {stats.atMin > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30">
              <span className="text-sm font-bold text-amber-400">{stats.atMin}</span>
              <span className="text-xs text-amber-400/70">at min</span>
            </div>
          )}
          {stats.above > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/15 border border-green-500/30">
              <CheckCircle className="w-4 h-4 text-green-400" />
              <span className="text-sm font-bold text-green-400">{stats.above}</span>
              <span className="text-xs text-green-400/70">staffed</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}