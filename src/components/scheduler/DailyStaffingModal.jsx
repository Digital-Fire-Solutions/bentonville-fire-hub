import React, { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useStandbyMutations } from '../../hooks/useStandbyMutations';
import { useDailyData } from '../../hooks/useDailyData';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';
import { getShiftForDate } from '../../utils/shiftUtils';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useMoveStaff } from '../../hooks/useMoveStaff';
import StationStaffingWidget from './widgets/StationStaffingWidget';
import StandbyEventsWidget from './widgets/StandbyEventsWidget';
import TimeOffWidget from './widgets/TimeOffWidget';
import DailyNotesWidget from './widgets/DailyNotesWidget';
import MoveDialog from './modals/MoveDialog';
import OpenShiftDialog from './modals/OpenShiftDialog';
import StandbyDialog from './modals/StandbyDialog';

export default function DailyStaffingModal({ isOpen, onClose, date, stations, shifts, users: propUsers }) {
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

  const isAdmin = useIsAdmin(currentUser);



  const { dateStr, userPreferences, users: resolvedUsers, departmentRanks, dayTimeOff, timeOffEmails, dayShifts, daySwaps, dayStandbyEvents, dayNotes, getDisplayName } = useDailyData({ date, shifts, users: propUsers });

  // Auto-assign unassigned staff to apparatus by role when an admin opens the day view
  useEffect(() => {
    if (!isOpen || !date || !dateStr || isAdmin !== true) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke('autoAssignApparatus', { date: dateStr });
        if (!cancelled && res?.data?.assigned > 0) {
          queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
        }
      } catch (e) { /* ignore — manual assignment still available */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, dateStr, isAdmin]);

  const invalidateShifts = () => queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
  const invalidateNotes = () => queryClient.invalidateQueries({ queryKey: ['daily-notes'] });
  const createShiftMutation = useMutation({ mutationFn: d => base44.entities.EmployeeShift.create(d), onSuccess: invalidateShifts, onError: () => toast.error('Could not assign that person. Please try again.') });
  const updateShiftMutation = useMutation({ mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data), onSuccess: invalidateShifts, onError: () => toast.error('Could not save that change. Please try again.') });
  const deleteShiftMutation = useMutation({ mutationFn: id => base44.entities.EmployeeShift.delete(id), onSuccess: invalidateShifts, onError: () => toast.error('Could not remove that assignment. Please try again.') });

  const createNoteMutation = useMutation({
    mutationFn: content => base44.entities.DailyNote.create({ date: dateStr, content, author_name: getUserDisplayName(currentUser), author_email: currentUser.email }),
    onSuccess: () => { invalidateNotes(); toast.success('Note added'); },
    onError: () => toast.error('Could not add the note. Please try again.'),
  });
  const deleteNoteMutation = useMutation({
    mutationFn: id => base44.entities.DailyNote.delete(id),
    onSuccess: () => { invalidateNotes(); toast.success('Note deleted'); },
    onError: () => toast.error('Could not delete the note. Please try again.'),
  });

  const { createStandbyMutation, deleteStandbyMutation, updateStandbyMutation } = useStandbyMutations({ users: resolvedUsers, preferences: userPreferences });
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
                stations={stations} shifts={dayShifts} users={resolvedUsers} departmentRanks={departmentRanks} dateStr={dateStr}
                isAdmin={isAdmin} currentUser={currentUser}
                onCreateShift={d => createShiftMutation.mutate(d)}
                onUpdateShift={(id, data) => updateShiftMutation.mutate({ id, data })}
                onDeleteShift={id => deleteShiftMutation.mutate(id)}
                onManualMove={shift => setManualMoveDialog({ open: true, shift })}
                onOpenShift={stationId => setOpenShiftDialog({ open: true, stationId })}
                draggedShift={draggedShift} setDraggedShift={setDraggedShift}
                dragOverStation={dragOverStation} setDragOverStation={setDragOverStation}
                handleDragStart={(e, shift) => { setDraggedShift(shift); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', shift.id); }}
                handleDragOver={(e, id) => { e.preventDefault(); if (draggedShift?.station !== id) setDragOverStation(id); }}
                handleDragLeave={e => { e.preventDefault(); setDragOverStation(null); }}
                handleDrop={handleDrop}
                getDisplayName={getDisplayName}
                currentShiftType={getShiftForDate(date)}
              />

              {date.getDay() >= 1 && date.getDay() <= 5 && resolvedUsers?.length > 0 && (
                <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50">
                  <h3 className="text-white font-semibold mb-3 flex items-center gap-2"><span className="text-purple-400">📋</span> Administration</h3>
                  <div className="flex flex-wrap gap-2">
                    {resolvedUsers.filter(u => u?.assigned_shift === 'Administration' && !timeOffEmails.includes(u?.email)).map(user => (
                      <div key={user?.id} className="bg-purple-900/30 border border-purple-600/50 rounded-lg px-3 py-2 text-sm text-white">{getDisplayName(user?.email, getUserDisplayName(user))}</div>
                    ))}
                    {resolvedUsers.filter(u => u?.assigned_shift === 'Administration').length === 0 && <p className="text-slate-500 text-sm">No administration staff assigned</p>}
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