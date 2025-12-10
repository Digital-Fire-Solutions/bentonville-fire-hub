import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import StationStaffingWidget from './widgets/StationStaffingWidget';
import StandbyEventsWidget from './widgets/StandbyEventsWidget';
import TimeOffWidget from './widgets/TimeOffWidget';
import DailyNotesWidget from './widgets/DailyNotesWidget';
import GridWidget from './widgets/GridWidget';
import CallbackListModal from './CallbackListModal';
import CoverageAlertButton from './CoverageAlertButton';

const ROLE_ORDER = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

export default function DailyStaffingModal({ isOpen, onClose, date, stations, shifts, users }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [draggedShift, setDraggedShift] = useState(null);
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [moveData, setMoveData] = useState(null);
  const [dragOverStation, setDragOverStation] = useState(null);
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
  const [widgetLayout, setWidgetLayout] = useState([
    { id: 'stations', x: 0, y: 0, width: 5, height: 8, collapsed: false },
    { id: 'notes', x: 5, y: 0, width: 3, height: 4, collapsed: false },
    { id: 'standby', x: 5, y: 4, width: 3, height: 2, collapsed: false },
    { id: 'timeoff', x: 5, y: 6, width: 3, height: 2, collapsed: false }
  ]);
  const [showCallbackList, setShowCallbackList] = useState(false);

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

  // Fetch current user preferences for layout
  const { data: myPreferences } = useQuery({
    queryKey: ['my-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  // Load widget layout from preferences
  useEffect(() => {
    if (myPreferences?.staffing_dashboard_layout) {
      setWidgetLayout(myPreferences.staffing_dashboard_layout);
    }
  }, [myPreferences]);

  // Fetch standby events for this date
  const { data: standbyEvents = [] } = useQuery({
    queryKey: ['standby-events', date],
    queryFn: () => base44.entities.StandbyEvent.list(),
    enabled: !!date
  });

  // Fetch daily notes for this date
  const { data: dailyNotes = [] } = useQuery({
    queryKey: ['daily-notes', date],
    queryFn: () => base44.entities.DailyNote.list('-created_date', 50),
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

  const createNoteMutation = useMutation({
    mutationFn: (content) => base44.entities.DailyNote.create({
      date: dateStr,
      content: content,
      author_name: currentUser.full_name,
      author_email: currentUser.email
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['daily-notes']);
      toast.success('Note added');
    }
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id) => base44.entities.DailyNote.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['daily-notes']);
      toast.success('Note deleted');
    }
  });

  const updateStandbyMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.StandbyEvent.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['standby-events']);
      toast.success('Signed up for standby event');
    }
  });

  const updateLayoutMutation = useMutation({
    mutationFn: (layout) => {
      if (!myPreferences) {
        return base44.entities.UserPreferences.create({
          staffing_dashboard_layout: layout
        });
      }
      return base44.entities.UserPreferences.update(myPreferences.id, {
        staffing_dashboard_layout: layout
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['my-preferences']);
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
  const dayNotes = dailyNotes.filter(note => note.date === dateStr);

  // Helper to get display name from preferences or fall back to full_name
  const getDisplayName = (email, fullName) => {
    const prefs = userPreferences.find(p => p.created_by === email);
    return prefs?.chat_display_name || fullName;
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

  const handleWidgetMove = (widgetId, newX, newY) => {
    const updatedLayout = widgetLayout.map(w =>
      w.id === widgetId ? { ...w, x: newX, y: newY } : w
    );
    setWidgetLayout(updatedLayout);
    updateLayoutMutation.mutate(updatedLayout);
  };

  const handleWidgetResize = (widgetId, newWidth, newHeight) => {
    const updatedLayout = widgetLayout.map(w =>
      w.id === widgetId ? { ...w, width: newWidth, height: newHeight } : w
    );
    setWidgetLayout(updatedLayout);
    updateLayoutMutation.mutate(updatedLayout);
  };

  const handleToggleCollapse = (widgetId) => {
    const updatedLayout = widgetLayout.map(w => 
      w.id === widgetId ? { ...w, collapsed: !w.collapsed } : w
    );
    setWidgetLayout(updatedLayout);
    updateLayoutMutation.mutate(updatedLayout);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-6xl max-h-[90vh] overflow-hidden !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="text-sm">Daily Staffing - {format(date, 'EEEE, MMM d, yyyy')}</DialogTitle>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => setShowCallbackList(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 h-7 px-2 text-xs"
                >
                  Call Back List
                </Button>
                <CoverageAlertButton />
              </div>
            </div>
          </DialogHeader>

          <div className="py-2 overflow-y-auto max-h-[calc(90vh-80px)]">
            <div className="grid gap-2" style={{ 
              gridTemplateColumns: 'repeat(8, 1fr)',
              gridAutoRows: '120px'
            }}>
              {widgetLayout.map((widget) => (
                <GridWidget
                  key={widget.id}
                  widget={widget}
                  onMove={handleWidgetMove}
                  onResize={handleWidgetResize}
                  gridColumns={8}
                >
                  {widget.id === 'stations' && (
                    <StationStaffingWidget
                      stations={stations}
                      shifts={dayShifts}
                      users={users}
                      dateStr={dateStr}
                      isAdmin={isAdmin}
                      currentUser={currentUser}
                      onCreateShift={(data) => createShiftMutation.mutate(data)}
                      onUpdateShift={(id, data) => updateShiftMutation.mutate({ id, data })}
                      onDeleteShift={(id) => deleteShiftMutation.mutate(id)}
                      onManualMove={handleManualMove}
                      onOpenShift={handleOpenShiftSignup}
                      draggedShift={draggedShift}
                      setDraggedShift={setDraggedShift}
                      dragOverStation={dragOverStation}
                      setDragOverStation={setDragOverStation}
                      handleDragStart={handleDragStart}
                      handleDragOver={handleDragOver}
                      handleDragLeave={handleDragLeave}
                      handleDrop={handleDrop}
                      getDisplayName={getDisplayName}
                      collapsed={widget.collapsed}
                      onToggleCollapse={() => handleToggleCollapse(widget.id)}
                    />
                  )}
                  {widget.id === 'standby' && (
                    <StandbyEventsWidget
                      events={dayStandbyEvents}
                      isAdmin={isAdmin}
                      currentUser={currentUser}
                      onCreateEvent={() => setShowStandbyDialog(true)}
                      onDeleteEvent={(event) => deleteStandbyMutation.mutate(event)}
                      onSignup={handleStandbySignup}
                      getDisplayName={getDisplayName}
                      collapsed={widget.collapsed}
                      onToggleCollapse={() => handleToggleCollapse(widget.id)}
                    />
                  )}
                  {widget.id === 'timeoff' && (
                    <TimeOffWidget
                      timeOffRequests={dayTimeOff}
                      shiftSwaps={daySwaps}
                      dateStr={dateStr}
                      getDisplayName={getDisplayName}
                      collapsed={widget.collapsed}
                      onToggleCollapse={() => handleToggleCollapse(widget.id)}
                    />
                  )}
                  {widget.id === 'notes' && (
                    <DailyNotesWidget
                      notes={dayNotes}
                      isAdmin={isAdmin}
                      currentUser={currentUser}
                      onCreateNote={(content) => createNoteMutation.mutate(content)}
                      onDeleteNote={(id) => deleteNoteMutation.mutate(id)}
                      collapsed={widget.collapsed}
                      onToggleCollapse={() => handleToggleCollapse(widget.id)}
                    />
                  )}
                  </GridWidget>
                  ))}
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

      <CallbackListModal
        isOpen={showCallbackList}
        onClose={() => setShowCallbackList(false)}
        users={users}
      />
      </>
      );
      }