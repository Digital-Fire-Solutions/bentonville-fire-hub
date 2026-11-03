import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Users, Truck, ArrowRight } from 'lucide-react';
import { filterActiveShifts } from '../../../utils/shiftUtils';
import { dateInRange, parseDateOnly, todayStr } from '../../../utils/dateUtils';
import { getStationApparatus, getStationStaffing, getApparatusRoleNeeds, seatShiftsOnApparatus } from '../../../utils/apparatusStaffing';
import { ROLE_ORDER, ROLE_ABBR, getStationName } from '../../../constants/scheduler';

function needsLabel(needs) {
  const parts = ROLE_ORDER.filter(r => needs[r] > 0).map(r => `${needs[r]}× ${ROLE_ABBR[r] || r}`);
  return parts.join(' · ');
}

export default function DailyStaffingPanel({ shifts, stations, apparatus, users = [], onOpenStaffing }) {
  const today = todayStr();

  const boards = useMemo(() => {
    const onDuty = seatShiftsOnApparatus(
      filterActiveShifts(shifts).filter(s => dateInRange(today, s.start_date, s.end_date)),
      apparatus,
      users
    );

    const nameFor = (shift) => {
      const user = users.find(u => u.email === shift.employee_email);
      if (user?.first_name && user?.last_name) return `${user.first_name} ${user.last_name}`;
      return user?.full_name || shift.employee_name || shift.employee_email || '';
    };
    const toPerson = (s) => ({ id: s.id, name: nameFor(s), role: s.role });

    return [...stations]
      .sort((a, b) => parseInt(a.number) - parseInt(b.number))
      .map(station => {
        const stationShifts = onDuty.filter(s => s.station === station.id);
        const units = getStationApparatus(apparatus, station.id)
          .sort((a, b) => (a.unit_id || '').localeCompare(b.unit_id || ''));
        const { minimums, gaps, cascadedInto } = getStationStaffing(apparatus, station.id, stationShifts);
        const totalMin = Object.values(minimums).reduce((sum, v) => sum + v, 0);
        const unassigned = stationShifts
          .filter(s => !s.apparatus_id)
          .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))
          .map(toPerson);

        const unitRows = units.map(unit => {
          const needs = getApparatusRoleNeeds(unit);
          const people = stationShifts
            .filter(s => s.apparatus_id === unit.id)
            .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))
            .map(toPerson);
          return {
            id: unit.id,
            label: unit.unit_id || 'Unit',
            needs,
            needCount: Object.values(needs).reduce((sum, v) => sum + v, 0),
            people,
          };
        });

        return {
          station,
          count: stationShifts.length,
          totalMin,
          hasGaps: Object.keys(gaps).length > 0,
          cascaded: Object.values(cascadedInto).reduce((sum, v) => sum + v, 0),
          unitRows,
          unassigned,
          people: stationShifts.length,
        };
      });
  }, [shifts, stations, apparatus, users, today]);

  const todayLabel = format(parseDateOnly(today) || new Date(), 'EEE, MMM d');

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-400" />
          Today's Staffing
          <span className="text-[11px] font-normal text-slate-500">{todayLabel}</span>
        </h3>
        {onOpenStaffing && (
          <button
            onClick={() => onOpenStaffing()}
            className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1"
          >
            Daily Staffing <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="space-y-2 max-h-[75vh] overflow-y-auto pr-1">
        {boards.map(({ station, count, totalMin, hasGaps, cascaded, unitRows, unassigned, people }) => {
          const below = totalMin > 0 && hasGaps;
          const atMin = totalMin > 0 && !hasGaps && count === totalMin;
          return (
            <div
              key={station.id}
              className={`rounded-lg border ${
                below ? 'border-red-500/40 bg-red-500/5'
                : atMin ? 'border-amber-500/40 bg-amber-500/5'
                : 'border-slate-700/50 bg-slate-900/40'
              }`}
            >
              <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700/40">
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-md ${station.color || 'bg-blue-600'} flex items-center justify-center text-[10px] font-bold text-white`}>
                    {station.number}
                  </span>
                  <span className="text-xs font-semibold text-white">{getStationName(stations, station.id)}</span>
                </div>
                <span className={`text-[11px] font-bold ${below ? 'text-red-400' : 'text-green-400'}`}>
                  {count}/{totalMin || 0}
                  {cascaded > 0 && <span className="text-blue-400/70 font-normal"> ↻{cascaded}</span>}
                </span>
              </div>

              {people === 0 ? (
                <p className="px-3 py-2 text-[11px] text-slate-500">No staff assigned today</p>
              ) : (
                <div className="px-2 py-2 space-y-1.5">
                  {unitRows.map(unit => {
                    const short = unit.people.length < unit.needCount;
                    return (
                      <div key={unit.id} className="rounded border border-slate-700/40 bg-slate-800/50 px-2 py-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                            <Truck className="w-3 h-3 text-slate-500" />{unit.label}
                          </span>
                          <span className={`text-[10px] ${short ? 'text-red-400' : 'text-slate-500'}`}>
                            {unit.people.length}/{unit.needCount || 0}
                            {unit.needCount > 0 && <span className="text-slate-600"> · {needsLabel(unit.needs)}</span>}
                          </span>
                        </div>
                        {unit.people.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {unit.people.map(p => (
                              <span key={p.id} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-700/50 border border-slate-600/40">
                                <span className="text-[11px] text-white">{p.name}</span>
                                <span className="text-[9px] px-1 rounded bg-slate-600/60 text-slate-300">{ROLE_ABBR[p.role] || p.role}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {unitRows.length === 0 && (
                    <p className="text-[10px] text-slate-500 px-1">No apparatus assigned to this station</p>
                  )}

                  {unassigned.length > 0 && (
                    <div className="rounded border border-dashed border-slate-700/60 px-2 py-1.5">
                      <p className="text-[10px] text-amber-400/80 mb-1">Unassigned to apparatus</p>
                      <div className="flex flex-wrap gap-1">
                        {unassigned.map(p => (
                          <span key={p.id} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-700/40 border border-slate-600/40">
                            <span className="text-[11px] text-white">{p.name}</span>
                            <span className="text-[9px] px-1 rounded bg-slate-600/60 text-slate-300">{ROLE_ABBR[p.role] || p.role}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}