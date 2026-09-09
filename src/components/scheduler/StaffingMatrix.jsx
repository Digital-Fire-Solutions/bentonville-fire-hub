import React, { useMemo } from 'react';
import { ROLE_ABBR, ROLE_LABELS } from '../../constants/scheduler';
import { AlertTriangle, CheckCircle, Users, Truck, ArrowDown } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';
import { filterActiveShifts } from '../../utils/shiftUtils';
import { toDateStr, dateInRange } from '../../utils/dateUtils';
import { getStationApparatus, getStationRoleMinimums, getApparatusRoleNeeds, getStationStaffing } from '../../utils/apparatusStaffing';

/**
 * Read-only view. Minimums are driven entirely by apparatus staffing requirements
 * (Admin Dashboard → Department Setup → Apparatus), so a rig moving stations carries
 * its staffing with it. Nothing here writes to the Station record.
 *
 * Overstaffed roles cascade to fill gaps in roles they can work down to — e.g.,
 * extra Engineers automatically fill Firefighter/EMT spots. Blue text indicates
 * a role whose minimum is met via cascade rather than direct assignment.
 */
export default function StaffingMatrix({ date, shifts, stations, apparatus = [] }) {
  const dateStr = toDateStr(date);
  const dateShifts = useMemo(
    () => filterActiveShifts(shifts).filter(s => dateInRange(dateStr, s.start_date, s.end_date)),
    [shifts, dateStr]
  );

  const staffingByStation = useMemo(() => [...stations]
    .sort((a, b) => parseInt(a.number) - parseInt(b.number))
    .map(station => {
      const stationShifts = dateShifts.filter(s => s.station === station.id);
      const units = getStationApparatus(apparatus, station.id);
      const { minimums, assigned, gaps, cascadedInto } = getStationStaffing(apparatus, station.id, stationShifts);
      const roles = Array.from(new Set([...Object.keys(minimums), ...Object.keys(assigned)]));
      const rows = roles.map(role => ({
        role,
        count: assigned[role] || 0,
        min: minimums[role] || 0,
        cascaded: cascadedInto[role] || 0,
        gap: gaps[role] || 0,
      })).filter(r => r.min > 0 || r.count > 0);
      const hasGaps = Object.keys(gaps).length > 0;
      return { station, units, rows, hasGaps };
    }), [dateShifts, stations, apparatus]);

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-2 mb-1">
        <Users className="w-5 h-5 text-blue-400" />
        <h3 className="text-white font-semibold">Staffing Matrix - {format(date, 'MMM d')}</h3>
      </div>
      <p className="text-[11px] text-slate-500 mb-4">
        Minimums come from apparatus staffing requirements. Overstaffed roles automatically fill lower-role gaps — blue indicates cascade-filled.
      </p>
      <div className="space-y-3">
        {staffingByStation.map(({ station, units, rows, hasGaps }) => (
          <div key={station.id} className="bg-slate-800/50 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white font-medium text-sm">Station {station.number}</span>
              {rows.length > 0 && (hasGaps
                ? <AlertTriangle className="w-4 h-4 text-red-400" />
                : <CheckCircle className="w-4 h-4 text-green-400" />)}
            </div>

            {units.length === 0 ? (
              <p className="text-xs text-slate-500">No apparatus assigned to this station — no staffing requirement.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-2">
                  {rows.map(r => {
                    const effective = r.count + r.cascaded;
                    const met = effective >= r.min;
                    const filledByCascade = r.cascaded > 0 && r.gap === 0;
                    const color = met ? (filledByCascade ? 'text-blue-400' : 'text-green-400') : 'text-red-400';
                    return (
                      <div key={r.role} className={color} title={ROLE_LABELS[r.role] || r.role}>
                        {ROLE_ABBR[r.role] || r.role}: {effective}/{r.min}
                        {r.cascaded > 0 && (
                          <span className="text-blue-400/70 text-[10px] ml-1" title={`${r.cascaded} filling from higher roles`}>
                            <ArrowDown className="w-2.5 h-2.5 inline" />{r.cascaded}
                          </span>
                        )}
                        {r.gap > 0 && (
                          <span className="text-red-400/70 text-[10px] ml-1">({r.gap} gap)</span>
                        )}
                      </div>
                    );
                  })}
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