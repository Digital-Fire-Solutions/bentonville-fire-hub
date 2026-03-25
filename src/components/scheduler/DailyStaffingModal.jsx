import React, { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';
import StationStaffingWidget from './widgets/StationStaffingWidget';
import HourPicker from './HourPicker';
import StandbyEventsWidget from './widgets/StandbyEventsWidget';
import TimeOffWidget from './widgets/TimeOffWidget';
import DailyNotesWidget from './widgets/DailyNotesWidget';


const ROLE_ORDER = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

export default function DailyStaffingModal({ isOpen, onClose, date, stations, shifts, users }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [draggedShift, setDraggedShift] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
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
    roles_needed: [],
    send_coverage_alert: false
  });
  const [coverageAlertShifts, setCoverageAlertShifts] = useState([]);
  const [coverageAlertRoles, setCoverageAlertRoles] = useState([]);
  const scrollContainerRef = useRef(null);
  const scrollAnimRef = useRef(null);

  const handleDragOverScroll = useCallback((e) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const threshold = 80;
    const speed = 10;

    if (scrollAnimRef.current) {
      cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = null;
    }

    if (y < threshold) {
      const scroll = () => {
        container.scrollTop -= speed;
        scrollAnimRef.current = requestAnimationFrame(scroll);
      };
      scrollAnimRef.current = requestAnimationFrame(scroll);
    } else if (y > rect.height - threshold) {
      const scroll = () => {
        container.scrollTop += speed;
        scrollAnimRef.current = requestAnimationFrame(scroll);
      };
      scrollAnimRef.current = requestAnimationFrame(scroll);
    }
  }, []);

  const handleDragEndScroll = useCallback(() => {
    if (scrollAnimRef.current) {
      cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = null;
    }
  }, []);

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
      const createdEvent = await base44.entities.StandbyEvent.create({
        ...standbyData,
        event_id: event.id
      });

      // Send coverage alert if enabled
      if (standbyData.send_coverage_alert && users) {
        try {
          // Filter users based on selected shifts/roles
          let targetUsers = users;
          
          if (coverageAlertShifts.length > 0) {
            targetUsers = targetUsers.filter(u => coverageAlertShifts.includes(u.assigned_shift));
          }
          
          if (coverageAlertRoles.length > 0) {
            targetUsers = targetUsers.filter(u => 
              coverageAlertRoles.includes(u.role) || 
              coverageAlertRoles.includes(u.assigned_role) || 
              coverageAlertRoles.includes(u.secondary_role)
            );
          }

          // Get user preferences for SMS
          const allPrefs = await base44.entities.UserPreferences.list();
          const targetEmails = targetUsers.map(u => u.email);
          const usersWithSMS = allPrefs.filter(p => 
            p.sms_notifications_enabled && p.phone_number && targetEmails.includes(p.created_by)
          );

          // Send SMS to each user with SMS enabled
          for (const pref of usersWithSMS) {
            try {
              await base44.functions.invoke('sendSMS', {
                to: pref.phone_number,
                message: `🚨 COVERAGE NEEDED: ${standbyData.event_name} on ${standbyData.date} ${standbyData.start_time}-${standbyData.end_time}. ${standbyData.description || ''}`
              });
            } catch (error) {
              console.warn(`Failed to send SMS to ${pref.phone_number}:`, error.message);
            }
          }
        } catch (error) {
          console.warn('Failed to send coverage alerts:', error.message);
        }
      }

      return createdEvent;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['standby-events']);
      queryClient.invalidateQueries(['events']);
      toast.success('Standby event created');
      setShowStandbyDialog(false);
      setCoverageAlertShifts([]);
      setCoverageAlertRoles([]);
      setStandbyForm({
        event_name: 'Standby Event',
        location: '',
        start_time: '07:00',
        end_time: '19:00',
        description: '',
        personnel_needed: 1,
        roles_needed: [],
        send_coverage_alert: false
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
    mutationFn: (content) => {
      const fullName = getUserDisplayName(currentUser);
      return base44.entities.DailyNote.create({
        date: dateStr,
        content: content,
        author_name: fullName,
        author_email: currentUser.email
      });
    },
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



  if (!date) return null;

  const dateStr = format(date, 'yyyy-MM-dd');
  
  // Filter time-off and swaps for this date
  const dayTimeOff = timeOffRequests.filter(request => {
    // Filter out test users
    const name = request.employee_name?.toLowerCase() || '';
    const email = request.employee_email?.toLowerCase() || '';
    if (name.includes('test') || email.includes('test')) return false;
    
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
    if (prefs?.chat_display_name) return prefs.chat_display_name;
    
    // Try to get updated name from users list
    const user = users?.find(u => u.email === email);
    if (user?.first_name && user?.last_name) {
      return `${user.first_name} ${user.last_name}`;
    }
    
    return fullName;
  };

  const handleDragStart = (e, shift) => {
    console.log('Drag start:', shift.employee_name, 'from', shift.station);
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
    console.log('Drop on station:', targetStationId);
    console.log('Dragged shift:', draggedShift);
    setDragOverStation(null);
    if (!draggedShift || draggedShift.station === targetStationId) {
      console.log('Drop cancelled - same station or no shift');
      setDraggedShift(null);
      return;
    }
    
    console.log('Opening move dialog');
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
    if (start === end) return 24; // same time = full 24h shift
    const [startHour, startMin] = start.split(':').map(Number);
    const [endHour, endMin] = end.split(':').map(Number);
    let duration = (endHour * 60 + endMin) - (startHour * 60 + startMin);
    if (duration < 0) duration += 24 * 60;
    return duration / 60;
  };

  const handleConfirmMove = async () => {
    if (!moveData || isSaving) return;

    const shiftSnapshot = { ...moveData.shift };
    const targetStation = moveData.targetStation;
    const employeeName = shiftSnapshot.employee_name;
    const moveStart = moveStartTime;
    const moveEnd = moveEndTime;
    const duration = calculateShiftDuration(moveStart, moveEnd);
    const origStart = shiftSnapshot.start_time || '07:00';
    const origEnd = shiftSnapshot.end_time || '07:00';

    const idsToDelete = shifts
      .filter(s =>
        s.employee_email === shiftSnapshot.employee_email &&
        s.start_date === shiftSnapshot.start_date &&
        !s.id?.toString().startsWith('auto-')
      )
      .map(s => s.id);

    setShowMoveDialog(false);
    setMoveData(null);
    setIsSaving(true);

    try {
      for (const id of idsToDelete) {
        await base44.entities.EmployeeShift.delete(id);
      }

      // Segment at target station for the move window
      await base44.entities.EmployeeShift.create({
        employee_email: shiftSnapshot.employee_email,
        employee_name: shiftSnapshot.employee_name,
        shift_type: shiftSnapshot.shift_type,
        station: targetStation,
        role: shiftSnapshot.role,
        start_date: shiftSnapshot.start_date,
        end_date: shiftSnapshot.end_date,
        start_time: moveStart,
        end_time: moveEnd,
        notes: `Temp from ${getStationName(shiftSnapshot.station)}`,
        status: 'scheduled'
      });

      if (duration < 24) {
        // First bookend: original station from shift-start → move-start
        if (moveStart !== origStart) {
          await base44.entities.EmployeeShift.create({
            employee_email: shiftSnapshot.employee_email,
            employee_name: shiftSnapshot.employee_name,
            shift_type: shiftSnapshot.shift_type,
            station: shiftSnapshot.station,
            role: shiftSnapshot.role,
            start_date: shiftSnapshot.start_date,
            end_date: shiftSnapshot.end_date,
            start_time: origStart,
            end_time: moveStart,
            status: 'scheduled'
          });
        }
        // Last bookend: original station from move-end → shift-end
        if (moveEnd !== origEnd) {
          await base44.entities.EmployeeShift.create({
            employee_email: shiftSnapshot.employee_email,
            employee_name: shiftSnapshot.employee_name,
            shift_type: shiftSnapshot.shift_type,
            station: shiftSnapshot.station,
            role: shiftSnapshot.role,
            start_date: shiftSnapshot.start_date,
            end_date: shiftSnapshot.end_date,
            start_time: moveEnd,
            end_time: origEnd,
            status: 'scheduled'
          });
        }
        toast.success(`${employeeName} → ${getStationName(targetStation)} for ${duration}h, returns after`);
      } else {
        toast.success(`${employeeName} moved to ${getStationName(targetStation)}`);
      }

      queryClient.invalidateQueries(['employee-shifts']);
    } catch (error) {
      toast.error('Failed to move staff');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmManualMove = async () => {
    if (!manualMoveShift || !manualMoveStation || isSaving) {
      if (!manualMoveStation) toast.error('Please select a station');
      return;
    }

    const shiftSnapshot = { ...manualMoveShift };
    const targetStation = manualMoveStation;
    const employeeName = shiftSnapshot.employee_name;
    const moveStart = manualMoveStartTime;
    const moveEnd = manualMoveEndTime;
    const duration = calculateShiftDuration(moveStart, moveEnd);
    const origStart = shiftSnapshot.start_time || '07:00';
    const origEnd = shiftSnapshot.end_time || '07:00';

    const idsToDelete = shifts
      .filter(s =>
        s.employee_email === shiftSnapshot.employee_email &&
        s.start_date === shiftSnapshot.start_date &&
        !s.id?.toString().startsWith('auto-')
      )
      .map(s => s.id);

    setManualMoveShift(null);
    setIsSaving(true);

    try {
      for (const id of idsToDelete) {
        await base44.entities.EmployeeShift.delete(id);
      }

      // Segment at target station for the move window
      await base44.entities.EmployeeShift.create({
        employee_email: shiftSnapshot.employee_email,
        employee_name: shiftSnapshot.employee_name,
        shift_type: shiftSnapshot.shift_type,
        station: targetStation,
        role: shiftSnapshot.role,
        start_date: shiftSnapshot.start_date,
        end_date: shiftSnapshot.end_date,
        start_time: moveStart,
        end_time: moveEnd,
        notes: `Temp from ${getStationName(shiftSnapshot.station)}`,
        status: 'scheduled'
      });

      if (duration < 24) {
        // First bookend: original station from shift-start → move-start
        if (moveStart !== origStart) {
          await base44.entities.EmployeeShift.create({
            employee_email: shiftSnapshot.employee_email,
            employee_name: shiftSnapshot.employee_name,
            shift_type: shiftSnapshot.shift_type,
            station: shiftSnapshot.station,
            role: shiftSnapshot.role,
            start_date: shiftSnapshot.start_date,
            end_date: shiftSnapshot.end_date,
            start_time: origStart,
            end_time: moveStart,
            status: 'scheduled'
          });
        }
        // Last bookend: original station from move-end → shift-end
        if (moveEnd !== origEnd) {
          await base44.entities.EmployeeShift.create({
            employee_email: shiftSnapshot.employee_email,
            employee_name: shiftSnapshot.employee_name,
            shift_type: shiftSnapshot.shift_type,
            station: shiftSnapshot.station,
            role: shiftSnapshot.role,
            start_date: shiftSnapshot.start_date,
            end_date: shiftSnapshot.end_date,
            start_time: moveEnd,
            end_time: origEnd,
            status: 'scheduled'
          });
        }
        toast.success(`${employeeName} → ${getStationName(targetStation)} for ${duration}h, returns after`);
      } else {
        toast.success(`${employeeName} moved to ${getStationName(targetStation)}`);
      }

      queryClient.invalidateQueries(['employee-shifts']);
    } catch (error) {
      toast.error('Failed to move staff');
    } finally {
      setIsSaving(false);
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

    const fullName = getUserDisplayName(currentUser);
    createShiftMutation.mutate({
      employee_email: currentUser.email,
      employee_name: fullName,
      shift_type: getShiftForDate(date),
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
      signups: [],
      coverageAlertShifts,
      coverageAlertRoles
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

    const fullName = getUserDisplayName(currentUser);
    const updatedSignups = [...(standbyEvent.signups || []), {
      employee_email: currentUser.email,
      employee_name: fullName,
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

  const getShiftForDate = (date) => {
    const baseDate = new Date(2025, 11, 10); // Dec 10, 2025 local midnight
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    const daysDiff = Math.round((checkDate - baseDate) / (1000 * 60 * 60 * 24));
    const cycleDay = ((daysDiff % 6) + 6) % 6;
    
    if (cycleDay === 0 || cycleDay === 1) return 'C';
    if (cycleDay === 2 || cycleDay === 3) return 'A';
    return 'B';
  };



  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white w-full sm:max-w-6xl overflow-hidden !fixed !inset-0 !m-0 sm:!m-auto !translate-x-0 !translate-y-0 rounded-none sm:rounded-lg max-h-[100dvh] sm:max-h-[90vh] !pointer-events-auto [&>button]:pointer-events-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">Daily Staffing — {format(date, 'EEEE, MMM d, yyyy')}</DialogTitle>
          </DialogHeader>

      <div
        ref={scrollContainerRef}
        className="py-1 sm:py-2 overflow-y-auto max-h-[calc(100dvh-60px)] sm:max-h-[calc(90vh-80px)] px-1 sm:px-0"
        onDragOver={handleDragOverScroll}
        onDragEnd={handleDragEndScroll}
        onDrop={handleDragEndScroll}
      >
      <div className="flex flex-col gap-3">
        {/* Notes / Time Off / Standby tabs at top */}
        <div className="w-full">
          <Tabs defaultValue="notes" className="w-full">
            <TabsList className="grid w-full grid-cols-3 bg-slate-800 h-7 mb-2">
              <TabsTrigger value="notes" className="text-[10px] h-6">Notes</TabsTrigger>
              <TabsTrigger value="timeoff" className="text-[10px] h-6">Time Off</TabsTrigger>
              <TabsTrigger value="standby" className="text-[10px] h-6">Standby</TabsTrigger>
            </TabsList>
            <TabsContent value="notes" className="mt-0">
              <DailyNotesWidget
                notes={dayNotes}
                isAdmin={isAdmin}
                currentUser={currentUser}
                onCreateNote={(content) => createNoteMutation.mutate(content)}
                onDeleteNote={(id) => deleteNoteMutation.mutate(id)}
              />
            </TabsContent>
            <TabsContent value="timeoff" className="mt-0">
              <TimeOffWidget
                timeOffRequests={dayTimeOff}
                shiftSwaps={daySwaps}
                dateStr={dateStr}
                getDisplayName={getDisplayName}
              />
            </TabsContent>
            <TabsContent value="standby" className="mt-0">
              <StandbyEventsWidget
                events={dayStandbyEvents}
                isAdmin={isAdmin}
                currentUser={currentUser}
                onCreateEvent={() => setShowStandbyDialog(true)}
                onDeleteEvent={(event) => deleteStandbyMutation.mutate(event)}
                onSignup={handleStandbySignup}
                getDisplayName={getDisplayName}
              />
            </TabsContent>
          </Tabs>
        </div>

        {/* Station Staffing below */}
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
          currentShiftType={getShiftForDate(date)}
        />

        {/* Administration Section - Monday to Friday only */}
        {date.getDay() >= 1 && date.getDay() <= 5 && users && (
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
              <span className="text-purple-400">📋</span> Administration
            </h3>
            <div className="flex flex-wrap gap-2">
              {users
                .filter(u => u?.assigned_shift === 'Administration' && !timeOffEmails.includes(u?.email))
                .map(user => {
                  const fullName = getUserDisplayName(user);
                  return (
                    <div 
                      key={user?.id}
                      className="bg-purple-900/30 border border-purple-600/50 rounded-lg px-3 py-2 text-sm text-white"
                    >
                      {getDisplayName(user?.email, fullName)}
                    </div>
                  );
                })}
              {users.filter(u => u?.assigned_shift === 'Administration').length === 0 && (
                <p className="text-slate-500 text-sm">No administration staff assigned</p>
              )}
            </div>
          </div>
        )}
      </div>
      </div>

        </DialogContent>
      </Dialog>

      {/* Drag & Drop Move Dialog */}
      <Dialog open={showMoveDialog} onOpenChange={setShowMoveDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Move Personnel</DialogTitle>
          </DialogHeader>
          {moveData && (
            <div className="space-y-4 py-2">
              <div className="bg-slate-800/60 rounded-xl p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-300 font-bold text-sm flex-shrink-0">
                  {moveData.shift.employee_name?.split(' ').pop()?.charAt(0)}
                </div>
                <div>
                  <p className="text-white font-semibold text-sm">{moveData.shift.employee_name}</p>
                  <p className="text-slate-400 text-xs">→ {getStationName(moveData.targetStation)}</p>
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide mb-2">Quick Select</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Full Shift', sub: '24 hours', start: '07:00', end: '07:00' },
                    { label: 'Day Half', sub: '07:00 – 19:00', start: '07:00', end: '19:00' },
                    { label: 'Night Half', sub: '19:00 – 07:00', start: '19:00', end: '07:00' },
                    { label: 'Morning', sub: '07:00 – 13:00', start: '07:00', end: '13:00' },
                  ].map(preset => {
                    const isActive = moveStartTime === preset.start && moveEndTime === preset.end;
                    return (
                      <button
                        key={preset.label}
                        onClick={() => { setMoveStartTime(preset.start); setMoveEndTime(preset.end); }}
                        className={`rounded-xl p-3 text-left border transition-all ${
                          isActive
                            ? 'bg-indigo-500/25 border-indigo-500/60 text-white'
                            : 'bg-slate-800/50 border-slate-700/50 text-slate-300 hover:bg-slate-700/50'
                        }`}
                      >
                        <p className="text-xs font-semibold">{preset.label}</p>
                        <p className="text-[10px] opacity-70 mt-0.5">{preset.sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <HourPicker label="Start Time" value={moveStartTime} onChange={setMoveStartTime} />
                <HourPicker label="End Time" value={moveEndTime} onChange={setMoveEndTime} />
              </div>

              <Button onClick={handleConfirmMove} disabled={isSaving} className="w-full bg-indigo-600 hover:bg-indigo-700 font-semibold h-10 disabled:opacity-50">
                {isSaving ? 'Moving...' : `Move to ${getStationName(moveData.targetStation)}`}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Move Dialog */}
      <Dialog open={!!manualMoveShift} onOpenChange={() => setManualMoveShift(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Move Personnel</DialogTitle>
          </DialogHeader>
          {manualMoveShift && (
            <div className="space-y-4 py-2">
              <div className="bg-slate-800/60 rounded-xl p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-300 font-bold text-sm flex-shrink-0">
                  {manualMoveShift.employee_name?.split(' ').pop()?.charAt(0)}
                </div>
                <div>
                  <p className="text-white font-semibold text-sm">{manualMoveShift.employee_name}</p>
                  <p className="text-slate-400 text-xs capitalize">{manualMoveShift.role} · {getStationName(manualMoveShift.station)}</p>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-400 uppercase tracking-wide">Move To</Label>
                <Select value={manualMoveStation} onValueChange={setManualMoveStation}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-10">
                    <SelectValue placeholder="Select station" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {stations.filter(s => s.id !== manualMoveShift.station).map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-white">
                        Station {station.number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide mb-2">Quick Select</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Full Shift', sub: '24 hours', start: '07:00', end: '07:00' },
                    { label: 'Day Half', sub: '07:00 – 19:00', start: '07:00', end: '19:00' },
                    { label: 'Night Half', sub: '19:00 – 07:00', start: '19:00', end: '07:00' },
                    { label: 'Morning', sub: '07:00 – 13:00', start: '07:00', end: '13:00' },
                  ].map(preset => {
                    const isActive = manualMoveStartTime === preset.start && manualMoveEndTime === preset.end;
                    return (
                      <button
                        key={preset.label}
                        onClick={() => { setManualMoveStartTime(preset.start); setManualMoveEndTime(preset.end); }}
                        className={`rounded-xl p-3 text-left border transition-all ${
                          isActive
                            ? 'bg-indigo-500/25 border-indigo-500/60 text-white'
                            : 'bg-slate-800/50 border-slate-700/50 text-slate-300 hover:bg-slate-700/50'
                        }`}
                      >
                        <p className="text-xs font-semibold">{preset.label}</p>
                        <p className="text-[10px] opacity-70 mt-0.5">{preset.sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <HourPicker label="Start Time" value={manualMoveStartTime} onChange={setManualMoveStartTime} />
                <HourPicker label="End Time" value={manualMoveEndTime} onChange={setManualMoveEndTime} />
              </div>

              <Button onClick={handleConfirmManualMove} disabled={isSaving || !manualMoveStation} className="w-full bg-indigo-600 hover:bg-indigo-700 font-semibold h-10 disabled:opacity-50">
                {isSaving ? 'Moving...' : manualMoveStation ? `Move to ${getStationName(manualMoveStation)}` : 'Select a Station'}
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
              <div className="border-t border-slate-700 pt-3">
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer mb-3">
                  <input 
                    type="checkbox"
                    checked={standbyForm.send_coverage_alert}
                    onChange={(e) => setStandbyForm({...standbyForm, send_coverage_alert: e.target.checked})}
                    className="rounded"
                  />
                  Send Coverage Alert via SMS
                </label>
                {standbyForm.send_coverage_alert && (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">Send To (Shifts)</Label>
                      <div className="flex gap-2">
                        {['A', 'B', 'C'].map(shift => (
                          <button
                            key={shift}
                            onClick={() => setCoverageAlertShifts(prev => 
                              prev.includes(shift) ? prev.filter(s => s !== shift) : [...prev, shift]
                            )}
                            className={`text-[10px] px-2 py-1 rounded ${
                              coverageAlertShifts.includes(shift) 
                                ? 'bg-blue-600 text-white' 
                                : 'bg-slate-600 text-slate-300'
                            }`}
                          >
                            {shift}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-400">Send To (Roles)</Label>
                      <div className="grid grid-cols-2 gap-1">
                        {['captain', 'engineer', 'firefighter', 'paramedic', 'emt'].map(role => (
                          <button
                            key={role}
                            onClick={() => setCoverageAlertRoles(prev => 
                              prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
                            )}
                            className={`text-[9px] px-1.5 py-0.5 rounded capitalize ${
                              coverageAlertRoles.includes(role) 
                                ? 'bg-indigo-600 text-white' 
                                : 'bg-slate-600 text-slate-300'
                            }`}
                          >
                            {role}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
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