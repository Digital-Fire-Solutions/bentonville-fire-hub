import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar as CalendarIcon, Clock, Users, Plus, Edit, Trash2, Check, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek } from 'date-fns';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import CoverageAlertButton from '../components/scheduler/CoverageAlertButton';

export default function EmployeeScheduler() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showTimeOffModal, setShowTimeOffModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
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
      setIsAdmin(user?.role === 'admin');
    };
    fetchUser();
  }, []);

  const { data: shifts = [] } = useQuery({
    queryKey: ['employee-shifts'],
    queryFn: () => base44.entities.EmployeeShift.list('-start_date'),
    enabled: !!currentUser,
    staleTime: 5 * 60 * 1000,
    cacheTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date'),
    enabled: !!currentUser,
    staleTime: 5 * 60 * 1000,
    cacheTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list(),
    enabled: isAdmin && !!currentUser,
    staleTime: 15 * 60 * 1000,
    cacheTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const createShiftMutation = useMutation({
    mutationFn: (data) => base44.entities.EmployeeShift.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      setShowShiftModal(false);
      setEditingShift(null);
      toast.success('Shift created');
    }
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      setShowShiftModal(false);
      setEditingShift(null);
      toast.success('Shift updated');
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
      setShowTimeOffModal(false);
      setTimeOffForm({ start_date: '', end_date: '', reason: '' });
      toast.success('Time off request submitted');
    }
  });

  const updateTimeOffMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.TimeOffRequest.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['time-off-requests']);
      toast.success('Request updated');
    }
  });

  const handleSubmitShift = () => {
    if (editingShift) {
      updateShiftMutation.mutate({ id: editingShift.id, data: shiftForm });
    } else {
      createShiftMutation.mutate(shiftForm);
    }
  };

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

  const handleApproveTimeOff = (request) => {
    updateTimeOffMutation.mutate({
      id: request.id,
      data: {
        status: 'approved',
        reviewed_by: currentUser.email,
        reviewed_date: new Date().toISOString()
      }
    });
  };

  const handleDenyTimeOff = (request) => {
    updateTimeOffMutation.mutate({
      id: request.id,
      data: {
        status: 'denied',
        reviewed_by: currentUser.email,
        reviewed_date: new Date().toISOString()
      }
    });
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getShiftsForDay = (day) => {
    return shifts.filter(shift => {
      const shiftStart = new Date(shift.start_date);
      const shiftEnd = new Date(shift.end_date);
      return day >= shiftStart && day <= shiftEnd;
    });
  };

  // Show loading state until user is loaded
  if (!currentUser) {
    return (
      <PageContainer>
        <PageHeader
          title="Employee Scheduler"
          subtitle="Loading..."
          icon={CalendarIcon}
          iconColor="bg-gradient-to-br from-indigo-500 to-purple-600"
          iconGlow="bg-indigo-500/40"
        />
        <ContentContainer maxWidth="7xl">
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        </ContentContainer>
      </PageContainer>
    );
  }

  const myShifts = shifts.filter(s => s.employee_email === currentUser?.email);
  const myTimeOffRequests = timeOffRequests.filter(r => r.employee_email === currentUser?.email);
  const pendingRequests = timeOffRequests.filter(r => r.status === 'pending');

  const shiftColors = {
    'A': 'bg-blue-500/20 border-blue-500/50 text-blue-300',
    'B': 'bg-green-500/20 border-green-500/50 text-green-300',
    'C': 'bg-purple-500/20 border-purple-500/50 text-purple-300',
    'Kelly Day': 'bg-amber-500/20 border-amber-500/50 text-amber-300',
    'Training': 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300',
    'Other': 'bg-slate-500/20 border-slate-500/50 text-slate-300'
  };

  return (
    <PageContainer>
      <PageHeader
        title="Employee Scheduler"
        subtitle="Manage shifts and time off"
        icon={CalendarIcon}
        iconColor="bg-gradient-to-br from-indigo-500 to-purple-600"
        iconGlow="bg-indigo-500/40"
        rightContent={isAdmin && <CoverageAlertButton />}
      />

      <ContentContainer maxWidth="7xl">
        <Tabs defaultValue={isAdmin ? "calendar" : "my-schedule"}>
          <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 mb-6">
            {isAdmin && <TabsTrigger value="calendar">Calendar</TabsTrigger>}
            <TabsTrigger value="my-schedule">My Schedule</TabsTrigger>
            <TabsTrigger value="time-off">Time Off</TabsTrigger>
            {isAdmin && <TabsTrigger value="requests">Requests ({pendingRequests.length})</TabsTrigger>}
          </TabsList>

          {/* Calendar View */}
          {isAdmin && (
            <TabsContent value="calendar" className="space-y-6">
              <GlassCard>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <Button variant="outline" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                      Previous
                    </Button>
                    <h3 className="text-xl font-bold text-white">{format(currentMonth, 'MMMM yyyy')}</h3>
                    <Button variant="outline" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                      Next
                    </Button>
                  </div>
                  <Button onClick={() => {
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
                  }} className="bg-gradient-to-r from-indigo-500 to-purple-600">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Shift
                  </Button>
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 gap-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                    <div key={day} className="text-center text-slate-400 text-sm font-medium p-2">
                      {day}
                    </div>
                  ))}
                  {calendarDays.map((day, idx) => {
                    const dayShifts = getShiftsForDay(day);
                    const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                    return (
                      <div
                        key={idx}
                        className={`min-h-24 p-2 border border-slate-700/50 rounded-lg ${
                          isCurrentMonth ? 'bg-slate-800/30' : 'bg-slate-900/20'
                        } ${isSameDay(day, new Date()) ? 'ring-2 ring-blue-500/50' : ''}`}
                      >
                        <div className={`text-sm mb-1 ${isCurrentMonth ? 'text-white' : 'text-slate-600'}`}>
                          {format(day, 'd')}
                        </div>
                        <div className="space-y-1">
                          {dayShifts.map(shift => (
                            <div
                              key={shift.id}
                              className={`text-xs p-1 rounded border ${shiftColors[shift.shift_type]} truncate cursor-pointer hover:opacity-80`}
                              onClick={() => handleEditShift(shift)}
                            >
                              {shift.employee_name.split(' ')[0]} - {shift.shift_type}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </TabsContent>
          )}

          {/* My Schedule */}
          <TabsContent value="my-schedule" className="space-y-4">
            <GlassCard>
              <h3 className="text-lg font-semibold text-white mb-4">My Upcoming Shifts</h3>
              {myShifts.length === 0 ? (
                <p className="text-slate-400 text-center py-8">No shifts scheduled</p>
              ) : (
                <div className="space-y-3">
                  {myShifts.map(shift => (
                    <div key={shift.id} className={`p-4 border rounded-lg ${shiftColors[shift.shift_type]}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-semibold">{shift.shift_type}</span>
                            {shift.station && <span className="text-sm">• Station {shift.station}</span>}
                          </div>
                          <div className="flex items-center gap-4 text-sm">
                            <span>📅 {format(new Date(shift.start_date), 'MMM d')} - {format(new Date(shift.end_date), 'MMM d')}</span>
                            <span>🕐 {shift.start_time} - {shift.end_time}</span>
                          </div>
                          {shift.notes && <p className="text-sm mt-2 opacity-80">{shift.notes}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </TabsContent>

          {/* Time Off */}
          <TabsContent value="time-off" className="space-y-4">
            <GlassCard>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">My Time Off Requests</h3>
                <Button onClick={() => setShowTimeOffModal(true)} className="bg-gradient-to-r from-indigo-500 to-purple-600">
                  <Plus className="w-4 h-4 mr-2" />
                  Request Time Off
                </Button>
              </div>
              {myTimeOffRequests.length === 0 ? (
                <p className="text-slate-400 text-center py-8">No time off requests</p>
              ) : (
                <div className="space-y-3">
                  {myTimeOffRequests.map(request => (
                    <div key={request.id} className={`p-4 border rounded-lg ${
                      request.status === 'approved' ? 'bg-green-500/10 border-green-500/30' :
                      request.status === 'denied' ? 'bg-red-500/10 border-red-500/30' :
                      'bg-amber-500/10 border-amber-500/30'
                    }`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-semibold capitalize">{request.status}</span>
                            <span className="text-sm">• {format(new Date(request.start_date), 'MMM d')} - {format(new Date(request.end_date), 'MMM d')}</span>
                          </div>
                          <p className="text-sm opacity-90">{request.reason}</p>
                          {request.admin_notes && (
                            <p className="text-sm mt-2 opacity-70">Admin: {request.admin_notes}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </TabsContent>

          {/* Admin: Pending Requests */}
          {isAdmin && (
            <TabsContent value="requests" className="space-y-4">
              <GlassCard>
                <h3 className="text-lg font-semibold text-white mb-4">Pending Time Off Requests</h3>
                {pendingRequests.length === 0 ? (
                  <p className="text-slate-400 text-center py-8">No pending requests</p>
                ) : (
                  <div className="space-y-3">
                    {pendingRequests.map(request => (
                      <div key={request.id} className="p-4 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="font-semibold text-white">{request.employee_name}</span>
                              <span className="text-sm text-slate-400">• {format(new Date(request.start_date), 'MMM d')} - {format(new Date(request.end_date), 'MMM d')}</span>
                            </div>
                            <p className="text-sm text-slate-300">{request.reason}</p>
                            <p className="text-xs text-slate-500 mt-2">Requested {format(new Date(request.created_date), 'MMM d, yyyy')}</p>
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" className="border-green-500/50 text-green-400 hover:bg-green-500/10" onClick={() => handleApproveTimeOff(request)}>
                              <Check className="w-4 h-4 mr-1" />
                              Approve
                            </Button>
                            <Button size="sm" variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10" onClick={() => handleDenyTimeOff(request)}>
                              <X className="w-4 h-4 mr-1" />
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
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>{editingShift ? 'Edit Shift' : 'Add Shift'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Employee</Label>
                <Select value={shiftForm.employee_email} onValueChange={(value) => {
                  const user = users.find(u => u.email === value);
                  setShiftForm({ ...shiftForm, employee_email: value, employee_name: user?.full_name || '' });
                }}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {users.map(user => (
                      <SelectItem key={user.email} value={user.email}>{user.full_name || user.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Shift Type</Label>
                <Select value={shiftForm.shift_type} onValueChange={(value) => setShiftForm({ ...shiftForm, shift_type: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="A">A-Shift</SelectItem>
                    <SelectItem value="B">B-Shift</SelectItem>
                    <SelectItem value="C">C-Shift</SelectItem>
                    <SelectItem value="Kelly Day">Kelly Day</SelectItem>
                    <SelectItem value="Training">Training</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={shiftForm.start_date} onChange={(e) => setShiftForm({ ...shiftForm, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50" />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="date" value={shiftForm.end_date} onChange={(e) => setShiftForm({ ...shiftForm, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input type="time" value={shiftForm.start_time} onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50" />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input type="time" value={shiftForm.end_time} onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Station (Optional)</Label>
              <Input value={shiftForm.station} onChange={(e) => setShiftForm({ ...shiftForm, station: e.target.value })} placeholder="e.g., Station 1" className="bg-slate-800/50 border-slate-700/50" />
            </div>
            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea value={shiftForm.notes} onChange={(e) => setShiftForm({ ...shiftForm, notes: e.target.value })} className="bg-slate-800/50 border-slate-700/50" />
            </div>
            <div className="flex gap-3">
              <Button onClick={handleSubmitShift} className="flex-1 bg-gradient-to-r from-indigo-500 to-purple-600">
                {editingShift ? 'Update Shift' : 'Create Shift'}
              </Button>
              {editingShift && (
                <Button variant="outline" className="border-red-500/50 text-red-400" onClick={() => {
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
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Request Time Off</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={timeOffForm.start_date} onChange={(e) => setTimeOffForm({ ...timeOffForm, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50" />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="date" value={timeOffForm.end_date} onChange={(e) => setTimeOffForm({ ...timeOffForm, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Reason</Label>
              <Textarea value={timeOffForm.reason} onChange={(e) => setTimeOffForm({ ...timeOffForm, reason: e.target.value })} placeholder="Vacation, personal, sick, etc." className="bg-slate-800/50 border-slate-700/50" />
            </div>
            <Button onClick={() => createTimeOffMutation.mutate(timeOffForm)} disabled={!timeOffForm.start_date || !timeOffForm.end_date || !timeOffForm.reason} className="w-full bg-gradient-to-r from-indigo-500 to-purple-600">
              Submit Request
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}