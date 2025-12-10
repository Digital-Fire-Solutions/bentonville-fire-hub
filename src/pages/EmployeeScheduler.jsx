import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Plus, Check, X, Trash2, ChevronLeft, ChevronRight, ArrowRightLeft, Users, TrendingUp, BarChart3, FileText } from 'lucide-react';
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
import StationSelector from '../components/scheduler/StationSelector';
import ShiftSwapCard from '../components/scheduler/ShiftSwapCard';
import LeaveBalanceCard from '../components/scheduler/LeaveBalanceCard';
import StaffingMatrix from '../components/scheduler/StaffingMatrix';
import CallbackManager from '../components/scheduler/CallbackManager';
import ShiftBiddingSystem from '../components/scheduler/ShiftBiddingSystem';
import DailyStaffingModal from '../components/scheduler/DailyStaffingModal';

export default function EmployeeScheduler() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedStation, setSelectedStation] = useState('all');
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showTimeOffModal, setShowTimeOffModal] = useState(false);
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [swapView, setSwapView] = useState('mine');
  const [showStaffingModal, setShowStaffingModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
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
    station: '',
    role: 'firefighter',
    start_date: '',
    end_date: '',
    start_time: '07:00',
    end_time: '07:00',
    notes: ''
  });

  const [timeOffForm, setTimeOffForm] = useState({
    leave_type: 'vacation',
    start_date: '',
    end_date: '',
    hours_requested: 0,
    reason: ''
  });

  const [swapForm, setSwapForm] = useState({
    target_employee_email: '',
    my_shift_date: '',
    their_shift_date: '',
    start_time: '07:00',
    end_time: '07:00',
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

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: isAdmin,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000
  });

  // Get shifts and auto-generate for users with assigned shifts
  const { data: manualShifts = [] } = useQuery({
    queryKey: ['employee-shifts'],
    queryFn: () => base44.entities.EmployeeShift.list('-start_date', 500),
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000
  });

  // Generate automatic shifts based on 48/96 rotation
  const getShiftForDate = (date) => {
    // Dec 10, 2025 is C shift (day 0)
    const baseDate = new Date('2025-12-10');
    const daysDiff = Math.floor((date - baseDate) / (1000 * 60 * 60 * 24));
    const cycleDay = ((daysDiff % 6) + 6) % 6;
    
    if (cycleDay === 0 || cycleDay === 1) return 'C';
    if (cycleDay === 2 || cycleDay === 3) return 'A';
    return 'B';
  };

  const generateAutoShifts = () => {
    if (!users.length) return [];
    
    const autoShifts = [];
    const startDate = new Date(currentMonth);
    startDate.setDate(1);
    const endDate = new Date(currentMonth);
    endDate.setMonth(endDate.getMonth() + 2);
    
    const activeUsers = users.filter(u => u.assigned_shift && u.assigned_station && u.assigned_role && u.is_active !== false);
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const shiftType = getShiftForDate(d);
      const dateStr = format(d, 'yyyy-MM-dd');
      
      activeUsers.forEach(user => {
        if (user.assigned_shift === shiftType) {
          autoShifts.push({
            id: `auto-${user.email}-${dateStr}`,
            employee_email: user.email,
            employee_name: user.full_name,
            shift_type: shiftType,
            station: user.assigned_station,
            role: user.assigned_role,
            start_date: dateStr,
            end_date: dateStr,
            start_time: '07:00',
            end_time: '07:00',
            status: 'scheduled',
            is_auto_generated: true
          });
        }
      });
    }
    
    return autoShifts;
  };

  const autoShifts = generateAutoShifts();
  const shifts = [...manualShifts, ...autoShifts];

  const { data: timeOffRequests = [] } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200),
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000
  });

  const { data: shiftSwaps = [] } = useQuery({
    queryKey: ['shift-swaps'],
    queryFn: () => base44.entities.ShiftSwap.list('-created_date', 100),
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000
  });

  const { data: leaveBalance } = useQuery({
    queryKey: ['leave-balance', currentUser?.email],
    queryFn: async () => {
      if (!currentUser) return null;
      const balances = await base44.entities.LeaveBalance.filter({ 
        employee_email: currentUser.email,
        year: new Date().getFullYear()
      });
      return balances[0] || null;
    },
    enabled: !!currentUser
  });

  const { data: employeeRoles = [] } = useQuery({
    queryKey: ['employee-roles'],
    queryFn: () => base44.entities.EmployeeRole.filter({ is_active: true }),
    enabled: isAdmin,
    staleTime: 30 * 60 * 1000
  });

  const createShiftMutation = useMutation({
    mutationFn: (shiftData) => base44.entities.EmployeeShift.create(shiftData),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift created');
      setShowShiftModal(false);
      resetShiftForm();
    }
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift updated');
      setShowShiftModal(false);
      resetShiftForm();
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
      setTimeOffForm({ leave_type: 'vacation', start_date: '', end_date: '', hours_requested: 0, reason: '' });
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

  const createSwapMutation = useMutation({
    mutationFn: (data) => base44.entities.ShiftSwap.create({
      ...data,
      requesting_employee_email: currentUser.email,
      requesting_employee_name: currentUser.full_name,
      status: 'pending'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-swaps']);
      toast.success('Swap request sent to employee for approval');
      setShowSwapModal(false);
      setSwapForm({ target_employee_email: '', my_shift_date: '', their_shift_date: '', start_time: '07:00', end_time: '07:00', reason: '' });
    }
  });

  const resetShiftForm = () => {
    setEditingShift(null);
    setShiftForm({
      employee_email: '',
      employee_name: '',
      shift_type: 'A',
      station: '',
      role: 'firefighter',
      start_date: '',
      end_date: '',
      start_time: '07:00',
      end_time: '07:00',
      notes: ''
    });
  };

  const myShifts = shifts.filter(s => 
    s.employee_email === currentUser?.email && 
    new Date(s.end_date) >= new Date()
  ).sort((a, b) => new Date(a.start_date) - new Date(b.start_date));

  const myTimeOffRequests = timeOffRequests.filter(r => 
    r.employee_email === currentUser?.email
  ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const pendingRequests = timeOffRequests.filter(r => 
    r.status === 'pending'
  ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

  const mySwaps = shiftSwaps.filter(s => 
    s.requesting_employee_email === currentUser?.email || 
    s.target_employee_email === currentUser?.email
  );

  const pendingSwaps = shiftSwaps.filter(s => s.status === 'pending' || s.status === 'accepted');

  const handleEditShift = (shift) => {
    setEditingShift(shift);
    setShiftForm({
      employee_email: shift.employee_email,
      employee_name: shift.employee_name,
      shift_type: shift.shift_type,
      station: shift.station || '',
      role: shift.role || 'firefighter',
      start_date: shift.start_date,
      end_date: shift.end_date,
      start_time: shift.start_time || '07:00',
      end_time: shift.end_time || '07:00',
      notes: shift.notes || ''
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

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = new Date(monthStart);
  calendarStart.setDate(calendarStart.getDate() - monthStart.getDay());
  const calendarEnd = new Date(monthEnd);
  calendarEnd.setDate(calendarEnd.getDate() + (6 - monthEnd.getDay()));
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getShiftsForDay = (day) => {
    return shifts.filter(shift => {
      if (selectedStation !== 'all' && shift.station !== selectedStation) return false;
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
        subtitle="Shift management"
        icon={Calendar}
        iconColor="bg-gradient-to-br from-indigo-500 to-purple-600"
        iconGlow="bg-indigo-500/40"
        rightContent={isAdmin && <CoverageAlertButton />}
      />

      <ContentContainer maxWidth="7xl">
        <Tabs defaultValue={isAdmin ? "calendar" : "my-schedule"} className="space-y-4">
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 inline-flex sm:w-full min-w-max">
              {isAdmin && <TabsTrigger value="calendar" className="text-xs sm:text-sm whitespace-nowrap">Calendar</TabsTrigger>}
              <TabsTrigger value="my-schedule" className="text-xs sm:text-sm whitespace-nowrap">My Shifts</TabsTrigger>
              <TabsTrigger value="time-off" className="text-xs sm:text-sm whitespace-nowrap">Time Off</TabsTrigger>
              <TabsTrigger value="swaps" className="text-xs sm:text-sm whitespace-nowrap">
                Swaps
                {mySwaps.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-purple-500 text-white text-[10px] font-bold">
                    {mySwaps.length}
                  </span>
                )}
              </TabsTrigger>
              {isAdmin && (
                <TabsTrigger value="requests" className="text-xs sm:text-sm whitespace-nowrap">
                  Requests
                  {pendingRequests.length > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                      {pendingRequests.length}
                    </span>
                  )}
                </TabsTrigger>
              )}
              {isAdmin && <TabsTrigger value="staffing" className="text-xs sm:text-sm whitespace-nowrap">Staffing</TabsTrigger>}
            </TabsList>
          </div>

          {isAdmin && (
            <TabsContent value="calendar" className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <StationSelector 
                  stations={stations} 
                  selectedStation={selectedStation} 
                  onStationChange={setSelectedStation}
                  className="bg-slate-700 border-slate-600"
                />
                <div className="flex gap-2 w-full sm:w-auto">
                  <Button size="sm" variant="outline" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="flex-1 sm:flex-none">
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <div className="flex-1 sm:flex-none text-center">
                    <span className="text-sm sm:text-base font-bold text-white">{format(currentMonth, 'MMMM yyyy')}</span>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="flex-1 sm:flex-none">
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                  <Button size="sm" onClick={() => { resetShiftForm(); setShowShiftModal(true); }} className="bg-gradient-to-r from-indigo-500 to-purple-600">
                    <Plus className="w-4 h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Add Shift</span>
                  </Button>
                </div>
              </div>

              <GlassCard className="p-2 sm:p-4">
                <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                    <div key={idx} className="text-center text-slate-400 text-[10px] sm:text-sm font-medium p-1">
                      <span className="hidden sm:inline">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][idx]}</span>
                      <span className="sm:hidden">{day}</span>
                    </div>
                  ))}
                  {calendarDays.map((day, idx) => {
                   const dayShifts = getShiftsForDay(day);
                   const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                   const expectedShift = getShiftForDate(day);

                   // Group by station and count
                   const stationCounts = {};
                   dayShifts.forEach(shift => {
                     const stationId = shift.station || 'unassigned';
                     if (!stationCounts[stationId]) stationCounts[stationId] = 0;
                     stationCounts[stationId]++;
                   });

                   return (
                     <div
                       key={idx}
                       className={`min-h-16 sm:min-h-28 p-0.5 sm:p-1 border border-slate-700/50 rounded cursor-pointer hover:bg-slate-700/30 transition-colors ${
                         isCurrentMonth ? 'bg-slate-800/30' : 'bg-slate-900/20'
                       } ${isSameDay(day, new Date()) ? 'ring-1 ring-blue-500/50' : ''}`}
                       onClick={() => {
                         setSelectedDate(day);
                         setShowStaffingModal(true);
                       }}
                     >
                       <div className="flex items-center justify-between mb-0.5">
                         <div className={`text-[10px] sm:text-xs ${isCurrentMonth ? 'text-white' : 'text-slate-600'} font-medium`}>
                           {format(day, 'd')}
                         </div>
                         <div className={`text-[8px] px-1 rounded ${shiftColors[expectedShift]}`}>
                           {expectedShift}
                         </div>
                       </div>
                       <div className="space-y-0.5 text-[10px] sm:text-xs">
                         {Object.entries(stationCounts).map(([stationId, count]) => {
                           const station = stations.find(s => s.id === stationId);
                           const minStaffing = station?.min_staffing 
                             ? Object.values(station.min_staffing).reduce((sum, val) => sum + (val || 0), 0) 
                             : 0;
                           const meetsMin = count >= minStaffing;
                           return (
                             <div key={stationId} className="flex items-center justify-between text-slate-300">
                               <span>{station ? `St${station.number}` : 'N/A'}</span>
                               <span className={`font-semibold ${meetsMin ? 'text-green-400' : 'text-red-400'}`}>{count}</span>
                             </div>
                           );
                         })}
                         {dayShifts.length === 0 && (
                           <div className="text-center text-slate-500 text-[9px] py-2">Click to staff</div>
                         )}
                       </div>
                     </div>
                   );
                  })}
                </div>
              </GlassCard>
            </TabsContent>
          )}

          <TabsContent value="my-schedule" className="space-y-4">
            <div className="grid lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <GlassCard className="p-4">
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3">My Upcoming Shifts</h3>
                  {myShifts.length === 0 ? (
                    <p className="text-slate-400 text-center py-8 text-sm">No shifts scheduled</p>
                  ) : (
                    <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                      {myShifts.map(shift => (
                        <div key={shift.id} className={`p-3 border rounded-lg ${shiftColors[shift.shift_type]}`}>
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 flex-wrap text-sm sm:text-base">
                              <span className="font-semibold">{shift.shift_type}</span>
                              {shift.station && <span className="text-xs">• {stations.find(s => s.id === shift.station)?.name || shift.station}</span>}
                              {shift.role && <span className="text-xs capitalize">• {shift.role}</span>}
                            </div>
                            <div className="text-xs sm:text-sm">
                              📅 {format(new Date(shift.start_date), 'MMM d')} - {format(new Date(shift.end_date), 'MMM d')}
                              {shift.start_time && shift.end_time && (
                                <span className="ml-2">🕐 {shift.start_time}-{shift.end_time}</span>
                              )}
                            </div>
                            {shift.notes && <p className="text-xs mt-1 opacity-80">{shift.notes}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </GlassCard>
              </div>
              <div>
                <LeaveBalanceCard balance={leaveBalance} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="time-off" className="space-y-4">
            <GlassCard className="p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base sm:text-lg font-semibold text-white">My Time Off Requests</h3>
                <Button size="sm" onClick={() => setShowTimeOffModal(true)} className="bg-gradient-to-r from-indigo-500 to-purple-600">
                  <Plus className="w-4 h-4 mr-2" />
                  Request
                </Button>
              </div>
              {myTimeOffRequests.length === 0 ? (
                <p className="text-slate-400 text-center py-8 text-sm">No time off requests</p>
              ) : (
                <div className="space-y-2">
                  {myTimeOffRequests.map(request => (
                    <div key={request.id} className={`p-3 border rounded-lg ${
                      request.status === 'approved' ? 'bg-green-500/10 border-green-500/30' :
                      request.status === 'denied' ? 'bg-red-500/10 border-red-500/30' :
                      'bg-amber-500/10 border-amber-500/30'
                    }`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold capitalize text-sm">{request.status}</span>
                        <span className="text-xs text-slate-400">{request.leave_type}</span>
                      </div>
                      <p className="text-xs sm:text-sm">
                        {format(new Date(request.start_date), 'MMM d')} - {format(new Date(request.end_date), 'MMM d')}
                        {request.hours_requested && <span className="ml-2">({request.hours_requested}h)</span>}
                      </p>
                      <p className="text-xs mt-1 opacity-90">{request.reason}</p>
                      {request.admin_notes && <p className="text-xs mt-1 opacity-70">Admin: {request.admin_notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </TabsContent>

          <TabsContent value="swaps" className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
              <Select value={swapView} onValueChange={setSwapView}>
                <SelectTrigger className="w-full sm:w-48 bg-slate-900/40 border-white/10 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  <SelectItem value="mine">My Swaps</SelectItem>
                  <SelectItem value="callback">Callbacks</SelectItem>
                  <SelectItem value="bidding">Shift Bidding</SelectItem>
                </SelectContent>
              </Select>
              {swapView === 'mine' && (
                <Button size="sm" onClick={() => setShowSwapModal(true)} className="bg-gradient-to-r from-purple-500 to-pink-600">
                  <ArrowRightLeft className="w-4 h-4 mr-2" />
                  Request Swap
                </Button>
              )}
            </div>

            {swapView === 'mine' && (
              <GlassCard className="p-4">
                {mySwaps.length === 0 ? (
                  <p className="text-slate-400 text-center py-8 text-sm">No swap requests</p>
                ) : (
                  <div className="space-y-3">
                    {mySwaps.map(swap => (
                      <ShiftSwapCard 
                        key={swap.id} 
                        swap={swap} 
                        shifts={shifts}
                        isAdmin={isAdmin}
                        currentUser={currentUser}
                      />
                    ))}
                  </div>
                )}
              </GlassCard>
            )}

            {swapView === 'callback' && (
              <CallbackManager stations={stations} currentUser={currentUser} />
            )}

            {swapView === 'bidding' && (
              <ShiftBiddingSystem openShifts={[]} stations={stations} currentUser={currentUser} />
            )}
          </TabsContent>

          {isAdmin && (
            <TabsContent value="requests" className="space-y-4">
              <GlassCard className="p-4">
                <h3 className="text-base sm:text-lg font-semibold text-white mb-3">Pending Time Off Requests</h3>
                {pendingRequests.length === 0 ? (
                  <p className="text-slate-400 text-center py-8 text-sm">No pending requests</p>
                ) : (
                  <div className="space-y-2">
                    {pendingRequests.map(request => (
                      <div key={request.id} className="p-3 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                          <div>
                            <span className="font-semibold text-white text-sm">{request.employee_name}</span>
                            <span className="text-xs text-slate-400 ml-2">
                              {format(new Date(request.start_date), 'MMM d')} - {format(new Date(request.end_date), 'MMM d')}
                            </span>
                          </div>
                          <span className="text-xs text-slate-500 capitalize">{request.leave_type}</span>
                        </div>
                        <p className="text-xs text-slate-300 mb-2">{request.reason}</p>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" className="flex-1 border-green-500/50 text-green-400 hover:bg-green-500/10 text-xs" onClick={() => approveTimeOffMutation.mutate(request)}>
                            <Check className="w-3 h-3 mr-1" />
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs" onClick={() => denyTimeOffMutation.mutate(request)}>
                            <X className="w-3 h-3 mr-1" />
                            Deny
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>

              {pendingSwaps.length > 0 && (
                <GlassCard className="p-4">
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3">Pending Shift Swaps</h3>
                  <div className="space-y-3">
                    {pendingSwaps.map(swap => (
                      <ShiftSwapCard 
                        key={swap.id} 
                        swap={swap} 
                        shifts={shifts}
                        isAdmin={isAdmin}
                        currentUser={currentUser}
                      />
                    ))}
                  </div>
                </GlassCard>
              )}
            </TabsContent>
          )}



          {isAdmin && (
            <TabsContent value="staffing" className="space-y-4">
              <StaffingMatrix 
                date={new Date()} 
                shifts={shifts}
                stations={stations}
                roles={employeeRoles}
              />
            </TabsContent>
          )}
        </Tabs>
      </ContentContainer>

      {/* Add/Edit Shift Modal */}
      <Dialog open={showShiftModal} onOpenChange={setShowShiftModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">{editingShift ? 'Edit Shift' : 'Add Shift'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Employee</Label>
                <Select value={shiftForm.employee_email} onValueChange={(value) => {
                  const user = users.find(u => u.email === value);
                  setShiftForm({ ...shiftForm, employee_email: value, employee_name: user?.full_name || '' });
                }}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-700 border-slate-600 max-h-60">
                    {users.map(user => (
                      <SelectItem key={user.email} value={user.email} className="text-xs sm:text-sm">{user.full_name || user.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Shift Type</Label>
                <Select value={shiftForm.shift_type} onValueChange={(value) => setShiftForm({ ...shiftForm, shift_type: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="A" className="text-xs sm:text-sm">A-Shift</SelectItem>
                    <SelectItem value="B" className="text-xs sm:text-sm">B-Shift</SelectItem>
                    <SelectItem value="C" className="text-xs sm:text-sm">C-Shift</SelectItem>
                    <SelectItem value="Kelly Day" className="text-xs sm:text-sm">Kelly Day</SelectItem>
                    <SelectItem value="Training" className="text-xs sm:text-sm">Training</SelectItem>
                    <SelectItem value="Other" className="text-xs sm:text-sm">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Station</Label>
                <Select value={shiftForm.station} onValueChange={(value) => setShiftForm({ ...shiftForm, station: value })}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9">
                    <SelectValue placeholder="Select station" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-700 border-slate-600">
                    {stations.map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-xs sm:text-sm">
                        Station {station.number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Select value={shiftForm.role} onValueChange={(value) => setShiftForm({ ...shiftForm, role: value })}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-700 border-slate-600">
                    <SelectItem value="captain" className="text-xs sm:text-sm">Captain</SelectItem>
                    <SelectItem value="engineer" className="text-xs sm:text-sm">Engineer</SelectItem>
                    <SelectItem value="firefighter" className="text-xs sm:text-sm">Firefighter</SelectItem>
                    <SelectItem value="paramedic" className="text-xs sm:text-sm">Paramedic</SelectItem>
                    <SelectItem value="emt" className="text-xs sm:text-sm">EMT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Start Date</Label>
                <Input type="date" value={shiftForm.start_date} onChange={(e) => setShiftForm({ ...shiftForm, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date</Label>
                <Input type="date" value={shiftForm.end_date} onChange={(e) => setShiftForm({ ...shiftForm, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Start Time (24h)</Label>
                <Input type="time" step="3600" value={shiftForm.start_time} onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Time (24h)</Label>
                <Input type="time" step="3600" value={shiftForm.end_time} onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes (Optional)</Label>
              <Textarea value={shiftForm.notes} onChange={(e) => setShiftForm({ ...shiftForm, notes: e.target.value })} className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs sm:text-sm" />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSubmitShift} className="flex-1 bg-gradient-to-r from-indigo-500 to-purple-600 h-9 text-xs sm:text-sm">
                {editingShift ? 'Update' : 'Create'}
              </Button>
              {editingShift && (
                <Button variant="outline" size="sm" className="border-red-500/50 text-red-400 px-3" onClick={() => {
                  deleteShiftMutation.mutate(editingShift.id);
                  setShowShiftModal(false);
                  resetShiftForm();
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
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Request Time Off</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Leave Type</Label>
              <Select value={timeOffForm.leave_type} onValueChange={(value) => setTimeOffForm({ ...timeOffForm, leave_type: value })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-700 border-slate-600">
                  <SelectItem value="vacation" className="text-xs sm:text-sm">Vacation</SelectItem>
                  <SelectItem value="sick" className="text-xs sm:text-sm">Sick</SelectItem>
                  <SelectItem value="personal" className="text-xs sm:text-sm">Personal</SelectItem>
                  <SelectItem value="fmla" className="text-xs sm:text-sm">FMLA</SelectItem>
                  <SelectItem value="training" className="text-xs sm:text-sm">Training</SelectItem>
                  <SelectItem value="other" className="text-xs sm:text-sm">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Start Date</Label>
                <Input type="date" value={timeOffForm.start_date} onChange={(e) => setTimeOffForm({ ...timeOffForm, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date</Label>
                <Input type="date" value={timeOffForm.end_date} onChange={(e) => setTimeOffForm({ ...timeOffForm, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Hours Requested</Label>
              <Input type="number" value={timeOffForm.hours_requested} onChange={(e) => setTimeOffForm({ ...timeOffForm, hours_requested: parseFloat(e.target.value) })} className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Reason</Label>
              <Textarea value={timeOffForm.reason} onChange={(e) => setTimeOffForm({ ...timeOffForm, reason: e.target.value })} placeholder="Provide reason for time off..." className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs sm:text-sm" />
            </div>
            <Button onClick={() => createTimeOffMutation.mutate(timeOffForm)} disabled={!timeOffForm.start_date || !timeOffForm.end_date || !timeOffForm.reason} className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 h-9 text-xs sm:text-sm">
              Submit Request
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Daily Staffing Modal */}
      <DailyStaffingModal 
        isOpen={showStaffingModal}
        onClose={() => setShowStaffingModal(false)}
        date={selectedDate}
        stations={stations}
        shifts={shifts}
        users={users}
      />

      {/* Shift Swap Modal */}
      <Dialog open={showSwapModal} onOpenChange={setShowSwapModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Request Shift Swap</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Your Shift Date (giving away)</Label>
              <Input 
                type="date" 
                value={swapForm.my_shift_date} 
                onChange={(e) => setSwapForm({ ...swapForm, my_shift_date: e.target.value })} 
                className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9" 
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Swap With Employee</Label>
              <Select value={swapForm.target_employee_email} onValueChange={(value) => {
                const user = users.find(u => u.email === value);
                setSwapForm({ ...swapForm, target_employee_email: value, target_employee_name: user?.full_name || '' });
              }}>
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent className="bg-slate-700 border-slate-600 max-h-60">
                  {users.filter(u => u.email !== currentUser.email).map(user => (
                    <SelectItem key={user.email} value={user.email} className="text-xs sm:text-sm text-white">{user.full_name || user.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Their Shift Date (working for them)</Label>
              <Input 
                type="date" 
                value={swapForm.their_shift_date} 
                onChange={(e) => setSwapForm({ ...swapForm, their_shift_date: e.target.value })} 
                className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9" 
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Start Time (24h)</Label>
                <Input 
                  type="time" 
                  step="3600"
                  value={swapForm.start_time || '07:00'} 
                  onChange={(e) => setSwapForm({ ...swapForm, start_time: e.target.value })} 
                  className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9" 
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Time (24h)</Label>
                <Input 
                  type="time" 
                  step="3600"
                  value={swapForm.end_time || '07:00'} 
                  onChange={(e) => setSwapForm({ ...swapForm, end_time: e.target.value })} 
                  className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9" 
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Reason</Label>
              <Textarea value={swapForm.reason} onChange={(e) => setSwapForm({ ...swapForm, reason: e.target.value })} placeholder="Why do you need this swap?" className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs sm:text-sm" />
            </div>
            <Button onClick={() => createSwapMutation.mutate(swapForm)} disabled={!swapForm.my_shift_date || !swapForm.their_shift_date || !swapForm.target_employee_email || !swapForm.reason} className="w-full bg-gradient-to-r from-purple-500 to-pink-600 h-9 text-xs sm:text-sm">
              Send Swap Request
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}