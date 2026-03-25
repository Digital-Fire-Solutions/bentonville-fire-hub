import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Users, Clock, TrendingUp } from 'lucide-react';
import GlassCard from '../ui/GlassCard';

const ROLE_ORDER = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];
const ROLE_COLORS = {
  captain: 'text-yellow-300',
  engineer: 'text-blue-300',
  firefighter: 'text-red-300',
  paramedic: 'text-green-300',
  emt: 'text-teal-300',
};

function getShiftForDate(date) {
  const baseDate = new Date(2025, 11, 10);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  const daysDiff = Math.round((checkDate - baseDate) / (1000 * 60 * 60 * 24));
  const cycleDay = ((daysDiff % 6) + 6) % 6;
  if (cycleDay === 0 || cycleDay === 1) return 'C';
  if (cycleDay === 2 || cycleDay === 3) return 'A';
  return 'B';
}

export default function MorningBriefing({ stations, shifts, users, timeOffRequests }) {
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const currentShift = getShiftForDate(today);

  const shiftColors = { A: 'bg-blue-500/20 text-blue-300 border-blue-500/40', B: 'bg-red-500/20 text-red-300 border-red-500/40', C: 'bg-green-500/20 text-green-300 border-green-500/40' };

  const approvedTimeOff = useMemo(() =>
    timeOffRequests.filter(r => {
      if (r.status !== 'approved') return false;
      return todayStr >= r.start_date && todayStr <= r.end_date;
    }),
  [timeOffRequests, todayStr]);

  const timeOffEmails = useMemo(() => new Set(approvedTimeOff.map(r => r.employee_email)), [approvedTimeOff]);

  const todayShifts = useMemo(() =>
    shifts.filter(s => s.start_date <= todayStr && s.end_date >= todayStr && !timeOffEmails.has(s.employee_email)),
  [shifts, todayStr, timeOffEmails]);

  const otShifts = todayShifts.filter(s => s.id && !s.id.toString().startsWith('auto-'));

  const stationData = useMemo(() => {
    return [...stations].sort((a, b) => parseInt(a.number) - parseInt(b.number)).map(station => {
      const stationShifts = todayShifts.filter(s => s.station === station.id);
      const minStaffing = station.min_staffing || {};
      const openPositions = [];

      // Count actual personnel by role
      const counts = {};
      stationShifts.forEach(s => {
        counts[s.role] = (counts[s.role] || 0) + 1;
      });

      // Fill engineer slots first, then use surplus engineers for firefighter slots
      const engineersRequired = minStaffing['engineer'] || 0;
      const engineersPresent = counts['engineer'] || 0;
      const engineerGap = Math.max(0, engineersRequired - engineersPresent);
      const surplusEngineers = Math.max(0, engineersPresent - engineersRequired);

      for (let i = 0; i < engineerGap; i++) openPositions.push('engineer');

      const firefightersRequired = minStaffing['firefighter'] || 0;
      const firefightersPresent = counts['firefighter'] || 0;
      // Surplus engineers can fill firefighter slots
      const firefighterGap = Math.max(0, firefightersRequired - firefightersPresent - surplusEngineers);
      for (let i = 0; i < firefighterGap; i++) openPositions.push('firefighter');

      // All other roles: exact match only
      ROLE_ORDER.filter(r => r !== 'engineer' && r !== 'firefighter').forEach(role => {
        const required = minStaffing[role] || 0;
        const filled = counts[role] || 0;
        for (let i = filled; i < required; i++) openPositions.push(role);
      });

      return { station, shifts: stationShifts, openPositions };
    });
  }, [stations, todayShifts]);

  const totalOpen = stationData.reduce((sum, s) => sum + s.openPositions.length, 0);

  return (
    <GlassCard className="p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-white">{format(today, 'EEEE, MMMM d')}</h3>
          <p className="text-slate-400 text-sm">Today's Staffing Overview</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${shiftColors[currentShift]}`}>
            {currentShift} Shift
          </span>
          {totalOpen > 0 && (
            <span className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-300">
              <AlertTriangle className="w-3 h-3" />
              {totalOpen} Open
            </span>
          )}
        </div>
      </div>

      {/* Quick Stats Row */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-slate-800/50 rounded-lg p-2.5 text-center">
          <p className="text-xl font-bold text-white">{todayShifts.length}</p>
          <p className="text-[10px] text-slate-400 uppercase tracking-wide">On Duty</p>
        </div>
        <div className="bg-slate-800/50 rounded-lg p-2.5 text-center">
          <p className="text-xl font-bold text-amber-400">{approvedTimeOff.length}</p>
          <p className="text-[10px] text-slate-400 uppercase tracking-wide">Time Off</p>
        </div>
        <div className={`rounded-lg p-2.5 text-center ${totalOpen > 0 ? 'bg-red-500/10' : 'bg-slate-800/50'}`}>
          <p className={`text-xl font-bold ${totalOpen > 0 ? 'text-red-400' : 'text-emerald-400'}`}>{totalOpen}</p>
          <p className="text-[10px] text-slate-400 uppercase tracking-wide">Open Slots</p>
        </div>
      </div>

      {/* Station Grid */}
      <div className="space-y-2">
        {stationData.map(({ station, shifts: sShifts, openPositions }) => {
          const hasGaps = openPositions.length > 0;
          return (
            <div
              key={station.id}
              className={`rounded-xl p-3 border ${hasGaps ? 'bg-red-500/5 border-red-500/20' : 'bg-slate-800/30 border-slate-700/40'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-white font-semibold text-sm">Station {station.number}</span>
                <div className="flex items-center gap-1.5">
                  {hasGaps && (
                    <span className="text-[10px] px-2 py-0.5 bg-red-500/20 text-red-300 rounded-full border border-red-500/30">
                      {openPositions.length} open
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500">{sShifts.length} staffed</span>
                </div>
              </div>

              {/* Staffed personnel */}
              {sShifts.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {[...sShifts]
                    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))
                    .map((s, i) => (
                      <div key={i} className="flex items-center gap-1 bg-slate-700/50 rounded-md px-2 py-1">
                        <span className={`text-[9px] font-bold uppercase ${ROLE_COLORS[s.role] || 'text-slate-400'}`}>
                          {s.role?.charAt(0).toUpperCase()}
                        </span>
                        <span className="text-[11px] text-slate-200">{s.employee_name?.split(' ').pop()}</span>
                        {s.id && !s.id.toString().startsWith('auto-') && (
                          <span className="text-[8px] text-amber-400 font-bold">OT</span>
                        )}
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-slate-600 text-xs">No personnel assigned</p>
              )}

              {/* Open positions */}
              {openPositions.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-red-500/10">
                  {openPositions.map((role, i) => (
                    <span key={i} className="text-[10px] px-2 py-0.5 bg-red-500/10 text-red-400 rounded-md border border-red-500/20 border-dashed">
                      Need {role}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Time Off Footer */}
      {approvedTimeOff.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-700/50">
          <p className="text-[10px] text-slate-500 uppercase tracking-wide mb-1.5 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Out Today
          </p>
          <div className="flex flex-wrap gap-1.5">
            {approvedTimeOff.map((r, i) => (
              <span key={i} className="text-[11px] px-2 py-0.5 bg-amber-500/10 text-amber-300 rounded-md border border-amber-500/20">
                {r.employee_name?.split(' ').pop()} · {r.leave_type}
              </span>
            ))}
          </div>
        </div>
      )}
    </GlassCard>
  );
}