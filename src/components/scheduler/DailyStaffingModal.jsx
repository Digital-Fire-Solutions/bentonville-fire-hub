import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, GripVertical, Trash2, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import UserSearchSelect from '../ui/UserSearchSelect';

const ROLE_ORDER = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

export default function DailyStaffingModal({ isOpen, onClose, date, stations, shifts, users }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('19:00');
  const [draggedShift, setDraggedShift] = useState(null);
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [moveData, setMoveData] = useState(null);
  const [dragOverStation, setDragOverStation] = useState(null);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [manualMoveShift, setManualMoveShift] = useState(null);
  const [manualMoveStation, setManualMoveStation] = useState('');
  const [manualMoveStartTime, setManualMoveStartTime] = useState('07:00');
  const [manualMoveEndTime, setManualMoveEndTime] = useState('19:00');
  const [moveStartTime, setMoveStartTime] = useState('07:00');
  const [moveEndTime, setMoveEndTime] = useState('19:00');
  const [showOpenShiftDialog, setShowOpenShiftDialog] = useState(false);
  const [openShiftStation, setOpenShiftStation] = useState(null);
  const [openShiftRole, setOpenShiftRole] = useState('');
  const [openShiftStartTime, setOpenShiftStartTime] = useState('07:00');
  const [openShiftEndTime, setOpenShiftEndTime] = useState('19:00');
  const [showStandbyDialog, setShowStandbyDialog] = useState(false);
  const [standbyForm, setStandbyForm] = useState({
    event_name: 'Standby Event',
    location: '',
    start_time: '07:00',
    end_time: '19:00',
    description: '',
    personnel_needed: 1,
    roles_needed: []
  });

  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';
  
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

  // Fetch user preferences for display names
  const { data: userPreferences = [] } = useQuery({
    queryKey: ['user-preferences-all'],
    queryFn: () => base44.entities.UserPreferences.list(),
    staleTime: 30 * 60 * 1000
  });

  // Fetch standby events for this date
  const { data: standbyEvents = [] } = useQuery({
    queryKey: ['standby-events', date],
    queryFn: () => base44.entities.StandbyEvent.list(),
    enabled: !!date
  });

  const createShiftMutation = useMutation({
    mutationFn: (shiftData) => base44.entities.EmployeeShift.create(shiftData),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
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
    }
  });

  const deleteShiftMutation = useMutation({
    mutationFn: (id) => base44.entities.EmployeeShift.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Staff removed');
    }
  });

  const createStandbyMutation = useMutation({
    mutationFn: async (standbyData) => {
      // First create the event in the Events calendar
      const eventData = {
        title: standbyData.event_name,
        date: standbyData.date,
        time: standbyData.start_time,
        location: standbyData.location,
        description: standbyData.description,
        type: 'general'
      };
      const event = await base44.entities.Event.create(eventData);
      
      // Then create the standby event with reference to the calendar event
      return base44.entities.StandbyEvent.create({
        ...standbyData,
        event_id: event.id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['standby-events']);
      queryClient.invalidateQueries(['events']);
      toast.success('Standby event created');
      setShowStandbyDialog(false);
      setStandbyForm({
        event_name: 'Standby Event',
        location: '',
        start_time: '07:00',
        end_time: '19:00',
        description: '',
        personnel_needed: 1,
        roles_needed: []
      });
    }
  });

  const deleteStandbyMutation = useMutation({
    mutationFn: async (standby) => {
      // Delete the calendar event if it exists
      if (standby.event_id) {
        await base44.entities.Event.delete(standby.event_id);
      }
      return base44.entities.StandbyEvent.delete(standby.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['standby-events']);
      queryClient.invalidateQueries(['events']);
      toast.success('Standby event removed');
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

  const dayStandbyEvents = standbyEvents.filter(event => event.date === dateStr);

  // Helper to get display name from preferences or fall back to full_name
  const getDisplayName = (email, fullName) => {
    const prefs = userPreferences.find(p => p.created_by === email);
    return prefs?.chat_display_name || fullName;
  };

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
    toast.success('Staff assigned');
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
  
  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOverStation(null);
  };

  const handleDrop = (e, targetStationId) => {
    e.preventDefault();
    setDragOverStation(null);
    if (!draggedShift || draggedShift.station === targetStationId) {
      setDraggedShift(null);
      return;
    }
    
    // Open dialog to select hours
    setMoveData({
      shift: draggedShift,
      targetStation: targetStationId
    });
    setShowMoveDialog(true);
    setDraggedShift(null);
  };

  const handleManualMove = (shift) => {
    setManualMoveShift(shift);
    setManualMoveStation('');
    setManualMoveStartTime(shift.start_time || '07:00');
    setManualMoveEndTime(shift.end_time || '19:00');
  };

  const calculateShiftDuration = (start, end) => {
    const [startHour, startMin] = start.split(':').map(Number);
    const [endHour, endMin] = end.split(':').map(Number);
    let duration = (endHour * 60 + endMin) - (startHour * 60 + startMin);
    if (duration < 0) duration += 24 * 60;
    return duration / 60;
  };

  const handleConfirmMove = () => {
    if (!moveData) return;

    const { shift, targetStation } = moveData;
    const employeeName = shift.employee_name;
    const duration = calculateShiftDuration(moveStartTime, moveEndTime);

    // Create the new shift at target station
    const newShiftData = {
      employee_email: shift.employee_email,
      employee_name: shift.employee_name,
      shift_type: shift.shift_type,
      station: targetStation,
      role: shift.role,
      start_date: shift.start_date,
      end_date: shift.end_date,
      start_time: moveStartTime,
      end_time: moveEndTime,
      status: 'scheduled'
    };

    // If duration < 24 hours, leave behind the remaining hours
    if (duration < 24) {
      // Create moved shift
      createShiftMutation.mutate(newShiftData, {
        onSuccess: () => {
          // Create remaining shift at original station with opposite hours
          const remainingShiftData = {
            employee_email: shift.employee_email,
            employee_name: shift.employee_name,
            shift_type: shift.shift_type,
            station: shift.station,
            role: shift.role,
            start_date: shift.start_date,
            end_date: shift.end_date,
            start_time: moveEndTime,
            end_time: moveStartTime,
            status: 'scheduled'
          };
          
          createShiftMutation.mutate(remainingShiftData, {
            onSuccess: () => {
              toast.success(`${employeeName} moved to ${getStationName(targetStation)} for ${duration}h`);
            }
          });
        }
      });
    } else {
      // Full 24h move - just create at new station
      createShiftMutation.mutate(newShiftData, {
        onSuccess: () => {
          toast.success(`${employeeName} moved to ${getStationName(targetStation)}`);
        }
      });
    }

    setShowMoveDialog(false);
    setMoveData(null);
  };

  const handleConfirmManualMove = () => {
    if (!manualMoveShift || !manualMoveStation) {
      toast.error('Please select a station');
      return;
    }

    const employeeName = manualMoveShift.employee_name;
    const targetStation = manualMoveStation;
    const duration = calculateShiftDuration(manualMoveStartTime, manualMoveEndTime);

    const newShiftData = {
      employee_email: manualMoveShift.employee_email,
      employee_name: manualMoveShift.employee_name,
      shift_type: manualMoveShift.shift_type,
      station: targetStation,
      role: manualMoveShift.role,
      start_date: manualMoveShift.start_date,
      end_date: manualMoveShift.end_date,
      start_time: manualMoveStartTime,
      end_time: manualMoveEndTime,
      status: 'scheduled'
    };

    if (duration < 24) {
      // Create moved shift
      createShiftMutation.mutate(newShiftData, {
        onSuccess: () => {
          // Create remaining shift at original station with opposite hours
          const remainingShiftData = {
            employee_email: manualMoveShift.employee_email,
            employee_name: manualMoveShift.employee_name,
            shift_type: manualMoveShift.shift_type,
            station: manualMoveShift.station,
            role: manualMoveShift.role,
            start_date: manualMoveShift.start_date,
            end_date: manualMoveShift.end_date,
            start_time: manualMoveEndTime,
            end_time: manualMoveStartTime,
            status: 'scheduled'
          };
          
          createShiftMutation.mutate(remainingShiftData, {
            onSuccess: () => {
              setManualMoveShift(null);
              toast.success(`${employeeName} moved to ${getStationName(targetStation)} for ${duration}h`);
            }
          });
        }
      });
    } else {
      // Full 24h move
      createShiftMutation.mutate(newShiftData, {
        onSuccess: () => {
          setManualMoveShift(null);
          toast.success(`${employeeName} moved to ${getStationName(targetStation)}`);
        }
      });
    }
  };

  const handleOpenShiftSignup = (stationId) => {
    setOpenShiftStation(stationId);
    setOpenShiftRole('');
    setOpenShiftStartTime('07:00');
    setOpenShiftEndTime('19:00');
    setShowOpenShiftDialog(true);
  };

  const handleConfirmOpenShift = () => {
    if (!openShiftRole || !currentUser) {
      toast.error('Please select a role');
      return;
    }

    createShiftMutation.mutate({
      employee_email: currentUser.email,
      employee_name: currentUser.full_name,
      shift_type: 'A',
      station: openShiftStation,
      role: openShiftRole,
      start_date: dateStr,
      end_date: dateStr,
      start_time: openShiftStartTime,
      end_time: openShiftEndTime,
      status: 'scheduled'
    }, {
      onSuccess: () => {
        setShowOpenShiftDialog(false);
        toast.success('You signed up for the open shift');
      }
    });
  };

  const handleCreateStandby = () => {
    if (!standbyForm.event_name || !standbyForm.personnel_needed) {
      toast.error('Please fill required fields');
      return;
    }
    createStandbyMutation.mutate({
      ...standbyForm,
      date: dateStr,
      signups: []
    });
  };

  const handleStandbySignup = (standbyEvent, role) => {
    if (!currentUser) return;
    
    const existingSignup = standbyEvent.signups?.find(s => s.employee_email === currentUser.email);
    if (existingSignup) {
      toast.error('You already signed up for this event');
      return;
    }

    const roleSignups = standbyEvent.signups?.filter(s => s.role === role) || [];
    if (roleSignups.length >= 1) {
      toast.error('This role is already filled');
      return;
    }

    const updatedSignups = [...(standbyEvent.signups || []), {
      employee_email: currentUser.email,
      employee_name: currentUser.full_name,
      role: role
    }];

    updateStandbyMutation.mutate({
      id: standbyEvent.id,
      data: { signups: updatedSignups }
    });
  };

  const updateStandbyMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.StandbyEvent.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['standby-events']);
      toast.success('Signed up for standby event');
    }
  });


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
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-7xl max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle>Daily Staffing - {format(date, 'EEEE, MMM d, yyyy')}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 py-4">
            <div className="space-y-4">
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
              )}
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
                      className={`bg-slate-800/50 p-3 rounded-lg border-2 transition-all duration-200 ${
                        dragOverStation === station.id && draggedShift?.station !== station.id
                          ? 'border-blue-400 bg-blue-500/20 shadow-lg shadow-blue-500/50 ring-2 ring-blue-400/50' 
                          : draggedShift && draggedShift.station !== station.id
                          ? 'border-blue-500/30 bg-slate-800/70' 
                          : 'border-slate-700'
                      }`}
                      onDragOver={(e) => handleDragOver(e, station.id)}
                      onDragLeave={handleDragLeave}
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
                              className="flex items-center gap-2 p-2 rounded border cursor-move hover:bg-slate-700/70 transition-colors active:opacity-50 bg-slate-700/50 border-slate-600/50"
                            >
                              <GripVertical className="w-4 h-4 text-slate-500" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium truncate text-white">
                                    {getDisplayName(shift.employee_email, shift.employee_name)}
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
                                {shift.notes && (
                                  <div className="text-xs text-slate-500 italic mt-1">
                                    {shift.notes}
                                  </div>
                                )}
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 w-8 p-0 hover:bg-blue-500/20"
                                onClick={() => handleManualMove(shift)}
                              >
                                <ArrowRight className="w-4 h-4 text-blue-400" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 w-8 p-0 hover:bg-red-500/20"
                                onClick={() => deleteShiftMutation.mutate(shift.id)}
                              >
                                <Trash2 className="w-4 h-4 text-red-400" />
                              </Button>
                            </div>
                          ))
                          )}
                          {!meetsMin && station.id !== 'unassigned' && (
                          <Button
                            size="sm"
                            onClick={() => handleOpenShiftSignup(station.id)}
                            className="w-full mt-2 bg-green-600 hover:bg-green-700 text-white"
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

            {/* Right Sidebar - Time Off, Swaps & Standby Events */}
            <div className="space-y-4">
              <div className="bg-slate-800/50 p-3 sm:p-4 rounded-lg border border-slate-700">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white">Standby Events</h3>
                  {isAdmin && (
                    <Button size="sm" onClick={() => setShowStandbyDialog(true)} className="bg-amber-600 hover:bg-amber-700 h-7 px-2 text-xs">
                      + Event
                    </Button>
                  )}
                </div>
                {dayStandbyEvents.length === 0 ? (
                  <p className="text-slate-500 text-xs">No standby events</p>
                ) : (
                  <div className="space-y-2">
                    {dayStandbyEvents.map(event => {
                      const filledRoles = event.signups?.reduce((acc, s) => {
                        acc[s.role] = (acc[s.role] || 0) + 1;
                        return acc;
                      }, {}) || {};
                      
                      return (
                        <div key={event.id} className="bg-amber-500/10 border border-amber-500/30 p-2 rounded">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <div className="text-white text-sm font-medium">{event.event_name}</div>
                              <div className="text-xs text-amber-300 mt-1">
                                {event.signups?.length || 0}/{event.personnel_needed} filled • {event.start_time}-{event.end_time}
                              </div>
                              {event.location && (
                                <div className="text-xs text-amber-200/70">📍 {event.location}</div>
                              )}
                            </div>
                            {isAdmin && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0 hover:bg-red-500/20"
                                onClick={() => deleteStandbyMutation.mutate(event)}
                              >
                                <X className="w-3 h-3 text-red-400" />
                              </Button>
                            )}
                          </div>
                          
                          {event.roles_needed?.length > 0 && (
                            <div className="space-y-1 mt-2">
                              {event.roles_needed.map(role => {
                                const filled = filledRoles[role] >= 1;
                                const signup = event.signups?.find(s => s.role === role);
                                const isMySignup = signup?.employee_email === currentUser?.email;
                                
                                return (
                                  <div key={role} className="flex items-center justify-between text-xs">
                                    <span className="capitalize text-amber-200">{getRoleLabel(role)}</span>
                                    {filled ? (
                                      <span className={`text-xs ${isMySignup ? 'text-green-400 font-semibold' : 'text-amber-300'}`}>
                                        ✓ {getDisplayName(signup.employee_email, signup.employee_name)}
                                      </span>
                                    ) : (
                                      <Button
                                        size="sm"
                                        onClick={() => handleStandbySignup(event, role)}
                                        className="h-6 px-2 bg-green-600 hover:bg-green-700 text-[10px]"
                                      >
                                        Sign Up
                                      </Button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                <h3 className="text-sm font-semibold mb-3 text-white">Time Off / Unavailable</h3>
                {dayTimeOff.length === 0 && daySwaps.length === 0 ? (
                  <p className="text-slate-500 text-xs">No absences or swaps</p>
                ) : (
                  <div className="space-y-2">
                    {dayTimeOff.map(request => (
                      <div key={request.id} className={`p-2 rounded border ${getLeaveTypeColor(request.leave_type)}`}>
                        <div className="text-white text-sm font-medium">{request.employee_name}</div>
                        <div className="text-xs capitalize font-semibold mt-1">{request.leave_type.replace('_', ' ')}</div>
                        {request.hours_requested && (
                          <div className="text-xs mt-1 opacity-90">{request.hours_requested} hours</div>
                        )}
                        {request.reason && (
                          <div className="text-xs mt-1 italic opacity-75">"{request.reason}"</div>
                        )}
                      </div>
                    ))}
                    {daySwaps.map(swap => (
                      <div key={swap.id} className="bg-slate-700/50 p-2 rounded border border-slate-600">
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

      {/* Drag & Drop Move Dialog */}
      <Dialog open={showMoveDialog} onOpenChange={setShowMoveDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-md">
          <DialogHeader>
            <DialogTitle>Select Hours</DialogTitle>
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
                    value={moveStartTime} 
                    onChange={(e) => setMoveStartTime(e.target.value)} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">End Time (24h)</Label>
                  <Input 
                    type="time" 
                    step="3600"
                    value={moveEndTime} 
                    onChange={(e) => setMoveEndTime(e.target.value)} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
              </div>
              <Button onClick={handleConfirmMove} className="w-full bg-indigo-600 hover:bg-indigo-700 font-semibold">
                Move
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Move Dialog */}
      <Dialog open={!!manualMoveShift} onOpenChange={() => setManualMoveShift(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-md">
          <DialogHeader>
            <DialogTitle>Select Hours</DialogTitle>
          </DialogHeader>
          {manualMoveShift && (
            <div className="space-y-4 py-4">
              <p className="text-sm text-slate-300">
                Moving <span className="font-semibold text-white">{manualMoveShift.employee_name}</span>
              </p>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Target Station</Label>
                  <Select value={manualMoveStation} onValueChange={setManualMoveStation}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue placeholder="Select station" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-700 border-slate-600">
                      {stations.map(station => (
                        <SelectItem key={station.id} value={station.id}>
                          Station {station.number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Start Time (24h)</Label>
                  <Input 
                    type="time" 
                    step="3600"
                    value={manualMoveStartTime} 
                    onChange={(e) => setManualMoveStartTime(e.target.value)} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">End Time (24h)</Label>
                  <Input 
                    type="time" 
                    step="3600"
                    value={manualMoveEndTime} 
                    onChange={(e) => setManualMoveEndTime(e.target.value)} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
              </div>
              <Button onClick={handleConfirmManualMove} className="w-full bg-indigo-600 hover:bg-indigo-700 font-semibold">
                Move
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Open Shift Sign-up Dialog */}
      <Dialog open={showOpenShiftDialog} onOpenChange={setShowOpenShiftDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-md">
          <DialogHeader>
            <DialogTitle>Sign Up for Open Shift</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-300">
              Station: <span className="font-semibold text-white">{getStationName(openShiftStation)}</span>
            </p>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Your Role</Label>
                <Select value={openShiftRole} onValueChange={setOpenShiftRole}>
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
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start Time (24h)</Label>
                <Input 
                  type="time" 
                  step="3600"
                  value={openShiftStartTime} 
                  onChange={(e) => setOpenShiftStartTime(e.target.value)} 
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Time (24h)</Label>
                <Input 
                  type="time" 
                  step="3600"
                  value={openShiftEndTime} 
                  onChange={(e) => setOpenShiftEndTime(e.target.value)} 
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
            </div>
            <Button onClick={handleConfirmOpenShift} className="w-full bg-green-600 hover:bg-green-700 font-semibold">
              Sign Up
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Standby Event Dialog */}
      <Dialog open={showStandbyDialog} onOpenChange={setShowStandbyDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-md">
          <DialogHeader>
            <DialogTitle>Create Standby Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Event Name</Label>
                <Input 
                  value={standbyForm.event_name} 
                  onChange={(e) => setStandbyForm({...standbyForm, event_name: e.target.value})} 
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Input 
                  value={standbyForm.location} 
                  onChange={(e) => setStandbyForm({...standbyForm, location: e.target.value})} 
                  className="bg-slate-700 border-slate-600 text-white"
                  placeholder="Event location"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Start Time</Label>
                  <Input 
                    type="time" 
                    step="3600"
                    value={standbyForm.start_time} 
                    onChange={(e) => setStandbyForm({...standbyForm, start_time: e.target.value})} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">End Time</Label>
                  <Input 
                    type="time" 
                    step="3600"
                    value={standbyForm.end_time} 
                    onChange={(e) => setStandbyForm({...standbyForm, end_time: e.target.value})} 
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Personnel Needed</Label>
                <Input 
                  type="number" 
                  min="1"
                  value={standbyForm.personnel_needed} 
                  onChange={(e) => setStandbyForm({...standbyForm, personnel_needed: parseInt(e.target.value)})} 
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Roles Needed (select multiple)</Label>
                <div className="grid grid-cols-2 gap-2">
                  {['captain', 'engineer', 'firefighter', 'paramedic', 'emt'].map(role => (
                    <label key={role} className="flex items-center gap-2 text-xs text-white cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={standbyForm.roles_needed.includes(role)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setStandbyForm({...standbyForm, roles_needed: [...standbyForm.roles_needed, role]});
                          } else {
                            setStandbyForm({...standbyForm, roles_needed: standbyForm.roles_needed.filter(r => r !== role)});
                          }
                        }}
                        className="rounded"
                      />
                      {getRoleLabel(role)}
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Description</Label>
                <Input 
                  value={standbyForm.description} 
                  onChange={(e) => setStandbyForm({...standbyForm, description: e.target.value})} 
                  className="bg-slate-700 border-slate-600 text-white"
                  placeholder="Event details"
                />
              </div>
            </div>
            <Button onClick={handleCreateStandby} className="w-full bg-amber-600 hover:bg-amber-700 font-semibold">
              Create Event
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}