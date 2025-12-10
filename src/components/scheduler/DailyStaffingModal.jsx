import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, GripVertical } from 'lucide-react';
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
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [moveData, setMoveData] = useState(null);

  const queryClient = useQueryClient();
  
  // Fetch time off requests for this date
  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['time-off-requests-date', date],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200),
    enabled: !!date
  });
  
  // Fetch shift swaps for this date
  const { data: shiftSwaps = [] } = useQuery({
    queryKey: ['shift-swaps-date', date],
    queryFn: () => base44.entities.ShiftSwap.list('-created_date', 100),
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
      setStartTime('07:00');
      setEndTime('19:00');
    }
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Staff moved');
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
  
  // Filter time-off and swaps for this date
  const dayTimeOff = timeOffRequests.filter(request => {
    const startDate = new Date(request.start_date);
    const endDate = new Date(request.end_date);
    const checkDate = new Date(dateStr);
    return checkDate >= startDate && checkDate <= endDate && request.status === 'approved';
  });
  
  // Get emails of people on approved time off
  const timeOffEmails = dayTimeOff.map(req => req.employee_email);
  
  // Filter out shifts for people on approved time off
  const dayShifts = shifts.filter(s => 
    s.start_date === dateStr && !timeOffEmails.includes(s.employee_email)
  );
  
  const daySwaps = shiftSwaps.filter(swap => 
    swap.my_shift_date === dateStr || swap.their_shift_date === dateStr
  );

  // Group shifts by station
  const shiftsByStation = dayShifts.reduce((acc, shift) => {
    const stationId = shift.station || 'unassigned';
    if (!acc[stationId]) acc[stationId] = [];
    acc[stationId].push(shift);
    return acc;
  }, {});

  // Sort shifts by role within each station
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

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, targetStationId) => {
    e.preventDefault();
    if (!draggedShift || draggedShift.station === targetStationId) {
      setDraggedShift(null);
      return;
    }
    
    // Immediately move the person to the new station
    const updatedData = {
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
    };
    
    updateShiftMutation.mutate({
      id: draggedShift.id,
      data: updatedData
    });
    
    // Show dialog to adjust time
    setMoveData({
      shift: draggedShift,
      targetStation: targetStationId,
      originalStation: draggedShift.station
    });
    setShowMoveDialog(true);
    setStartTime(draggedShift.start_time || '07:00');
    setEndTime(draggedShift.end_time || '19:00');
    setDraggedShift(null);
  };

  const handleConfirmMove = () => {
    if (!moveData) return;
    
    // Calculate hours worked
    const startHour = parseInt(startTime.split(':')[0]);
    const endHour = parseInt(endTime.split(':')[0]);
    let hoursWorked = endHour - startHour;
    if (hoursWorked < 0) hoursWorked += 24;
    
    // Update the moved shift with new times
    updateShiftMutation.mutate({
      id: moveData.shift.id,
      data: {
        employee_email: moveData.shift.employee_email,
        employee_name: moveData.shift.employee_name,
        shift_type: moveData.shift.shift_type,
        station: moveData.targetStation,
        role: moveData.shift.role,
        start_date: moveData.shift.start_date,
        end_date: moveData.shift.end_date,
        start_time: startTime,
        end_time: endTime,
        status: moveData.shift.status
      }
    });
    
    // If less than 24 hours, create duplicate at original station with remaining time
    if (hoursWorked < 24 && hoursWorked > 0) {
      createShiftMutation.mutate({
        employee_email: moveData.shift.employee_email,
        employee_name: moveData.shift.employee_name,
        shift_type: moveData.shift.shift_type,
        station: moveData.originalStation,
        role: moveData.shift.role,
        start_date: moveData.shift.start_date,
        end_date: moveData.shift.end_date,
        start_time: endTime,
        end_time: startTime,
        status: moveData.shift.status
      });
    }
    
    setShowMoveDialog(false);
    setMoveData(null);
    setStartTime('07:00');
    setEndTime('19:00');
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

  const getStationName = (stationId) => {
    if (stationId === 'unassigned') return 'Unassigned';
    const station = stations.find(s => s.id === stationId);
    return station ? `Station ${station.number}` : 'Unknown';
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-7xl max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle>Daily Staffing - {format(date, 'EEEE, MMM d, yyyy')}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 py-4">
            <div className="lg:col-span-2 space-y-4">
              {/* Add Staff Section */}
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                <h3 className="text-sm font-semibold mb-3">Add Staff</h3>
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
                    placeholder="Start"
                  />
                  <Input 
                    type="time" 
                    step="3600"
                    value={endTime} 
                    onChange={(e) => setEndTime(e.target.value)} 
                    className="bg-slate-700 border-slate-600 text-white text-xs"
                    placeholder="End"
                  />
                </div>
                <Button onClick={handleAddStaff} className="bg-indigo-600 hover:bg-indigo-700">
                  Assign
                </Button>
                </div>
              </div>

              {/* Current Staffing - Drag and Drop */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">Current Staffing (Drag to Move)</h3>
              
              {/* All Stations + Unassigned */}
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
                      className={`bg-slate-800/50 p-3 rounded-lg border-2 transition-colors ${
                        draggedShift ? 'border-blue-500/50 bg-slate-800/70' : 'border-slate-700'
                      }`}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, station.id)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-white">
                          {getStationName(station.id)}
                        </h4>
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
                          <p className="text-slate-500 text-xs py-2">Drop staff here or add above</p>
                        ) : (
                          stationShifts.map(shift => (
                            <div 
                              key={shift.id}
                              draggable="true"
                              onDragStart={(e) => handleDragStart(e, shift)}
                              onDragEnd={() => setDraggedShift(null)}
                              className="flex items-center gap-2 bg-slate-700/50 p-2 rounded border border-slate-600/50 cursor-move hover:bg-slate-700/70 transition-colors active:opacity-50"
                            >
                              <GripVertical className="w-4 h-4 text-slate-500" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-white text-sm font-medium truncate">
                                    {shift.employee_name}
                                  </span>
                                  <span className="text-xs text-slate-400 capitalize">
                                    • {getRoleLabel(shift.role)}
                                  </span>
                                </div>
                                {shift.start_time && shift.end_time && (
                                  <div className="text-xs text-slate-500">
                                    {shift.start_time} - {shift.end_time}
                                  </div>
                                )}
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 w-8 p-0 hover:bg-red-500/20"
                                onClick={() => deleteShiftMutation.mutate(shift.id)}
                              >
                                <X className="w-4 h-4 text-red-400" />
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

            {/* Right Sidebar - Time Off & Swaps */}
            <div className="space-y-4">
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                <h3 className="text-sm font-semibold mb-3 text-white">Time Off / Unavailable</h3>
                {dayTimeOff.length === 0 && daySwaps.length === 0 ? (
                  <p className="text-slate-500 text-xs">No absences or swaps</p>
                ) : (
                  <div className="space-y-2">
                    {dayTimeOff.map(request => (
                      <div key={request.id} className="bg-slate-700/50 p-2 rounded">
                        <div className="text-white text-sm font-medium">{request.employee_name}</div>
                        <div className="text-xs text-slate-400 capitalize">{request.leave_type}</div>
                        <div className={`text-xs mt-1 ${
                          request.status === 'approved' ? 'text-green-400' :
                          request.status === 'denied' ? 'text-red-400' :
                          'text-amber-400'
                        }`}>
                          Status: {request.status}
                        </div>
                        {request.reason && (
                          <div className="text-xs text-slate-500 mt-1 italic">"{request.reason}"</div>
                        )}
                      </div>
                    ))}
                    {daySwaps.map(swap => (
                      <div key={swap.id} className="bg-slate-700/50 p-2 rounded">
                        <div className="text-white text-sm font-medium">
                          {swap.my_shift_date === dateStr ? swap.requesting_employee_name : swap.target_employee_name}
                        </div>
                        <div className="text-xs text-slate-400">Swap Request</div>
                        <div className={`text-xs mt-1 ${
                          swap.status === 'approved' ? 'text-green-400' :
                          swap.status === 'declined' || swap.status === 'denied' ? 'text-red-400' :
                          'text-amber-400'
                        }`}>
                          Status: {swap.status}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Move Confirmation Dialog */}
      <Dialog open={showMoveDialog} onOpenChange={setShowMoveDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-md">
          <DialogHeader>
            <DialogTitle>Set Hours for Move</DialogTitle>
          </DialogHeader>
          {moveData && (
            <div className="space-y-4 py-4">
              <p className="text-sm text-slate-300">
                Moving <span className="font-semibold text-white">{moveData.shift.employee_name}</span> to{' '}
                <span className="font-semibold text-white">{getStationName(moveData.targetStation)}</span>
              </p>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Start Time (24h)</Label>
                  <Input 
                    type="time" 
                    step="3600"
                    value={startTime} 
                    onChange={(e) => setStartTime(e.target.value)} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">End Time (24h)</Label>
                  <Input 
                    type="time" 
                    step="3600"
                    value={endTime} 
                    onChange={(e) => setEndTime(e.target.value)} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={handleConfirmMove} className="flex-1 bg-indigo-600 hover:bg-indigo-700">
                  Confirm Move
                </Button>
                <Button 
                  onClick={() => {
                    setShowMoveDialog(false);
                    setMoveData(null);
                    setStartTime('07:00');
                    setEndTime('19:00');
                  }} 
                  variant="outline" 
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}