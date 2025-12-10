import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GripVertical, Trash2, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import UserSearchSelect from '../ui/UserSearchSelect';

const ROLE_ORDER = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

export default function DailyStaffingModal({ isOpen, onClose, date, stations, shifts, users }) {
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('19:00');
  const [draggedShift, setDraggedShift] = useState(null);
  const [dragOverStation, setDragOverStation] = useState(null);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [editingTime, setEditingTime] = useState(null);
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');

  const queryClient = useQueryClient();

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['time-off-requests-date', date],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200),
    enabled: !!date
  });

  const createShiftMutation = useMutation({
    mutationFn: (shiftData) => base44.entities.EmployeeShift.create(shiftData),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Staff assigned');
      setSelectedEmployee('');
      setSelectedStation('');
      setSelectedRole('');
    }
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
    }
  });

  const deleteShiftMutation = useMutation({
    mutationFn: (id) => base44.entities.EmployeeShift.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Staff removed');
    }
  });

  if (!date) return null;

  const dateStr = format(date, 'yyyy-MM-dd');

  const dayTimeOff = timeOffRequests.filter(request => {
    const startDate = new Date(request.start_date);
    const endDate = new Date(request.end_date);
    const checkDate = new Date(dateStr);
    return checkDate >= startDate && checkDate <= endDate && request.status === 'approved';
  });

  const timeOffEmails = dayTimeOff.map(req => req.employee_email);
  const dayShifts = shifts.filter(s => s.start_date === dateStr && !timeOffEmails.includes(s.employee_email));

  const shiftsByStation = dayShifts.reduce((acc, shift) => {
    const stationId = shift.station || 'unassigned';
    if (!acc[stationId]) acc[stationId] = [];
    acc[stationId].push(shift);
    return acc;
  }, {});

  Object.keys(shiftsByStation).forEach(stationId => {
    shiftsByStation[stationId].sort((a, b) => {
      const aOrder = ROLE_ORDER.indexOf(a.role);
      const bOrder = ROLE_ORDER.indexOf(b.role);
      return aOrder - bOrder;
    });
  });

  const assignedEmails = dayShifts.map(s => s.employee_email);
  const availableUsers = users.filter(u => !assignedEmails.includes(u.email));

  const handleAddStaff = () => {
    if (!selectedEmployee || !selectedStation || !selectedRole) {
      toast.error('Please fill all fields');
      return;
    }
    const user = users.find(u => u.email === selectedEmployee);
    createShiftMutation.mutate({
      employee_email: user.email,
      employee_name: user.full_name,
      shift_type: 'A',
      station: selectedStation,
      role: selectedRole,
      start_date: dateStr,
      end_date: dateStr,
      start_time: startTime,
      end_time: endTime,
      status: 'scheduled'
    });
  };

  const handleDragStart = (e, shift) => {
    setDraggedShift(shift);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, stationId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedShift && draggedShift.station !== stationId) {
      setDragOverStation(stationId);
    }
  };

  const handleDragLeave = () => {
    setDragOverStation(null);
  };

  const handleDrop = (e, targetStationId) => {
    e.preventDefault();
    setDragOverStation(null);
    
    if (!draggedShift || draggedShift.station === targetStationId) {
      setDraggedShift(null);
      return;
    }

    const employeeName = draggedShift.employee_name;
    const targetStationName = getStationName(targetStationId);

    updateShiftMutation.mutate({
      id: draggedShift.id,
      data: {
        employee_email: draggedShift.employee_email,
        employee_name: draggedShift.employee_name,
        shift_type: draggedShift.shift_type,
        station: targetStationId,
        role: draggedShift.role,
        start_date: draggedShift.start_date,
        end_date: draggedShift.end_date,
        start_time: draggedShift.start_time,
        end_time: draggedShift.end_time,
        status: draggedShift.status
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries(['employee-shifts']);
        toast.success(`${employeeName} moved to ${targetStationName}`);
      }
    });
    
    setDraggedShift(null);
  };

  const handleEditTime = (shift) => {
    setEditingTime(shift.id);
    setEditStartTime(shift.start_time || '07:00');
    setEditEndTime(shift.end_time || '19:00');
  };

  const handleSaveTime = (shift) => {
    updateShiftMutation.mutate({
      id: shift.id,
      data: {
        employee_email: shift.employee_email,
        employee_name: shift.employee_name,
        shift_type: shift.shift_type,
        station: shift.station,
        role: shift.role,
        start_date: shift.start_date,
        end_date: shift.end_date,
        start_time: editStartTime,
        end_time: editEndTime,
        status: shift.status
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries(['employee-shifts']);
        toast.success('Time updated');
        setEditingTime(null);
      }
    });
  };

  const getStationName = (stationId) => {
    if (stationId === 'unassigned') return 'Unassigned';
    const station = stations.find(s => s.id === stationId);
    return station ? `Station ${station.number}` : 'Unknown';
  };

  const getRoleLabel = (role) => {
    const labels = {
      captain: 'Captain',
      engineer: 'Engineer',
      firefighter: 'Firefighter',
      paramedic: 'Paramedic',
      emt: 'EMT'
    };
    return labels[role] || role;
  };

  const getLeaveTypeColor = (leaveType) => {
    const colors = {
      vacation: 'bg-blue-500/20 border-blue-500/50 text-blue-300',
      sick: 'bg-red-500/20 border-red-500/50 text-red-300',
      fmla: 'bg-purple-500/20 border-purple-500/50 text-purple-300',
      personal: 'bg-green-500/20 border-green-500/50 text-green-300',
      training: 'bg-amber-500/20 border-amber-500/50 text-amber-300',
      other: 'bg-slate-500/20 border-slate-500/50 text-slate-300'
    };
    return colors[leaveType] || colors.other;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-7xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Daily Staffing - {format(date, 'EEEE, MMM d, yyyy')}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 py-4">
          <div className="lg:col-span-2 space-y-4">
            {/* Add Staff Section */}
            <div className="bg-slate-800/50 rounded-lg border border-slate-700">
              <button 
                onClick={() => setShowAddStaff(!showAddStaff)}
                className="w-full p-3 flex items-center justify-between hover:bg-slate-700/30 transition-colors rounded-lg"
              >
                <h3 className="text-sm font-semibold">Add Staff</h3>
                {showAddStaff ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showAddStaff && (
                <div className="p-4 pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                    <UserSearchSelect
                      users={availableUsers}
                      value={selectedEmployee}
                      onValueChange={setSelectedEmployee}
                      placeholder="Select employee"
                      className="bg-slate-700 border-slate-600 text-white w-full"
                    />
                    <Select value={selectedStation} onValueChange={setSelectedStation}>
                      <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                        <SelectValue placeholder="Select station" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-700 border-slate-600">
                        {stations.map(station => (
                          <SelectItem key={station.id} value={station.id}>Station {station.number}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={selectedRole} onValueChange={setSelectedRole}>
                      <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-700 border-slate-600">
                        <SelectItem value="captain">Captain</SelectItem>
                        <SelectItem value="engineer">Engineer</SelectItem>
                        <SelectItem value="firefighter">Firefighter</SelectItem>
                        <SelectItem value="paramedic">Paramedic</SelectItem>
                        <SelectItem value="emt">EMT</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                      <Input 
                        type="time" 
                        step="3600"
                        value={startTime} 
                        onChange={(e) => setStartTime(e.target.value)} 
                        className="bg-slate-700 border-slate-600 text-white text-xs"
                      />
                      <Input 
                        type="time" 
                        step="3600"
                        value={endTime} 
                        onChange={(e) => setEndTime(e.target.value)} 
                        className="bg-slate-700 border-slate-600 text-white text-xs"
                      />
                    </div>
                    <Button onClick={handleAddStaff} className="bg-indigo-600 hover:bg-indigo-700">
                      Assign
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Current Staffing - Drag and Drop */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Current Staffing (Drag to Move)</h3>
              
              {[...stations, { id: 'unassigned', number: 'N/A' }].map(station => {
                const stationShifts = shiftsByStation[station.id] || [];
                const stationData = stations.find(s => s.id === station.id);
                const minStaffing = stationData?.min_staffing 
                  ? Object.values(stationData.min_staffing).reduce((sum, val) => sum + (val || 0), 0) 
                  : 0;
                const currentStaffing = stationShifts.length;
                const meetsMin = station.id === 'unassigned' || currentStaffing >= minStaffing;

                return (
                  <div 
                    key={station.id}
                    className={`bg-slate-800/50 p-3 rounded-lg border-2 transition-all ${
                      dragOverStation === station.id && draggedShift?.station !== station.id
                        ? 'border-blue-400 bg-blue-500/20 shadow-lg shadow-blue-500/50' 
                        : 'border-slate-700'
                    }`}
                    onDragOver={(e) => handleDragOver(e, station.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, station.id)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-white">{getStationName(station.id)}</h4>
                      {station.id !== 'unassigned' && (
                        <span className={`text-xs px-2 py-1 rounded ${
                          meetsMin ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {currentStaffing}/{minStaffing}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {stationShifts.length === 0 ? (
                        <p className="text-slate-500 text-xs py-2">Drop staff here</p>
                      ) : (
                        stationShifts.map(shift => (
                          <div 
                            key={shift.id}
                            draggable={editingTime !== shift.id}
                            onDragStart={(e) => handleDragStart(e, shift)}
                            onDragEnd={() => setDraggedShift(null)}
                            className="flex items-center gap-2 p-2 rounded border cursor-move hover:bg-slate-700/70 transition-colors bg-slate-700/50 border-slate-600/50"
                          >
                            <GripVertical className="w-4 h-4 text-slate-500 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-white">{shift.employee_name}</span>
                                <span className="text-xs text-slate-400">• {getRoleLabel(shift.role)}</span>
                              </div>
                              {editingTime === shift.id ? (
                                <div className="flex gap-2 mt-1">
                                  <Input 
                                    type="time" 
                                    step="3600"
                                    value={editStartTime}
                                    onChange={(e) => setEditStartTime(e.target.value)}
                                    className="bg-slate-600 border-slate-500 text-white text-xs h-7"
                                  />
                                  <Input 
                                    type="time" 
                                    step="3600"
                                    value={editEndTime}
                                    onChange={(e) => setEditEndTime(e.target.value)}
                                    className="bg-slate-600 border-slate-500 text-white text-xs h-7"
                                  />
                                  <Button 
                                    size="sm" 
                                    onClick={() => handleSaveTime(shift)}
                                    className="h-7 px-2 bg-green-600 hover:bg-green-700 text-xs"
                                  >
                                    Save
                                  </Button>
                                </div>
                              ) : (
                                <div className="text-xs text-slate-500">
                                  {shift.start_time} - {shift.end_time}
                                </div>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 hover:bg-blue-500/20 flex-shrink-0"
                              onClick={() => handleEditTime(shift)}
                            >
                              <Clock className="w-4 h-4 text-blue-400" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 hover:bg-red-500/20 flex-shrink-0"
                              onClick={() => deleteShiftMutation.mutate(shift.id)}
                            >
                              <Trash2 className="w-4 h-4 text-red-400" />
                            </Button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Sidebar - Time Off */}
          <div className="space-y-4">
            <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
              <h3 className="text-sm font-semibold mb-3 text-white">Time Off / Unavailable</h3>
              {dayTimeOff.length === 0 ? (
                <p className="text-slate-500 text-xs">No absences</p>
              ) : (
                <div className="space-y-2">
                  {dayTimeOff.map(request => (
                    <div key={request.id} className={`p-2 rounded border ${getLeaveTypeColor(request.leave_type)}`}>
                      <div className="text-white text-sm font-medium">{request.employee_name}</div>
                      <div className="text-xs capitalize font-semibold mt-1">{request.leave_type.replace('_', ' ')}</div>
                      {request.hours_requested && (
                        <div className="text-xs mt-1 opacity-90">{request.hours_requested} hours</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}