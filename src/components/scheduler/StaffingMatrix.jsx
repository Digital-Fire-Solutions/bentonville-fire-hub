import React, { useMemo } from 'react';
import { ROLE_ABBR, ROLE_LABELS } from '../../constants/scheduler';
import { AlertTriangle, CheckCircle, Users, Truck } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';
import { filterActiveShifts } from '../../utils/shiftUtils';
import { toDateStr, dateInRange } from '../../utils/dateUtils';
import { getStationApparatus, getStationRoleMinimums, getApparatusRoleNeeds } from '../../utils/apparatusStaffing';

/**
 * Read-only view. Minimums are driven entirely by apparatus staffing requirements
 * (Admin Dashboard → Department Setup → Apparatus), so a rig moving stations carries
 * its staffing with it. Nothing here writes to the Station record.
 */
export default function StaffingMatrix({ date, shifts, stations, apparatus = [] }) {
  const dateStr = toDateStr(date);
  // Match on the date string range so multi-day shifts count on every day they cover.
  const dateShifts = useMemo(
    () => filterActiveShifts(shifts).filter(s => dateInRange(dateStr, s.start_date, s.end_date)),
    [shifts, dateStr]
  );

  const staffingByStation = useMemo(() => [...stations]
    .sort((a, b) => parseInt(a.number) - parseInt(b.number))
    .map(station => {
      const stationShifts = dateShifts.filter(s => s.station === station.id);
      const units = getStationApparatus(apparatus, station.id);
      const mins = getStationRoleMinimums(apparatus, station.id);
      const roles = Array.from(new Set([...Object.keys(mins), ...stationShifts.map(s => s.role).filter(Boolean)]));
      const rows = roles.map(role => ({
        role,
        count: stationShifts.filter(s => s.role === role).length,
        min: mins[role] || 0,
      })).filter(r => r.min > 0 || r.count > 0);
      return { station, units, rows, isFullyStaffed: rows.every(r => r.count >= r.min) };
    }), [dateShifts, stations, apparatus]);

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-2 mb-1">
        <Users className="w-5 h-5 text-blue-400" />
        <h3 className="text-white font-semibold">Staffing Matrix - {format(date, 'MMM d')}</h3>
      </div>
      <p className="text-[11px] text-slate-500 mb-4">
        Minimums come from apparatus staffing requirements — edit them under Admin Dashboard → Department Setup → Apparatus.
      </p>
      <div className="space-y-3">
        {staffingByStation.map(({ station, units, rows, isFullyStaffed }) => (
          <div key={station.id} className="bg-slate-800/50 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white font-medium text-sm">Station {station.number}</span>
              {rows.length > 0 && (isFullyStaffed
                ? <CheckCircle className="w-4 h-4 text-green-400" />
                : <AlertTriangle className="w-4 h-4 text-amber-400" />)}
            </div>

            {units.length === 0 ? (
              <p className="text-xs text-slate-500">No apparatus assigned to this station — no staffing requirement.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-2">
                  {rows.map(r => (
                    <div key={r.role} className={r.count >= r.min ? 'text-green-400' : 'text-red-400'} title={ROLE_LABELS[r.role] || r.role}>
                      {ROLE_ABBR[r.role] || r.role}: {r.count}/{r.min}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-700/50">
                  {units.map(u => {
                    const needs = getApparatusRoleNeeds(u);
                    const total = Object.values(needs).reduce((s, v) => s + v, 0);
                    return (
                      <span key={u.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-700/50 text-[10px] text-slate-300"
                        title={Object.entries(needs).map(([role, c]) => `${c} ${ROLE_LABELS[role] || role}`).join(', ') || 'No staffing requirements set'}>
                        <Truck className="w-2.5 h-2.5 text-slate-400" />
                        {u.unit_id}
                        <span className="text-slate-500">{total || 0}</span>
                      </span>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </GlassCard>
  );
}