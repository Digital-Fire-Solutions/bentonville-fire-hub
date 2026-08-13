import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronDown, ChevronUp, Truck } from 'lucide-react';
import UserSearchSelect from '../../ui/UserSearchSelect';
import { ROLE_ORDER, getStationName, ROLE_ABBR } from '../../../constants/scheduler';
import StaffChip from './StaffChip';

export default function StationStaffingWidget({
  stations,
  shifts,
  users,
  departmentRanks = [],
  dateStr,
  isAdmin,
  currentUser,
  onCreateShift,
  onUpdateShift,
  onDeleteShift,
  onManualMove,
  onOpenShift,
  getDisplayName,
  currentShiftType,
  draggedShift,
  setDraggedShift,
  handleDragStart
}) {
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('19:00');
  const [dragOver, setDragOver] = useState(null);

  const { data: apparatus = [] } = useQuery({
    queryKey: ['apparatus-active'],
    queryFn: () => base44.entities.Apparatus.filter({ is_active: true }),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const apparatusByStation = useMemo(() => {
    const m = {};
    apparatus.forEach(a => { const sid = a.station_id || 'unassigned'; (m[sid] = m[sid] || []).push(a); });
    Object.values(m).forEach(arr => arr.sort((a, b) => (a.unit_id || '').localeCompare(b.unit_id || '')));
    return m;
  }, [apparatus]);

  const availableUsers = useMemo(() => {
    const assignedEmails = new Set(shifts.map(s => s.employee_email));
    return users.filter(u => !assignedEmails.has(u.email));
  }, [shifts, users]);

  const handleAddStaff = () => {
    if (!selectedEmployee || !selectedStation || !selectedRole) return;
    const user = users.find(u => u.email === selectedEmployee);
    onCreateShift({
      employee_email: user.email,
      employee_name: user.full_name,
      shift_type: currentShiftType,
      station: selectedStation,
      role: selectedRole,
      start_date: dateStr,
      end_date: dateStr,
      start_time: startTime,
      end_time: endTime,
      status: 'scheduled'
    });
    setSelectedEmployee('');
    setSelectedStation('');
    setSelectedRole('');
  };

  const persistShift = (shift, overrides) => {
    const isAuto = shift.is_auto_generated || String(shift.id || '').startsWith('auto-');
    const payload = {
      employee_email: shift.employee_email,
      employee_name: shift.employee_name,
      shift_type: shift.shift_type,
      role: shift.role,
      start_date: dateStr,
      end_date: dateStr,
      start_time: shift.start_time || '07:00',
      end_time: shift.end_time || '07:00',
      status: 'scheduled',
      ...overrides,
    };
    if (isAuto) onCreateShift(payload);
    else onUpdateShift(shift.id, overrides);
  };

  const onDropApparatus = (e, app) => {
    e.preventDefault();
    setDragOver(null);
    if (!draggedShift) return;
    if (draggedShift.apparatus_id === app.id && draggedShift.station === app.station_id) { setDraggedShift(null); return; }
    persistShift(draggedShift, { apparatus_id: app.id, station: app.station_id });
    setDraggedShift(null);
  };

  const onDropUnassigned = (e, stationId) => {
    e.preventDefault();
    setDragOver(null);
    if (!draggedShift) return;
    if (!draggedShift.apparatus_id && draggedShift.station === stationId) { setDraggedShift(null); return; }
    persistShift(draggedShift, { apparatus_id: '', station: stationId });
    setDraggedShift(null);
  };

  const chipProps = (shift) => ({
    shift,
    users,
    departmentRanks,
    isAdmin,
    getDisplayName,
    dateStr,
    onCreateShift,
    onDeleteShift,
    onManualMove,
    onDragStart: isAdmin ? (e) => handleDragStart(e, shift) : undefined,
    onDragEnd: () => setDraggedShift(null),
  });

  return (
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 h-full flex flex-col">
      <div className="p-2 border-b border-slate-700/50 flex items-center justify-between flex-shrink-0">
        <h3 className="text-sm font-semibold">Station Staffing</h3>
        {isAdmin && <span className="text-[10px] text-slate-400">Drag staff onto an apparatus</span>}
      </div>

      <div className="p-2 space-y-2 overflow-y-auto flex-1">
        {isAdmin && (
          <div className="bg-slate-800/50 rounded border border-slate-700/50">
            <button
              onClick={() => setShowAddStaff(!showAddStaff)}
              className="w-full p-2 flex items-center justify-between hover:bg-slate-700/30 transition-colors rounded"
            >
              <span className="text-xs font-semibold">Add Staff</span>
              {showAddStaff ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {showAddStaff && (
              <div className="p-2 pt-0">
                <div className="grid grid-cols-2 gap-2">
                  <UserSearchSelect
                    users={availableUsers}
                    value={selectedEmployee}
                    onValueChange={setSelectedEmployee}
                    placeholder="Employee"
                    className="bg-slate-700 border-slate-600 text-white w-full text-xs h-8"
                  />
                  <Select value={selectedStation} onValueChange={setSelectedStation}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs h-8">
                      <SelectValue placeholder="Station" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-700 border-slate-600">
                      {stations.map(station => (
                        <SelectItem key={station.id} value={station.id} className="text-xs">Station {station.number}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={selectedRole} onValueChange={setSelectedRole}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs h-8">
                      <SelectValue placeholder="Role" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-700 border-slate-600">
                      {ROLE_ORDER.map(r => <SelectItem key={r} value={r} className="text-xs capitalize">{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button onClick={handleAddStaff} className="bg-indigo-600 hover:bg-indigo-700 text-xs h-8">
                    Assign
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[...stations].sort((a, b) => (a.number || 0) - (b.number || 0)).map(station => {
            const stationShifts = shifts.filter(s => s.station === station.id);
            const minStaffing = typeof station?.min_staffing === 'object' && station.min_staffing !== null
              ? Object.values(station.min_staffing).reduce((sum, val) => sum + (val || 0), 0)
              : (Number(station?.min_staffing) || 0);
            const currentStaffing = stationShifts.length;
            const meetsMin = currentStaffing >= minStaffing;
            const stationColor = station.color || 'bg-blue-600';
            const borderColor = stationColor.replace('bg-', 'border-');
            const stationApps = apparatusByStation[station.id] || [];
            const unassigned = stationShifts.filter(s => !s.apparatus_id).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));

            return (
              <div
                key={station.id}
                className={`bg-slate-800/50 p-2 rounded-lg border-l-4 ${borderColor} transition-all duration-200 relative overflow-hidden shadow-md`}
              >
                <div className={`absolute inset-0 ${stationColor} opacity-5 pointer-events-none`} />
                <div className={`absolute top-0 right-0 ${stationColor} w-12 h-12 rounded-full opacity-10 -mr-4 -mt-4 pointer-events-none`} />
                <div className="flex items-center justify-between mb-1.5 relative z-10">
                  <div className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-md ${stationColor} flex items-center justify-center text-[10px] font-bold text-white shadow-lg border border-white/10`}>
                      {station.number}
                    </div>
                    <h4 className="font-semibold text-white text-xs">{getStationName(stations, station.id)}</h4>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${meetsMin ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                    {currentStaffing}/{minStaffing}
                  </span>
                </div>

                {stationApps.length === 0 && unassigned.length === 0 ? (
                  <p className="text-slate-500 text-[10px] py-1">No apparatus or staff</p>
                ) : (
                  <div className="space-y-1.5 relative z-10">
                    {stationApps.map(app => {
                      const appPeople = stationShifts
                        .filter(s => s.apparatus_id === app.id)
                        .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
                      const reqs = app.staffing_requirements || [];
                      const reqSummary = reqs.map(r => `${r.count}× ${ROLE_ABBR[r.role] || r.label || r.role}`).join('  ·  ');
                      const over = dragOver === `app:${app.id}`;
                      return (
                        <div
                          key={app.id}
                          onDragOver={isAdmin ? (e) => { e.preventDefault(); setDragOver(`app:${app.id}`); } : undefined}
                          onDragLeave={() => setDragOver(null)}
                          onDrop={isAdmin ? (e) => onDropApparatus(e, app) : undefined}
                          className={`rounded-md border p-1.5 transition-all ${over ? 'border-blue-400 bg-blue-500/15' : 'border-slate-600/40 bg-slate-900/30'}`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[11px] font-semibold text-white flex items-center gap-1">
                              <Truck className="w-3 h-3 text-blue-400" />{app.unit_id}
                            </span>
                            <span className="text-[9px] text-slate-400">{app.type}</span>
                          </div>
                          {reqSummary && <p className="text-[9px] text-slate-500 mb-1">{reqSummary}</p>}
                          <div className="space-y-1 min-h-[18px]">
                            {appPeople.length === 0
                              ? <p className="text-[9px] text-slate-600 italic">Drop staff here</p>
                              : appPeople.map(shift => <StaffChip key={shift.id} {...chipProps(shift)} />)}
                          </div>
                        </div>
                      );
                    })}

                    {/* Unassigned pool for the station */}
                    <div
                      onDragOver={isAdmin ? (e) => { e.preventDefault(); setDragOver(`unassigned:${station.id}`); } : undefined}
                      onDragLeave={() => setDragOver(null)}
                      onDrop={isAdmin ? (e) => onDropUnassigned(e, station.id) : undefined}
                      className={`rounded-md border border-dashed p-1.5 transition-all min-h-[28px] ${dragOver === `unassigned:${station.id}` ? 'border-amber-400 bg-amber-500/10' : 'border-slate-600/40 bg-slate-900/20'}`}
                    >
                      <p className="text-[9px] text-slate-500 uppercase tracking-wider mb-1">Unassigned</p>
                      <div className="space-y-1">
                        {unassigned.length === 0
                          ? <p className="text-[9px] text-slate-600 italic">All assigned</p>
                          : unassigned.map(shift => <StaffChip key={shift.id} {...chipProps(shift)} />)}
                      </div>
                    </div>
                  </div>
                )}

                {!meetsMin && (
                  <Button
                    size="sm"
                    onClick={() => onOpenShift(station.id)}
                    className="w-full mt-1.5 bg-green-600 hover:bg-green-700 text-white text-[10px] h-6 relative z-10"
                  >
                    Open Shift
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}