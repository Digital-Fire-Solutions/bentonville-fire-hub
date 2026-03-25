import React, { useMemo, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Clock, RotateCcw, Save } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

const ROLE_ORDER = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];
const ROLE_COLORS = {
  captain: 'text-yellow-300 bg-yellow-500/10 border-yellow-500/30',
  engineer: 'text-blue-300 bg-blue-500/10 border-blue-500/30',
  firefighter: 'text-red-300 bg-red-500/10 border-red-500/30',
  paramedic: 'text-green-300 bg-green-500/10 border-green-500/30',
  emt: 'text-teal-300 bg-teal-500/10 border-teal-500/30',
};
const ROLE_ABBR = { captain: 'C', engineer: 'E', firefighter: 'FF', paramedic: 'PM', emt: 'EMT' };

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

function calcOpenPositions(stationShifts, minStaffing = {}) {
  const counts = {};
  stationShifts.forEach(s => { counts[s.role] = (counts[s.role] || 0) + 1; });

  const engRequired = minStaffing['engineer'] || 0;
  const engPresent = counts['engineer'] || 0;
  const engGap = Math.max(0, engRequired - engPresent);
  const surplusEng = Math.max(0, engPresent - engRequired);

  const openPositions = [];
  for (let i = 0; i < engGap; i++) openPositions.push('engineer');

  const ffRequired = minStaffing['firefighter'] || 0;
  const ffPresent = counts['firefighter'] || 0;
  const ffGap = Math.max(0, ffRequired - ffPresent - surplusEng);
  for (let i = 0; i < ffGap; i++) openPositions.push('firefighter');

  ROLE_ORDER.filter(r => r !== 'engineer' && r !== 'firefighter').forEach(role => {
    const required = minStaffing[role] || 0;
    const filled = counts[role] || 0;
    for (let i = filled; i < required; i++) openPositions.push(role);
  });

  return openPositions;
}

