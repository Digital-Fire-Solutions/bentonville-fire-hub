import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Plus, Check, X, Trash2, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWithinInterval, parseISO } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useSwipeable } from 'react-swipeable';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import CoverageAlertButton from '../components/scheduler/CoverageAlertButton';

export default function EmployeeScheduler() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showTimeOffModal, setShowTimeOffModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [viewMode, setViewMode] = useState('calendar');
  const navigate = useNavigate();

  const swipeHandlers = useSwipeable({
    onSwipedRight: () => navigate(createPageUrl('Home')),
    preventScrollOnSwipe: true,
    trackMouse: false
  });

  const [shiftForm, setShiftForm] = useState({
    employee_email: '',
    employee_name: '',
    shift_type: 'A',
    start_date: '',
    end_date: '',
    start_time: '07:00',
    end_time: '19:00',
    notes: '',
    station: ''
  });
  const [timeOffForm, setTimeOffForm] = useState({
    start_date: '',
    end_date: '',
    reason: ''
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

  const { data: shifts = [] } = useQuery({
    queryKey: ['employee-shifts'],
    queryFn: () => base44.entities.EmployeeShift.list('-start_date', 500),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: isAdmin,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const createShiftMutation = useMutation({
    mutationFn: (shiftData) => base44.entities.EmployeeShift.create(shiftData),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift created');
      setShowShiftModal(false);
      setEditingShift(null);
    }
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift updated');
      setShowShiftModal(false);
      setEditingShift(null);
    }
  });

  const deleteShiftMutation = useMutation({
    mutationFn: (id) => base44.entities.EmployeeShift.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift deleted');
    }
  });

  const createTimeOffMutation = useMutation({
    mutationFn: (data) => base44.entities.TimeOffRequest.create({
      ...data,
      employee_email: currentUser.email,
      employee_name: currentUser.full_name
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['time-off-requests']);
      toast.success('Time off request submitted');
      setShowTimeOffModal(false);
      setTimeOffForm({ start_date: '', end_date: '', reason: '' });
    }
  });

  const approveTimeOffMutation = useMutation({
    mutationFn: (request) => base44.entities.TimeOffRequest.update(request.id, {
      status: 'approved',
      reviewed_by: currentUser.full_name,
      reviewed_date: new Date().toISOString()
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['time-off-requests']);
      toast.success('Request approved');
    }
  });

  const denyTimeOffMutation = useMutation({
    mutationFn: (request) => base44.entities.TimeOffRequest.update(request.id, {
      status: 'denied',
      reviewed_by: currentUser.full_name,
      reviewed_date: new Date().toISOString()
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['time-off-requests']);
      toast.success('Request denied');
    }
  });

  const myShifts = shifts.filter(s => s.employee_email === currentUser?.email && new Date(s.end_date) >= new Date()).sort((a, b) => new Date(a.start_date) - new Date(b.start_date));

  const myTimeOffRequests = timeOffRequests.filter(r => r.employee_email === currentUser?.email).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const pendingRequests = timeOffRequests.filter(r => r.status === 'pending').sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const handleEditShift = (shift) => {
    setEditingShift(shift);
    setShiftForm({
      employee_email: shift.employee_email,
      employee_name: shift.employee_name,
      shift_type: shift.shift_type,
      start_date: shift.start_date,
      end_date: shift.end_date,
      start_time: shift.start_time || '07:00',
      end_time: shift.end_time || '19:00',
      notes: shift.notes || '',
      station: shift.station || ''
    });
    setShowShiftModal(true);
  };

  const handleSubmitShift = () => {
    if (editingShift) {
      updateShiftMutation.mutate({ id: editingShift.id, data: shiftForm });
    } else {
      createShiftMutation.mutate(shiftForm);
    }
  };

  const handleApproveTimeOff = (request) => {
    approveTimeOffMutation.mutate(request);
  };

  const handleDenyTimeOff = (request) => {
    denyTimeOffMutation.mutate(request);
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = new Date(monthStart);
  calendarStart.setDate(calendarStart.getDate() - monthStart.getDay());
  const calendarEnd = new Date(monthEnd);
  calendarEnd.setDate(calendarEnd.getDate() + (6 - monthEnd.getDay()));
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getShiftsForDay = (day) => {
    return shifts.filter(shift => {
      const shiftStart = parseISO(shift.start_date);
      const shiftEnd = parseISO(shift.end_date);
      return isWithinInterval(day, { start: shiftStart, end: shiftEnd });
    });
  };

  const shiftColors = {
    'A': 'bg-blue-500/20 border-blue-500/40 text-blue-300',
    'B': 'bg-red-500/20 border-red-500/40 text-red-300',
    'C': 'bg-green-500/20 border-green-500/40 text-green-300',
    'Kelly Day': 'bg-purple-500/20 border-purple-500/40 text-purple-300',
    'Training': 'bg-amber-500/20 border-amber-500/40 text-amber-300',
    'Other': 'bg-slate-500/20 border-slate-500/40 text-slate-300'
  };

  if (!currentUser) return null;

  return (
    <PageContainer {...swipeHandlers}>
      <PageHeader
        title="Staff Scheduler"
        subtitle="Manage shifts, time-off requests, and coverage"
        icon={Calendar}
        iconColor="bg-gradient-to-br from-indigo-500 to-purple-600"
        iconGlow="bg-indigo-500/40"
        rightContent={isAdmin && <CoverageAlertButton />}
      />

      <ContentContainer maxWidth="7xl">
        <Tabs defaultValue={isAdmin ? "calendar" : "my-schedule"}>
          <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 mb-4 sm:mb-6 w-full flex flex-wrap gap-1">
            {isAdmin && <TabsTrigger value="calendar" className="flex-1 min-w-[80px] text-xs sm:text-sm">Calendar</TabsTrigger>}
            <TabsTrigger value="my-schedule" className="flex-1 min-w-[80px] text-xs sm:text-sm">My Schedule</TabsTrigger>
            <TabsTrigger value="time-off" className="flex-1 min-w-[80px] text-xs sm:text-sm">Time Off</TabsTrigger>
            {isAdmin && <TabsTrigger value="requests" className="flex-1 min-w-[80px] text-xs sm:text-sm">Requests ({pendingRequests.length})</TabsTrigger>}
          </TabsList>

          {isAdmin && (
            <TabsContent value="calendar" className="space-y-4 sm:space-y-6">
              <GlassCard className="p-3 sm:p-6">
                <div className="flex items-center justify-between gap-2 mb-4 sm:mb-6">
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setViewMode(viewMode === 'calendar' ? 'list' : 'calendar')}
                      className="text-xs sm:text-sm"
                    >
                      {viewMode === 'calendar' ? <List className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                    </Button>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2 flex-1 justify-center">
                    <Button size="sm" variant="outline" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="px-2 sm:px-4">
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <h3 className="text-sm sm:text-lg font-bold text-white whitespace-nowrap px-2">{format(currentMonth, 'MMMM yyyy')}</h3>
                    <Button size="sm" variant="outline" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="px-2 sm:px-4">
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                  <Button size="sm" onClick={() => {
                    setEditingShift(null);
                    setShiftForm({
                      employee_email: '',
                      employee_name: '',
                      shift_type: 'A',
                      start_date: '',
                      end_date: '',
                      start_time: '07:00',
                      end_time: '19:00',
                      notes: '',
                      station: ''
                    });
                    setShowShiftModal(true);
                  }} className="bg-gradient-to-r from-indigo-500 to-purple-600 whitespace-nowrap">
                    <Plus className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Add Shift</span>
                  </Button>
                </div>

                {viewMode === 'calendar' ? (
                  <div className="grid grid-cols-7 gap-1 sm:gap-2">
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                      <div key={idx} className="text-center text-slate-400 text-xs sm:text-sm font-medium p-1 sm:p-2">
                        <span className="hidden sm:inline">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][idx]}</span>
                        <span className="sm:hidden">{day}</span>
                      </div>
                    ))}
                    {calendarDays.map((day, idx) => {
                      const dayShifts = getShiftsForDay(day);
                      const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                      return (
                        <div
                          key={idx}
                          className={`min-h-16 sm:min-h-24 p-1 sm:p-2 border border-slate-700/50 rounded-lg ${
                            isCurrentMonth ? 'bg-slate-800/30' : 'bg-slate-900/20'
                          } ${isSameDay(day, new Date()) ? 'ring-1 sm:ring-2 ring-blue-500/50' : ''}`}
                        >
                          <div className={`text-xs sm:text-sm mb-1 ${isCurrentMonth ? 'text-white' : 'text-slate-600'} font-medium`}>
                            {format(day, 'd')}
                          </div>
                          <div className="space-y-0.5 sm:space-y-1">
                            {dayShifts.slice(0, 3).map(shift => (
                              <div
                                key={shift.id}
                                className={`text-[10px] sm:text-xs p-0.5 sm:p-1 rounded border ${shiftColors[shift.shift_type]} truncate cursor-pointer hover:opacity-80 transition-opacity`}
                                onClick={() => handleEditShift(shift)}
                              >
                                <span className="hidden sm:inline">{shift.employee_name.split(' ')[0]} - {shift.shift_type}</span>
                                <span className="sm:hidden">{shift.shift_type}</span>
                              </div>
                            ))}
                            {dayShifts.length > 3 && (
                              <div className="text-[9px] sm:text-xs text-slate-500 text-center">+{dayShifts.length - 3}</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {shifts.filter(s => {
                      const shiftStart = parseISO(s.start_date);
                      return shiftStart.getMonth() === currentMonth.getMonth() && shiftStart.getFullYear() === currentMonth.getFullYear();
                    }).map(shift => (
                      <div key={shift.id} className={`p-3 border rounded-lg ${shiftColors[shift.shift_type]} cursor-pointer`} onClick={() => handleEditShift(shift)}>
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-semibold">{shift.employee_name}</span> - {shift.shift_type}
                            {shift.start_date && shift.end_date && (
                              <div className="text-xs opacity-80 mt-1">
                                {format(parseISO(shift.start_date), 'MMM d')} - {format(parseISO(shift.end_date), 'MMM d')}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </TabsContent>
          )}

          <TabsContent value="my-schedule" className="space-y-4">
            <GlassCard className="p-4 sm:p-6">
              <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">My Upcoming Shifts</h3>
              {myShifts.length === 0 ? (
                <p className="text-slate-400 text-center py-8 text-sm sm:text-base">No shifts scheduled</p>
              ) : (
                <div className="space-y-3">
                  {myShifts.map(shift => (
                    <div key={shift.id} className={`p-3 sm:p-4 border rounded-lg ${shiftColors[shift.shift_type]}`}>
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm sm:text-base">{shift.shift_type}</span>
                          {shift.station && <span className="text-xs sm:text-sm">• Station {shift.station}</span>}
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs sm:text-sm">
                          {shift.start_date && shift.end_date && (
                            <span>📅 {format(new Date(shift.start_date), 'MMM d')} - {format(new Date(shift.end_date), 'MMM d')}</span>
                          )}
                          {shift.start_time && shift.end_time && (
                            <span>🕐 {shift.start_time} - {shift.end_time}</span>
                          )}
                        </div>
                        {shift.notes && <p className="text-xs sm:text-sm mt-1 sm:mt-2 opacity-80">{shift.notes}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </TabsContent>

          <TabsContent value="time-off" className="space-y-4">
            <GlassCard className="p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h3 className="text-base sm:text-lg font-semibold text-white">My Time Off Requests</h3>
                <Button size="sm" onClick={() => setShowTimeOffModal(true)} className="bg-gradient-to-r from-indigo-500 to-purple-600 w-full sm:w-auto">
                  <Plus className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                  Request Time Off
                </Button>
              </div>
              {myTimeOffRequests.length === 0 ? (
                <p className="text-slate-400 text-center py-8 text-sm sm:text-base">No time off requests</p>
              ) : (
                <div className="space-y-3">
                  {myTimeOffRequests.map(request => (
                    <div key={request.id} className={`p-3 sm:p-4 border rounded-lg ${
                      request.status === 'approved' ? 'bg-green-500/10 border-green-500/30' :
                      request.status === 'denied' ? 'bg-red-500/10 border-red-500/30' :
                      'bg-amber-500/10 border-amber-500/30'
                    }`}>
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                          <span className="font-semibold capitalize text-sm sm:text-base">{request.status}</span>
                          {request.start_date && request.end_date && (
                            <span className="text-xs sm:text-sm">• {format(new Date(request.start_date), 'MMM d')} - {format(new Date(request.end_date), 'MMM d')}</span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm opacity-90">{request.reason}</p>
                        {request.admin_notes && (
                          <p className="text-xs sm:text-sm mt-1 opacity-70">Admin: {request.admin_notes}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </TabsContent>

          {isAdmin && (
            <TabsContent value="requests" className="space-y-4">
              <GlassCard className="p-4 sm:p-6">
                <h3 className="text-base sm:text-lg font-semibold text-white mb-3 sm:mb-4">Pending Time Off Requests</h3>
                {pendingRequests.length === 0 ? (
                  <p className="text-slate-400 text-center py-8 text-sm sm:text-base">No pending requests</p>
                ) : (
                  <div className="space-y-3">
                    {pendingRequests.map(request => (
                      <div key={request.id} className="p-3 sm:p-4 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                        <div className="flex flex-col gap-3">
                          <div className="flex-1">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mb-2">
                              <span className="font-semibold text-white text-sm sm:text-base">{request.employee_name}</span>
                              {request.start_date && request.end_date && (
                                <span className="text-xs sm:text-sm text-slate-400">• {format(new Date(request.start_date), 'MMM d')} - {format(new Date(request.end_date), 'MMM d')}</span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-300">{request.reason}</p>
                            {request.created_date && (
                              <p className="text-[10px] sm:text-xs text-slate-500 mt-1 sm:mt-2">Requested {format(new Date(request.created_date), 'MMM d, yyyy')}</p>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" className="flex-1 sm:flex-none border-green-500/50 text-green-400 hover:bg-green-500/10 text-xs sm:text-sm" onClick={() => handleApproveTimeOff(request)}>
                              <Check className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                              Approve
                            </Button>
                            <Button size="sm" variant="outline" className="flex-1 sm:flex-none border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs sm:text-sm" onClick={() => handleDenyTimeOff(request)}>
                              <X className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                              Deny
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </TabsContent>
          )}
        </Tabs>
      </ContentContainer>

      {/* Add/Edit Shift Modal */}
      <Dialog open={showShiftModal} onOpenChange={setShowShiftModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">{editingShift ? 'Edit Shift' : 'Add Shift'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 sm:space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">Employee</Label>
                <Select value={shiftForm.employee_email} onValueChange={(value) => {
                  const user = users.find(u => u.email === value);
                  setShiftForm({ ...shiftForm, employee_email: value, employee_name: user?.full_name || '' });
                }}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-sm">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {users.map(user => (
                      <SelectItem key={user.email} value={user.email} className="text-sm">{user.full_name || user.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">Shift Type</Label>
                <Select value={shiftForm.shift_type} onValueChange={(value) => setShiftForm({ ...shiftForm, shift_type: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="A" className="text-sm">A-Shift</SelectItem>
                    <SelectItem value="B" className="text-sm">B-Shift</SelectItem>
                    <SelectItem value="C" className="text-sm">C-Shift</SelectItem>
                    <SelectItem value="Kelly Day" className="text-sm">Kelly Day</SelectItem>
                    <SelectItem value="Training" className="text-sm">Training</SelectItem>
                    <SelectItem value="Other" className="text-sm">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">Start Date</Label>
                <Input type="date" value={shiftForm.start_date} onChange={(e) => setShiftForm({ ...shiftForm, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-sm" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">End Date</Label>
                <Input type="date" value={shiftForm.end_date} onChange={(e) => setShiftForm({ ...shiftForm, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">Start Time</Label>
                <Input type="time" value={shiftForm.start_time} onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-sm" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">End Time</Label>
                <Input type="time" value={shiftForm.end_time} onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-sm" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs sm:text-sm">Station (Optional)</Label>
              <Input value={shiftForm.station} onChange={(e) => setShiftForm({ ...shiftForm, station: e.target.value })} placeholder="e.g., Station 1" className="bg-slate-800/50 border-slate-700/50 text-sm" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs sm:text-sm">Notes (Optional)</Label>
              <Textarea value={shiftForm.notes} onChange={(e) => setShiftForm({ ...shiftForm, notes: e.target.value })} className="bg-slate-800/50 border-slate-700/50 min-h-[60px] sm:min-h-[80px] text-sm" />
            </div>
            <div className="flex gap-2 sm:gap-3">
              <Button onClick={handleSubmitShift} className="flex-1 bg-gradient-to-r from-indigo-500 to-purple-600 text-sm">
                {editingShift ? 'Update Shift' : 'Create Shift'}
              </Button>
              {editingShift && (
                <Button variant="outline" size="sm" className="border-red-500/50 text-red-400 px-3" onClick={() => {
                  deleteShiftMutation.mutate(editingShift.id);
                  setShowShiftModal(false);
                  setEditingShift(null);
                }}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Time Off Request Modal */}
      <Dialog open={showTimeOffModal} onOpenChange={setShowTimeOffModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Request Time Off</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 sm:space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">Start Date</Label>
                <Input type="date" value={timeOffForm.start_date} onChange={(e) => setTimeOffForm({ ...timeOffForm, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-sm" />
              </div>
              <div className="space-y-2">
                <Label className="text-xs sm:text-sm">End Date</Label>
                <Input type="date" value={timeOffForm.end_date} onChange={(e) => setTimeOffForm({ ...timeOffForm, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-sm" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs sm:text-sm">Reason</Label>
              <Textarea value={timeOffForm.reason} onChange={(e) => setTimeOffForm({ ...timeOffForm, reason: e.target.value })} placeholder="Vacation, personal, sick, etc." className="bg-slate-800/50 border-slate-700/50 min-h-[80px] sm:min-h-[100px] text-sm" />
            </div>
            <Button onClick={() => createTimeOffMutation.mutate(timeOffForm)} disabled={!timeOffForm.start_date || !timeOffForm.end_date || !timeOffForm.reason} className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-sm">
              Submit Request
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}