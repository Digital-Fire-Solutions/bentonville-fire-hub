import React from 'react';
import { AlertTriangle, CheckCircle, Users } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';

export default function StaffingMatrix({ date, shifts, stations, roles }) {
  const dateShifts = shifts.filter(s => {
    const shiftDate = new Date(s.start_date);
    return format(shiftDate, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd');
  });

  const staffingByStation = stations.map(station => {
    const stationShifts = dateShifts.filter(s => s.station === station.id);
    const roleCount = {
      captain: stationShifts.filter(s => s.role === 'captain').length,
      engineer: stationShifts.filter(s => s.role === 'engineer').length,
      firefighter: stationShifts.filter(s => s.role === 'firefighter').length,
      paramedic: stationShifts.filter(s => s.role === 'paramedic').length
    };

    const isFullyStaffed = 
      roleCount.captain >= (station.min_staffing?.captain || 0) &&
      roleCount.engineer >= (station.min_staffing?.engineer || 0) &&
      roleCount.firefighter >= (station.min_staffing?.firefighter || 0) &&
      roleCount.paramedic >= (station.min_staffing?.paramedic || 0);

    return { station, roleCount, isFullyStaffed };
  });

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-5 h-5 text-blue-400" />
        <h3 className="text-white font-semibold">Staffing Matrix - {format(date, 'MMM d')}</h3>
      </div>
      <div className="space-y-3">
        {staffingByStation.map(({ station, roleCount, isFullyStaffed }) => (
          <div key={station.id} className="bg-slate-800/50 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white font-medium text-sm">
                Station {station.number}
              </span>
              {isFullyStaffed ? (
                <CheckCircle className="w-4 h-4 text-green-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className={roleCount.captain >= (station.min_staffing?.captain || 0) ? 'text-green-400' : 'text-red-400'}>
                Capt: {roleCount.captain}/{station.min_staffing?.captain || 0}
              </div>
              <div className={roleCount.engineer >= (station.min_staffing?.engineer || 0) ? 'text-green-400' : 'text-red-400'}>
                Eng: {roleCount.engineer}/{station.min_staffing?.engineer || 0}
              </div>
              <div className={roleCount.firefighter >= (station.min_staffing?.firefighter || 0) ? 'text-green-400' : 'text-red-400'}>
                FF: {roleCount.firefighter}/{station.min_staffing?.firefighter || 0}
              </div>
              <div className={roleCount.paramedic >= (station.min_staffing?.paramedic || 0) ? 'text-green-400' : 'text-red-400'}>
                PM: {roleCount.paramedic}/{station.min_staffing?.paramedic || 0}
              </div>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}