export default function MorningBriefing({ stations, shifts, users, timeOffRequests }) {
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const currentShift = getShiftForDate(today);
  const queryClient = useQueryClient();

  // pendingMoves: { shiftId -> { fromStationId, toStationId, originalStation } }
  const [pendingMoves, setPendingMoves] = useState({});
  const [saving, setSaving] = useState(false);

  const shiftColors = { A: 'bg-blue-500/20 text-blue-300 border-blue-500/40', B: 'bg-red-500/20 text-red-300 border-red-500/40', C: 'bg-green-500/20 text-green-300 border-green-500/40' };

  const approvedTimeOff = useMemo(() =>
    timeOffRequests.filter(r => r.status === 'approved' && todayStr >= r.start_date && todayStr <= r.end_date),
  [timeOffRequests, todayStr]);

  const timeOffEmails = useMemo(() => new Set(approvedTimeOff.map(r => r.employee_email)), [approvedTimeOff]);

  // Build working shifts array with pending moves applied
  const workingShifts = useMemo(() => {
    return shifts
      .filter(s => s.start_date <= todayStr && s.end_date >= todayStr && !timeOffEmails.has(s.employee_email))
      .map(s => {
        if (pendingMoves[s.id]) {
          return { ...s, station: pendingMoves[s.id].toStationId };
        }
        return s;
      });
  }, [shifts, todayStr, timeOffEmails, pendingMoves]);

  const sortedStations = useMemo(() =>
    [...stations].sort((a, b) => parseInt(a.number) - parseInt(b.number)),
  [stations]);

  const stationData = useMemo(() => {
    return sortedStations.map(station => {
      const stationShifts = workingShifts
        .filter(s => s.station === station.id)
        .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
      const openPositions = calcOpenPositions(stationShifts, station.min_staffing);
      return { station, shifts: stationShifts, openPositions };
    });
  }, [sortedStations, workingShifts]);

  const totalOpen = stationData.reduce((sum, s) => sum + s.openPositions.length, 0);
  const hasPendingMoves = Object.keys(pendingMoves).length > 0;

  const onDragEnd = useCallback((result) => {
    const { draggableId, source, destination } = result;
    if (!destination || source.droppableId === destination.droppableId) return;

    const shiftId = draggableId;
    const fromStationId = source.droppableId;
    const toStationId = destination.droppableId;

    const originalShift = shifts.find(s => s.id === shiftId);
    if (!originalShift) return;

    const originalStation = originalShift.station;

    setPendingMoves(prev => {
      const next = { ...prev };
      // If moving back to original station, clear the pending move
      if (toStationId === originalStation && next[shiftId]) {
        delete next[shiftId];
      } else {
        next[shiftId] = { fromStationId, toStationId, originalStation };
      }
      return next;
    });
  }, [shifts]);

  const handleSaveChanges = async () => {
    setSaving(true);
    try {
      await Promise.all(
        Object.entries(pendingMoves).map(([shiftId, { toStationId }]) => {
          if (shiftId.toString().startsWith('auto-')) {
            // Auto-generated shift: create a real override record at the new station
            const s = shifts.find(sh => sh.id === shiftId);
            if (!s) return Promise.resolve();
            return base44.entities.EmployeeShift.create({
              employee_email: s.employee_email,
              employee_name: s.employee_name,
              shift_type: s.shift_type,
              station: toStationId,
              role: s.role,
              start_date: s.start_date,
              end_date: s.end_date,
              start_time: s.start_time,
              end_time: s.end_time,
              status: 'scheduled'
            });
          }
          return base44.entities.EmployeeShift.update(shiftId, { station: toStationId });
        })
      );
      queryClient.invalidateQueries(['employee-shifts']);
      setPendingMoves({});
      toast.success(`${Object.keys(pendingMoves).length} reassignment(s) saved`);
    } catch (e) {
      toast.error('Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleRevert = () => {
    setPendingMoves({});
  };

  return (
    <GlassCard className="p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-lg font-bold text-white">{format(today, 'EEEE, MMMM d')}</h3>
          <p className="text-slate-400 text-xs">Drag personnel between stations to reassign</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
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

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-slate-800/50 rounded-lg p-2.5 text-center">
          <p className="text-xl font-bold text-white">{workingShifts.length}</p>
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

      {/* Pending Changes Banner */}
      {hasPendingMoves && (
        <div className="flex items-center justify-between gap-2 mb-3 px-3 py-2 bg-amber-500/10 border border-amber-500/30 rounded-xl">
          <span className="text-amber-300 text-xs font-semibold">
            {Object.keys(pendingMoves).length} unsaved reassignment{Object.keys(pendingMoves).length > 1 ? 's' : ''}
          </span>
          <div className="flex gap-2">
            <button
              onClick={handleRevert}
              className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-700/50 text-slate-300 hover:bg-slate-700 transition-colors"
            >
              <RotateCcw className="w-3 h-3" /> Revert
            </button>
            <button
              onClick={handleSaveChanges}
              disabled={saving}
              className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 transition-colors disabled:opacity-50"
            >
              <Save className="w-3 h-3" /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}

      {/* Station Grid with DnD */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="space-y-2">
          {stationData.map(({ station, shifts: sShifts, openPositions }) => {
            const hasGaps = openPositions.length > 0;
            return (
              <div
                key={station.id}
                className={`rounded-xl p-3 border transition-colors ${hasGaps ? 'bg-red-500/5 border-red-500/20' : 'bg-slate-800/30 border-slate-700/40'}`}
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

                <Droppable droppableId={station.id} direction="horizontal">
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex flex-wrap gap-1.5 min-h-[36px] rounded-lg transition-colors p-1 ${snapshot.isDraggingOver ? 'bg-indigo-500/10 border border-dashed border-indigo-500/40' : ''}`}
                    >
                      {sShifts.map((s, i) => {
                        const isMoved = !!pendingMoves[s.id];
                        const isAutoGenerated = s.id?.toString().startsWith('auto-');
                        return (
                          <Draggable
                            key={s.id}
                            draggableId={s.id.toString()}
                            index={i}
                            isDragDisabled={false}
                          >
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`flex items-center gap-1 rounded-md px-2 py-1 border text-[11px] transition-all select-none
                                  cursor-grab active:cursor-grabbing
                                  ${snapshot.isDragging ? 'shadow-xl scale-105 z-50 opacity-90' : ''}
                                  ${isMoved ? 'ring-2 ring-amber-400/60 bg-amber-500/10 border-amber-500/40' : 'bg-slate-700/50 border-slate-600/40'}
                                `}
                              >
                                <span className={`text-[9px] font-bold ${ROLE_COLORS[s.role]?.split(' ')[0] || 'text-slate-400'}`}>
                                  {ROLE_ABBR[s.role] || s.role?.charAt(0).toUpperCase()}
                                </span>
                                <span className="text-slate-200">{s.employee_name?.split(' ').pop()}</span>
                                {isMoved && <span className="text-[8px] text-amber-400 font-bold">↑</span>}
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                      {sShifts.length === 0 && !snapshot.isDraggingOver && (
                        <p className="text-slate-600 text-xs self-center pl-1">Drop here</p>
                      )}
                    </div>
                  )}
                </Droppable>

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
      </DragDropContext>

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