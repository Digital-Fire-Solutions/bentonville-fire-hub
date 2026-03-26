import React, { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';
import { getShiftForDate } from '../../utils/shiftUtils';
import { useMoveStaff } from '../../hooks/useMoveStaff';
import StationStaffingWidget from './widgets/StationStaffingWidget';
import StandbyEventsWidget from './widgets/StandbyEventsWidget';
import TimeOffWidget from './widgets/TimeOffWidget';
import DailyNotesWidget from './widgets/DailyNotesWidget';
import MoveDialog from './modals/MoveDialog';
import OpenShiftDialog from './modals/OpenShiftDialog';
import StandbyDialog from './modals/StandbyDialog';

export default function DailyStaffingModal({ isOpen, onClose, date, stations, shifts, users }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [draggedShift, setDraggedShift] = useState(null);
  const [dragOverStation, setDragOverStation] = useState(null);
  const [moveDialog, setMoveDialog] = useState({ open: false, shift: null, targetStation: null });
  const [manualMoveDialog, setManualMoveDialog] = useState({ open: false, shift: null });
  const [openShiftDialog, setOpenShiftDialog] = useState({ open: false, stationId: null });
  const [showStandbyDialog, setShowStandbyDialog] = useState(false);
  const scrollRef = useRef(null);
  const scrollAnimRef = useRef(null);
  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser); }, []);

  const isAdmin = currentUser?.role === 'admin';
  const dateStr = date ? format(date, 'yyyy-MM-dd') : null;

  const { data: timeOffRequests = [] } = useQuery({ queryKey: ['time-off-requests-date', date], queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200), enabled: !!date });
  const { data: shiftSwaps = [] } = useQuery({ queryKey: ['shift-swaps-date', date], queryFn: () => base44.entities.ShiftSwap.list('-created_date', 100), enabled: !!date });
  const { data: userPreferences = [] } = useQuery({ queryKey: ['user-preferences-all'], queryFn: () => base44.entities.UserPreferences.list(), staleTime: 30 * 60 * 1000 });
  const { data: standbyEvents = [] } = useQuery({ queryKey: ['standby-events', date], queryFn: () => base44.entities.StandbyEvent.list(), enabled: !!date });
  const { data: dailyNotes = [] } = useQuery({ queryKey: ['daily-notes', date], queryFn: () => base44.entities.DailyNote.list('-created_date', 50), enabled: !!date });

  const invalidateShifts = () => queryClient.invalidateQueries(['employee-shifts']);
  const createShiftMutation = useMutation({ mutationFn: d => base44.entities.EmployeeShift.create(d), onSuccess: invalidateShifts });
  const updateShiftMutation = useMutation({ mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data), onSuccess: invalidateShifts });
  const deleteShiftMutation = useMutation({ mutationFn: id => base44.entities.EmployeeShift.delete(id), onSuccess: invalidateShifts });

  const createNoteMutation = useMutation({
    mutationFn: content => base44.entities.DailyNote.create({ date: dateStr, content, author_name: getUserDisplayName(currentUser), author_email: currentUser.email }),
    onSuccess: () => { queryClient.invalidateQueries(['daily-notes']); toast.success('Note added'); },
  });
  const deleteNoteMutation = useMutation({
    mutationFn: id => base44.entities.DailyNote.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['daily-notes']); toast.success('Note deleted'); },
  });

  const createStandbyMutation = useMutation({
    mutationFn: async (data) => {
      const event = await base44.entities.Event.create({ title: data.event_name, date: data.date, time: data.start_time, location: data.location, description: data.description, type: 'general' });
      const standby = await base44.entities.StandbyEvent.create({ ...data, event_id: event.id });
      if (data.send_coverage_alert && users) {
        let targets = users;
        if (data.coverageAlertShifts?.length) targets = targets.filter(u => data.coverageAlertShifts.includes(u.assigned_shift));
        if (data.coverageAlertRoles?.length) targets = targets.filter(u => data.coverageAlertRoles.includes(u.role) || data.coverageAlertRoles.includes(u.assigned_role));
        const prefs = await base44.entities.UserPreferences.list();
        const emails = targets.map(u => u.email);
        for (const p of prefs.filter(p => p.sms_notifications_enabled && p.phone_number && emails.includes(p.created_by))) {
          await base44.functions.invoke('sendSMS', { to: p.phone_number, message: `🚨 COVERAGE NEEDED: ${data.event_name} on ${data.date} ${data.start_time}-${data.end_time}. ${data.description || ''}` }).catch(() => {});
        }
      }
      return standby;
    },
    onSuccess: () => { queryClient.invalidateQueries(['standby-events']); queryClient.invalidateQueries(['events']); toast.success('Standby event created'); },
  });

  const deleteStandbyMutation = useMutation({
    mutationFn: async (standby) => { if (standby.event_id) await base44.entities.Event.delete(standby.event_id); return base44.entities.StandbyEvent.delete(standby.id); },
    onSuccess: () => { queryClient.invalidateQueries(['standby-events']); queryClient.invalidateQueries(['events']); toast.success('Standby event removed'); },
  });

  const updateStandbyMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.StandbyEvent.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries(['standby-events']); toast.success('Signed up for standby event'); },
  });

  const { isSaving, executeMove } = useMoveStaff(shifts, stations);

  const handleDragOverScroll = useCallback((e) => {
    const c = scrollRef.current; if (!c) return;
    const y = e.clientY - c.getBoundingClientRect().top;
    if (scrollAnimRef.current) { cancelAnimationFrame(scrollAnimRef.current); scrollAnimRef.current = null; }
    const speed = 10, threshold = 80;
    if (y < threshold) { const s = () => { c.scrollTop -= speed; scrollAnimRef.current = requestAnimationFrame(s); }; scrollAnimRef.current = requestAnimationFrame(s); }
    else if (y > c.getBoundingClientRect().height - threshold) { const s = () => { c.scrollTop += speed; scrollAnimRef.current = requestAnimationFrame(s); }; scrollAnimRef.current = requestAnimationFrame(s); }
  }, []);
  const handleDragEndScroll = useCallback(() => { if (scrollAnimRef.current) { cancelAnimationFrame(scrollAnimRef.current); scrollAnimRef.current = null; } }, []);

  if (!date) return null;

  const dayTimeOff = timeOffRequests.filter(r => { const name = r.employee_name?.toLowerCase() || '', email = r.employee_email?.toLowerCase() || ''; if (name.includes('test') || email.includes('test')) return false; const check = new Date(dateStr); return check >= new Date(r.start_date) && check <= new Date(r.end_date) && r.status === 'approved'; });
  const timeOffEmails = dayTimeOff.map(r => r.employee_email);
  const dayShifts = shifts.filter(s => s.start_date === dateStr && !timeOffEmails.includes(s.employee_email));
  const daySwaps = shiftSwaps.filter(s => s.my_shift_date === dateStr || s.their_shift_date === dateStr);
  const dayStandbyEvents = standbyEvents.filter(e => e.date === dateStr);
  const dayNotes = dailyNotes.filter(n => n.date === dateStr);

  const getDisplayName = (email, fullName) => {
    const prefs = userPreferences.find(p => p.created_by === email);
    if (prefs?.chat_display_name) return prefs.chat_display_name;
    const user = users?.find(u => u.email === email);
    return (user?.first_name && user?.last_name) ? `${user.first_name} ${user.last_name}` : fullName;
  };

  const handleDrop = (e, targetStationId) => {
    e.preventDefault(); setDragOverStation(null);
    if (!draggedShift || draggedShift.station === targetStationId) { setDraggedShift(null); return; }
    setMoveDialog({ open: true, shift: draggedShift, targetStation: targetStationId });
    setDraggedShift(null);
  };

  const handleOpenShiftSignup = ({ stationId, role, startTime, endTime }) => {
    if (!currentUser) return;
    createShiftMutation.mutate({ employee_email: currentUser.email, employee_name: getUserDisplayName(currentUser), shift_type: getShiftForDate(date), station: stationId, role, start_date: dateStr, end_date: dateStr, start_time: startTime, end_time: endTime, status: 'scheduled' }, { onSuccess: () => toast.success('You signed up for the open shift') });
  };

  const handleStandbySignup = (standbyEvent, role) => {
    if (!currentUser) return;
    if (standbyEvent.signups?.find(s => s.employee_email === currentUser.email)) { toast.error('Already signed up'); return; }
    if (standbyEvent.signups?.filter(s => s.role === role).length >= 1) { toast.error('This role is already filled'); return; }
    updateStandbyMutation.mutate({ id: standbyEvent.id, data: { signups: [...(standbyEvent.signups || []), { employee_email: currentUser.email, employee_name: getUserDisplayName(currentUser), role }] } });
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white w-full sm:max-w-6xl overflow-hidden !fixed !inset-0 !m-0 sm:!m-auto !translate-x-0 !translate-y-0 rounded-none sm:rounded-lg max-h-[100dvh] sm:max-h-[90vh] !pointer-events-auto [&>button]:pointer-events-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">Daily Staffing — {format(date, 'EEEE, MMM d, yyyy')}</DialogTitle>
          </DialogHeader>
          <div ref={scrollRef} className="py-1 sm:py-2 overflow-y-auto max-h-[calc(100dvh-60px)] sm:max-h-[calc(90vh-80px)] px-1 sm:px-0" onDragOver={handleDragOverScroll} onDragEnd={handleDragEndScroll} onDrop={handleDragEndScroll}>
            <div className="flex flex-col gap-3">
              <Tabs defaultValue="notes" className="w-full">
                <TabsList className="grid w-full grid-cols-3 bg-slate-800 h-7 mb-2">
                  <TabsTrigger value="notes" className="text-[10px] h-6">Notes</TabsTrigger>
                  <TabsTrigger value="timeoff" className="text-[10px] h-6">Time Off</TabsTrigger>
                  <TabsTrigger value="standby" className="text-[10px] h-6">Standby</TabsTrigger>
                </TabsList>
                <TabsContent value="notes" className="mt-0">
                  <DailyNotesWidget notes={dayNotes} isAdmin={isAdmin} currentUser={currentUser} onCreateNote={content => createNoteMutation.mutate(content)} onDeleteNote={id => deleteNoteMutation.mutate(id)} />
                </TabsContent>
                <TabsContent value="timeoff" className="mt-0">
                  <TimeOffWidget timeOffRequests={dayTimeOff} shiftSwaps={daySwaps} dateStr={dateStr} getDisplayName={getDisplayName} />
                </TabsContent>
                <TabsContent value="standby" className="mt-0">
                  <StandbyEventsWidget events={dayStandbyEvents} isAdmin={isAdmin} currentUser={currentUser} onCreateEvent={() => setShowStandbyDialog(true)} onDeleteEvent={e => deleteStandbyMutation.mutate(e)} onSignup={handleStandbySignup} getDisplayName={getDisplayName} />
                </TabsContent>
              </Tabs>

              <StationStaffingWidget
                stations={stations} shifts={dayShifts} users={users} dateStr={dateStr}
                isAdmin={isAdmin} currentUser={currentUser}
                onCreateShift={d => createShiftMutation.mutate(d)}
                onUpdateShift={(id, data) => updateShiftMutation.mutate({ id, data })}
                onDeleteShift={id => deleteShiftMutation.mutate(id)}
                onManualMove={shift => setManualMoveDialog({ open: true, shift })}
                onOpenShift={stationId => setOpenShiftDialog({ open: true, stationId })}
                draggedShift={draggedShift} setDraggedShift={setDraggedShift}
                dragOverStation={dragOverStation} setDragOverStation={setDragOverStation}
                handleDragStart={(e, shift) => { setDraggedShift(shift); e.dataTransfer.effectAllowed = 'move'; }}
                handleDragOver={(e, id) => { e.preventDefault(); if (draggedShift?.station !== id) setDragOverStation(id); }}
                handleDragLeave={e => { e.preventDefault(); setDragOverStation(null); }}
                handleDrop={handleDrop}
                getDisplayName={getDisplayName}
                currentShiftType={getShiftForDate(date)}
              />

              {date.getDay() >= 1 && date.getDay() <= 5 && users && (
                <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
                  <h3 className="text-white font-semibold mb-3 flex items-center gap-2"><span className="text-purple-400">📋</span> Administration</h3>
                  <div className="flex flex-wrap gap-2">
                    {users.filter(u => u?.assigned_shift === 'Administration' && !timeOffEmails.includes(u?.email)).map(user => (
                      <div key={user?.id} className="bg-purple-900/30 border border-purple-600/50 rounded-lg px-3 py-2 text-sm text-white">{getDisplayName(user?.email, getUserDisplayName(user))}</div>
                    ))}
                    {users.filter(u => u?.assigned_shift === 'Administration').length === 0 && <p className="text-slate-500 text-sm">No administration staff assigned</p>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <MoveDialog
        isOpen={moveDialog.open}
        onClose={() => setMoveDialog({ open: false, shift: null, targetStation: null })}
        shift={moveDialog.shift}
        targetStation={moveDialog.targetStation}
        stations={stations}
        isSaving={isSaving}
        onConfirm={executeMove}
      />

      <MoveDialog
        isOpen={manualMoveDialog.open}
        onClose={() => setManualMoveDialog({ open: false, shift: null })}
        shift={manualMoveDialog.shift}
        targetStation={null}
        stations={stations}
        isSaving={isSaving}
        onConfirm={executeMove}
      />

      <OpenShiftDialog
        isOpen={openShiftDialog.open}
        onClose={() => setOpenShiftDialog({ open: false, stationId: null })}
        stationId={openShiftDialog.stationId}
        stations={stations}
        onConfirm={handleOpenShiftSignup}
      />

      <StandbyDialog
        isOpen={showStandbyDialog}
        onClose={() => setShowStandbyDialog(false)}
        onConfirm={data => createStandbyMutation.mutate({ ...data, date: dateStr, signups: [] })}
      />
    </>
  );
}