import React, { useState, useMemo } from 'react';
import { format, addDays, subDays } from 'date-fns';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, ChevronLeft, ChevronRight, Truck, AlertTriangle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import GlassCard from '../ui/GlassCard';
import { ROLE_ABBR, ROLE_COLORS } from '../../constants/scheduler';
import { toast } from 'sonner';

const isDraggable = (shift) => !!shift?.id && !String(shift.id).startsWith('auto-');

export default function StaffingMatrix({ date, shifts, stations }) {
  const [viewDate, setViewDate] = useState(date || new Date());
  const queryClient = useQueryClient();
  const dateStr = format(viewDate, 'yyyy-MM-dd');

  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-active'],
    queryFn: () => base44.entities.Apparatus.filter({ is_active: true }),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const dateShifts = useMemo(() => shifts.filter(s => {
    if (!s.start_date) return false;
    return format(new Date(s.start_date), 'yyyy-MM-dd') === dateStr;
  }), [shifts, dateStr]);

  const realShifts = useMemo(() => dateShifts.filter(isDraggable), [dateShifts]);

  const rotationByStation = useMemo(() => {
    const m = {};
    dateShifts.filter(s => !isDraggable(s)).forEach(s => { if (s.station) m[s.station] = (m[s.station] || 0) + 1; });
    return m;
  }, [dateShifts]);

  const sortedStations = useMemo(() => [...stations].sort((a, b) => parseInt(a.number) - parseInt(b.number)), [stations]);

  const apparatusByStation = useMemo(() => {
    const m = {};
    apparatus.forEach(a => { const sid = a.station_id || 'unassigned'; (m[sid] = m[sid] || []).push(a); });
    Object.values(m).forEach(arr => arr.sort((a, b) => (a.unit_id || '').localeCompare(b.unit_id || '')));
    return m;
  }, [apparatus]);

  const assignMutation = useMutation({
    mutationFn: ({ shiftId, data }) => base44.entities.EmployeeShift.update(shiftId, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['employee-shifts'] }); },
    onError: (e) => toast.error('Could not assign: ' + (e.message || 'error')),
  });

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const shiftId = result.draggableId;
    const shift = realShifts.find(s => s.id === shiftId);
    if (!shift) return;
    const dest = result.destination.droppableId;

    if (dest.startsWith('apparatus:')) {
      const appId = dest.replace('apparatus:', '');
      const app = apparatus.find(a => a.id === appId);
      if (!app) return;
      assignMutation.mutate({ shiftId, data: { apparatus_id: appId, station: app.station_id } });
      toast.success(`${shift.employee_name} → ${app.unit_id}`);
    } else if (dest.startsWith('unassigned:')) {
      const stationId = dest.replace('unassigned:', '');
      assignMutation.mutate({ shiftId, data: { apparatus_id: '', station: stationId } });
      toast.success(`${shift.employee_name} unassigned`);
    }
  };

  const peopleOnApparatus = (appId) => realShifts.filter(s => s.apparatus_id === appId);
  const peopleUnassignedAtStation = (stationId) => realShifts.filter(s => s.station === stationId && !s.apparatus_id);

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <GlassCard className="p-4">
        {/* Header + date nav */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-400" />
            <h3 className="text-white font-semibold">Apparatus Staffing</h3>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setViewDate(subDays(viewDate, 1))} className="text-slate-300 hover:bg-white/10">
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm text-white font-medium w-32 text-center">{format(viewDate, 'MMM d, yyyy')}</span>
            <Button size="sm" variant="ghost" onClick={() => setViewDate(addDays(viewDate, 1))} className="text-slate-300 hover:bg-white/10">
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setViewDate(new Date())} className="border-slate-600 text-slate-200">
              Today
            </Button>
          </div>
        </div>

        <p className="text-xs text-slate-400 mb-4 flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5" /> Drag personnel onto an apparatus to assign them. Drop in the unassigned pool to clear.
        </p>

        <div className="space-y-4">
          {sortedStations.map(station => {
            const apps = apparatusByStation[station.id] || [];
            const unassigned = peopleUnassignedAtStation(station.id);
            const stationPeople = realShifts.filter(s => s.station === station.id);
            const filled = stationPeople.filter(s => s.apparatus_id).length;
            const rotationCount = rotationByStation[station.id] || 0;

            return (
              <div key={station.id} className="bg-slate-800/40 rounded-xl p-3 border border-slate-700/50">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-white font-semibold text-sm flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${station.color || 'bg-blue-500'}`} />
                    Station {station.number}
                    {stationPeople.length > 0 && (
                      filled === stationPeople.length
                        ? <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                        : <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    )}
                  </span>
                  <span className="text-xs text-slate-400">
                    {stationPeople.length} assigned{rotationCount > 0 ? ` · ${rotationCount} on rotation` : ''}
                  </span>
                </div>

                {apps.length === 0 && unassigned.length === 0 ? (
                  <p className="text-xs text-slate-500 italic py-2">
                    {rotationCount > 0 ? `${rotationCount} personnel on rotation — no apparatus linked to this station.` : 'No apparatus or personnel for this station.'}
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-2">
                      {apps.map(app => {
                        const people = peopleOnApparatus(app.id);
                        const reqs = app.staffing_requirements || [];
                        const reqSummary = reqs.map(r => `${r.count}× ${ROLE_ABBR[r.role] || r.label || r.role}`).join('  ·  ');
                        const openSlots = reqs.reduce((sum, r) => Math.max(0, (r.count || 0) - people.filter(p => p.role === r.role).length), 0);
                        return (
                          <Droppable key={app.id} droppableId={`apparatus:${app.id}`}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.droppableProps}
                                className={`rounded-lg border p-2.5 transition-all min-h-[80px] ${snapshot.isDraggingOver ? 'border-blue-400 bg-blue-500/15' : 'border-slate-600/50 bg-slate-900/40'}`}
                              >
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-white font-semibold text-sm flex items-center gap-1.5">
                                    <Truck className="w-3.5 h-3.5 text-blue-400" />{app.unit_id}
                                  </span>
                                  <span className="text-[10px] text-slate-400">{app.type}</span>
                                </div>
                                {reqSummary && <p className="text-[10px] text-slate-500 mb-1.5">{reqSummary}</p>}
                                <div className="space-y-1">
                                  {people.map((p, idx) => (
                                    <Draggable key={p.id} draggableId={p.id} index={idx}>
                                      {(prov, snap) => (
                                        <div
                                          ref={prov.innerRef}
                                          {...prov.draggableProps}
                                          {...prov.dragHandleProps}
                                          className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs border ${ROLE_COLORS[p.role] || 'bg-slate-700/50 text-slate-200 border-slate-600/40'} ${snap.isDragging ? 'shadow-lg opacity-80' : 'cursor-grab active:cursor-grabbing'}`}
                                        >
                                          <span className="font-medium text-white truncate flex-1">{p.employee_name}</span>
                                          <span className="text-[9px] opacity-70">{ROLE_ABBR[p.role] || ''}</span>
                                        </div>
                                      )}
                                    </Draggable>
                                  ))}
                                  {people.length === 0 && <p className="text-[10px] text-slate-600 italic py-1">Drag a person here</p>}
                                  {openSlots > 0 && people.length > 0 && <p className="text-[10px] text-amber-400/80 pt-0.5">+{openSlots} open slot{openSlots === 1 ? '' : 's'}</p>}
                                </div>
                                {provided.placeholder}
                              </div>
                            )}
                          </Droppable>
                        );
                      })}
                    </div>

                    {/* Unassigned pool */}
                    <Droppable droppableId={`unassigned:${station.id}`}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`mt-2 rounded-lg border border-dashed p-2 transition-all min-h-[44px] ${snapshot.isDraggingOver ? 'border-amber-400 bg-amber-500/10' : 'border-slate-600/40 bg-slate-900/20'}`}
                        >
                          <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Unassigned · Station {station.number}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {unassigned.map((p, idx) => (
                              <Draggable key={p.id} draggableId={p.id} index={idx}>
                                {(prov, snap) => (
                                  <div
                                    ref={prov.innerRef}
                                    {...prov.draggableProps}
                                    {...prov.dragHandleProps}
                                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs border ${ROLE_COLORS[p.role] || 'bg-slate-700/50 text-slate-200 border-slate-600/40'} ${snap.isDragging ? 'shadow-lg opacity-80' : 'cursor-grab active:cursor-grabbing'}`}
                                  >
                                    <span className="font-medium text-white">{p.employee_name}</span>
                                    <span className="text-[9px] opacity-70">{ROLE_ABBR[p.role] || ''}</span>
                                  </div>
                                )}
                              </Draggable>
                            ))}
                            {unassigned.length === 0 && <p className="text-[10px] text-slate-600 italic">All assigned</p>}
                            {provided.placeholder}
                          </div>
                        </div>
                      )}
                    </Droppable>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>
    </DragDropContext>
  );
}