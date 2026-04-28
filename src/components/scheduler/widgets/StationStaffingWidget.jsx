import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GripVertical, ChevronDown, ChevronUp, ArrowRight, GripHorizontal } from 'lucide-react';
import UserSearchSelect from '../../ui/UserSearchSelect';
import { ROLE_ORDER, getRoleLabel, getStationName, ROLE_COLORS } from '../../../constants/scheduler';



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
  draggedShift,
  setDraggedShift,
  dragOverStation,
  setDragOverStation,
  handleDragStart,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  getDisplayName,
  collapsed,
  onToggleCollapse,
  currentShiftType
}) {
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('19:00');

  const shiftsByStation = useMemo(() => {
    const acc = shifts.reduce((map, shift) => {
      const stationId = shift.station || 'unassigned';
      if (!map[stationId]) map[stationId] = [];
      map[stationId].push(shift);
      return map;
    }, {});
    Object.values(acc).forEach(arr => arr.sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)));
    return acc;
  }, [shifts]);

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



  return (
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 h-full flex flex-col">
      <div className="p-2 border-b border-slate-700/50 flex items-center justify-between flex-shrink-0">
        <h3 className="text-sm font-semibold">Station Staffing</h3>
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
            const stationShifts = shiftsByStation[station.id] || [];
            const minStaffing = typeof station?.min_staffing === 'object' && station.min_staffing !== null
              ? Object.values(station.min_staffing).reduce((sum, val) => sum + (val || 0), 0)
              : (Number(station?.min_staffing) || 0);
            const currentStaffing = stationShifts.length;
            const meetsMin = currentStaffing >= minStaffing;
            const stationColor = station.color || 'bg-blue-600';
          const borderColor = stationColor.replace('bg-', 'border-');
          
          return (
              <div 
                key={station.id}
                className={`bg-slate-800/50 p-2 rounded-lg border-l-4 ${borderColor} transition-all duration-200 relative overflow-hidden shadow-md ${
                  dragOverStation === station.id && draggedShift?.station !== station.id
                    ? 'ring-2 ring-blue-400 shadow-lg shadow-blue-500/50' 
                    : draggedShift && draggedShift.station !== station.id
                    ? 'opacity-70' 
                    : ''
                }`}
                onDragOver={(e) => handleDragOver(e, station.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, station.id)}
              >
                <>
                  <div className={`absolute inset-0 ${stationColor} opacity-5 pointer-events-none`} />
                  <div className={`absolute top-0 right-0 ${stationColor} w-12 h-12 rounded-full opacity-10 -mr-4 -mt-4 pointer-events-none`} />
                </>
                <div className="flex items-center justify-between mb-1 relative z-10">
                  <div className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-md ${stationColor} flex items-center justify-center text-[10px] font-bold text-white shadow-lg border border-white/10`}>
                      {station.number}
                    </div>
                    <h4 className="font-semibold text-white text-xs">
                      {getStationName(stations, station.id)}
                    </h4>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                    meetsMin ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                  }`}>
                    {currentStaffing}/{minStaffing}
                  </span>
                </div>
                <div className="space-y-1">
                  {stationShifts.length === 0 ? (
                    <p className="text-slate-500 text-[10px] py-1">Drop staff here</p>
                  ) : (
                    stationShifts.map(shift => (
                      <div 
                        key={shift.id}
                        draggable={isAdmin}
                        onDragStart={(e) => {
                          handleDragStart(e, shift);
                        }}
                        onDragEnd={() => setDraggedShift(null)}
                        className={`flex items-center gap-1 p-1.5 rounded border transition-colors bg-slate-700/50 border-slate-600/50 ${
                          isAdmin ? 'cursor-move hover:bg-slate-700/70 active:opacity-50' : ''
                        }`}
                      >
                        <GripVertical className="w-3 h-3 text-slate-500 flex-shrink-0 pointer-events-none" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="text-xs font-medium truncate text-white">
                              {getDisplayName(shift.employee_email, shift.employee_name)}
                            </span>
                            {(() => {
                              const user = users.find(u => u.email === shift.employee_email);
                              const rank = departmentRanks.find(r => r.id === user?.department_rank_id);
                              const emsLevel = user?.ems_level;
                              // Rank badge: use rank's own tailwind color or fallback from ROLE_COLORS
                              const rankColor = rank?.color
                                ? `${rank.color} text-white`
                                : (ROLE_COLORS[shift.role] || 'bg-slate-600/50 text-slate-300');
                              return (
                                <span className="flex items-center gap-1 flex-wrap">
                                  <span className={`text-[9px] px-1.5 py-0.5 rounded border font-medium ${rankColor}`}>
                                    {rank ? (rank.abbreviation || rank.name) : getRoleLabel(shift.role)}
                                  </span>
                                  {emsLevel && (
                                    <span className={`text-[9px] px-1.5 py-0.5 rounded border font-medium ${
                                      emsLevel?.toLowerCase().includes('paramedic')
                                        ? 'bg-yellow-500/20 border-yellow-400/50 text-yellow-300'
                                        : 'bg-white/10 border-white/30 text-white'
                                    }`}>
                                      {emsLevel}
                                    </span>
                                  )}
                                </span>
                              );
                            })()}
                          </div>
                          {shift.start_time && shift.end_time && (
                            <div className="text-[10px] text-slate-500">
                              {shift.start_time}-{shift.end_time}
                            </div>
                          )}
                        </div>
                        {isAdmin && (
                          <>
                            <Select
                              value=""
                              onValueChange={(value) => {
                                if (value === 'delete') {
                                  onDeleteShift(shift.id);
                                } else {
                                  onCreateShift({
                                    employee_email: shift.employee_email,
                                    employee_name: shift.employee_name,
                                    shift_type: value,
                                    station: shift.station,
                                    role: shift.role,
                                    start_date: dateStr,
                                    end_date: dateStr,
                                    start_time: shift.start_time || '07:00',
                                    end_time: shift.end_time || '19:00',
                                    status: 'scheduled'
                                  });
                                  onDeleteShift(shift.id);
                                }
                              }}
                            >
                              <SelectTrigger 
                                className="h-6 w-6 p-0 border-0 hover:bg-slate-600/50 flex-shrink-0"
                                draggable={false}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                              >
                                <GripHorizontal className="w-3 h-3 text-slate-400 pointer-events-none" />
                              </SelectTrigger>
                              <SelectContent className="bg-slate-700 border-slate-600">
                                <SelectItem value="move" disabled className="text-xs font-semibold">Change To:</SelectItem>
                                <SelectItem value="Vacation" className="text-xs">Vacation</SelectItem>
                                <SelectItem value="Training" className="text-xs">Training</SelectItem>
                                <SelectItem value="Kelly Day" className="text-xs">Kelly Day</SelectItem>
                                <SelectItem value="Other" className="text-xs">Sick Leave</SelectItem>
                                <SelectItem value="delete" className="text-xs text-red-400">Remove</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 w-6 p-0 hover:bg-blue-500/20 flex-shrink-0"
                              draggable={false}
                              onMouseDown={(e) => e.stopPropagation()}
                              onTouchStart={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                onManualMove(shift);
                              }}
                            >
                              <ArrowRight className="w-3 h-3 text-blue-400 pointer-events-none" />
                            </Button>
                          </>
                        )}
                      </div>
                    ))
                  )}
                  {!meetsMin && (
                    <Button
                      size="sm"
                      onClick={() => onOpenShift(station.id)}
                      className="w-full mt-1 bg-green-600 hover:bg-green-700 text-white text-[10px] h-6"
                    >
                      Open Shift
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
    </div>
  );
}