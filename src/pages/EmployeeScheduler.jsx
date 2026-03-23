import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Plus, Check, X, Trash2, ChevronLeft, ChevronRight, ArrowRightLeft, Users, TrendingUp, BarChart3, FileText, Menu, AlertTriangle, Clock, Plane } from 'lucide-react';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWithinInterval, parseISO } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { getUserDisplayName } from '../components/utils/userUtils';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import SwipeableDrawer from '../components/layout/SwipeableDrawer';
import GlassCard from '../components/ui/GlassCard';
import CoverageAlertButton from '../components/scheduler/CoverageAlertButton';
import CallbackListModal from '../components/scheduler/CallbackListModal';
import ShiftCalendarPicker from '../components/scheduler/ShiftCalendarPicker';


import ShiftSwapCard from '../components/scheduler/ShiftSwapCard';
import LeaveBalanceCard from '../components/scheduler/LeaveBalanceCard';
import StaffingMatrix from '../components/scheduler/StaffingMatrix';
import CallbackManager from '../components/scheduler/CallbackManager';
import ShiftBiddingSystem from '../components/scheduler/ShiftBiddingSystem';
import DailyStaffingModal from '../components/scheduler/DailyStaffingModal';
import UserSearchSelect from '../components/ui/UserSearchSelect';
import PayrollExport from '../components/scheduler/PayrollExport';
import QuickOTWidget from '../components/scheduler/widgets/QuickOTWidget';

function EmployeeSchedulerContent() {
  const [currentUser, setCurrentUser] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const onPop = () => forceUpdate(n => n + 1);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const urlParams = new URLSearchParams(window.location.search);
  const activeSection = urlParams.get('tab') || 'dashboard';
  const setActiveSection = (tab) => {
    const next = new URL(window.location.href);
    next.searchParams.set('tab', tab);
    window.history.pushState({}, '', next.toString());
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showTimeOffModal, setShowTimeOffModal] = useState(false);
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [swapView, setSwapView] = useState('mine');
  const [showStaffingModal, setShowStaffingModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showCallbackList, setShowCallbackList] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);
  const navigate = useNavigate();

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
    start_time: '07:00',
    end_date: '',
    end_time: '07:00',
    hours_requested: 0,
    reason: ''
  });

  const [swapForm, setSwapForm] = useState({
    my_shift_start_date: '',
    my_shift_end_date: '',
    my_shift_start_time: '07:00',
    my_shift_end_time: '07:00',
    their_shift_start_date: '',
    their_shift_end_date: '',
    their_shift_start_time: '07:00',
    their_shift_end_time: '07:00',
    hours_requested: 0,
    reason: '',
    target_employee_emails: [],
    role_filters: []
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
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false
  });

  const { data: users = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: isAdmin,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false
  });

  // Get shifts and auto-generate for users with assigned shifts
  const { data: manualShifts = [], isLoading: isLoadingShifts } = useQuery({
    queryKey: ['employee-shifts'],
    queryFn: () => base44.entities.EmployeeShift.list('-start_date', 500),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000
  });

  // Generate automatic shifts based on 48/96 rotation
  // ANCHOR: Dec 10, 2025 = C shift day 0 — Pattern repeats CCAABB (each pair = one 48h shift)
  // To verify: count days from Dec 10 to any date. daysDiff % 6:
  //   0,1 = C | 2,3 = A | 4,5 = B
  // If the calendar shows a wrong shift on a known date, the BASE_DATE needs updating.
  const getShiftForDate = (date) => {
    const baseDate = new Date(2025, 11, 10); // Dec 10, 2025 local midnight (month is 0-indexed)
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    const daysDiff = Math.round((checkDate - baseDate) / (1000 * 60 * 60 * 24));
    const cycleDay = ((daysDiff % 6) + 6) % 6;

    if (cycleDay === 0 || cycleDay === 1) return 'C';
    if (cycleDay === 2 || cycleDay === 3) return 'A';
    return 'B';
  };

  const generateAutoShifts = React.useCallback(() => {
    if (!users.length) return [];

    const autoShifts = [];
    const startDate = new Date(currentMonth);
    startDate.setDate(1);
    const endDate = new Date(currentMonth);
    endDate.setMonth(endDate.getMonth() + 1); // Reduced from +2 to +1 month

    const activeUsers = users.filter((u) => {
      const fullName = getUserDisplayName(u);
      return u.assigned_shift && 
        u.assigned_station && 
        u.assigned_role && 
        u.is_active !== false &&
        !u.email?.toLowerCase().includes('test') &&
        !fullName?.toLowerCase().includes('test');
    });

    // Create a map of manual shifts by employee+date for quick lookup
    const manualShiftMap = new Map();
    manualShifts.forEach((shift) => {
      const key = `${shift.employee_email}-${shift.start_date}`;
      manualShiftMap.set(key, shift);
    });

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const shiftType = getShiftForDate(d);
      const dateStr = format(d, 'yyyy-MM-dd');

      activeUsers.forEach((user) => {
        if (user.assigned_shift === shiftType) {
          const key = `${user.email}-${dateStr}`;
          // Only generate auto shift if there's no manual override
          if (!manualShiftMap.has(key)) {
            const fullName = getUserDisplayName(user);
            autoShifts.push({
              id: `auto-${user.email}-${dateStr}`,
              employee_email: user.email,
              employee_name: fullName,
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
        }
      });
    }

    return autoShifts;
  }, [users, manualShifts, currentMonth]);

  const autoShifts = React.useMemo(() => generateAutoShifts(), [generateAutoShifts]);
  const shifts = React.useMemo(() => [...manualShifts, ...autoShifts], [manualShifts, autoShifts]);

  const { data: timeOffRequests = [], isLoading: isLoadingTimeOff } = useQuery({
    queryKey: ['time-off-requests'],
    queryFn: () => base44.entities.TimeOffRequest.list('-created_date', 200),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000
  });

  const { data: shiftSwaps = [], isLoading: isLoadingSwaps } = useQuery({
    queryKey: ['shift-swaps'],
    queryFn: () => base44.entities.ShiftSwap.list('-created_date', 100),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000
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
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false
  });

  const createShiftMutation = useMutation({
    mutationFn: async ({ affectedUser, ...shiftData }) => {
      const shift = await base44.entities.EmployeeShift.create(shiftData);
      // Send notifications
      await base44.functions.invoke('scheduleNotifications', {
        action: 'create',
        shift,
        affectedEmployee: affectedUser
      });
      return shift;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift created');
      setShowShiftModal(false);
      resetShiftForm();
    }
  });

  const updateShiftMutation = useMutation({
    mutationFn: async ({ id, data, affectedUser }) => {
      const oldShift = shifts.find(s => s.id === id);
      const updatedShift = await base44.entities.EmployeeShift.update(id, data);
      // Send notifications
      if (affectedUser) {
        await base44.functions.invoke('scheduleNotifications', {
          action: 'update',
          shift: updatedShift,
          oldShift,
          affectedEmployee: affectedUser
        });
      }
      return updatedShift;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift updated');
      setShowShiftModal(false);
      resetShiftForm();
    }
  });

  const deleteShiftMutation = useMutation({
    mutationFn: async (id) => {
      const shift = shifts.find(s => s.id === id);
      await base44.entities.EmployeeShift.delete(id);
      // Send notifications
      if (shift) {
        const affectedUser = users.find(u => u.email === shift.employee_email);
        await base44.functions.invoke('scheduleNotifications', {
          action: 'delete',
          oldShift: shift,
          affectedEmployee: affectedUser || { email: shift.employee_email, full_name: shift.employee_name }
        });
      }
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Shift deleted');
    }
  });

  const createTimeOffMutation = useMutation({
    mutationFn: (data) => {
      const fullName = getUserDisplayName(currentUser);
      // Ensure dates are stored as-is without timezone conversion
      const requestData = {
        ...data,
        employee_email: currentUser.email,
        employee_name: fullName,
        status: 'pending'
      };
      return base44.entities.TimeOffRequest.create(requestData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['time-off-requests']);
      toast.success('Time off request submitted');
      setShowTimeOffModal(false);
      setTimeOffForm({ leave_type: 'vacation', start_date: '', start_time: '07:00', end_date: '', end_time: '07:00', hours_requested: 0, reason: '' });
    }
  });

  const approveTimeOffMutation = useMutation({
    mutationFn: (request) => {
      const fullName = getUserDisplayName(currentUser);
      return base44.entities.TimeOffRequest.update(request.id, {
        status: 'approved',
        reviewed_by: fullName,
        reviewed_date: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['time-off-requests']);
      toast.success('Request approved');
    }
  });

  const denyTimeOffMutation = useMutation({
    mutationFn: (request) => {
      const fullName = getUserDisplayName(currentUser);
      return base44.entities.TimeOffRequest.update(request.id, {
        status: 'denied',
        reviewed_by: fullName,
        reviewed_date: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['time-off-requests']);
      toast.success('Request denied');
    }
  });

  const createSwapMutation = useMutation({
    mutationFn: async (data) => {
      const fullName = getUserDisplayName(currentUser);
      const swapRequests = [];
      
      for (const targetEmail of data.target_employee_emails) {
        const targetUser = users.find(u => u.email === targetEmail);
        const swapData = {
          requesting_employee_email: currentUser.email,
          requesting_employee_name: fullName,
          target_employee_email: targetEmail,
          target_employee_name: getUserDisplayName(targetUser),
          my_shift_start_date: data.my_shift_start_date,
          my_shift_end_date: data.my_shift_end_date || data.my_shift_start_date,
          my_shift_start_time: data.my_shift_start_time,
          my_shift_end_time: data.my_shift_end_time,
          their_shift_start_date: data.their_shift_start_date,
          their_shift_end_date: data.their_shift_end_date || data.their_shift_start_date,
          their_shift_start_time: data.their_shift_start_time,
          their_shift_end_time: data.their_shift_end_time,
          hours_requested: data.hours_requested,
          reason: data.reason,
          status: 'pending_employee',
          employee_approved: false,
          admin_approved: false
        };
        swapRequests.push(base44.entities.ShiftSwap.create(swapData));
      }
      
      return Promise.all(swapRequests);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries(['shift-swaps']);
      toast.success(`Swap request sent to ${variables.target_employee_emails.length} employee(s)`);
      setShowSwapModal(false);
      setSwapForm({ 
        my_shift_start_date: '', 
        my_shift_end_date: '', 
        my_shift_start_time: '07:00', 
        my_shift_end_time: '07:00', 
        their_shift_start_date: '', 
        their_shift_end_date: '', 
        their_shift_start_time: '07:00', 
        their_shift_end_time: '07:00', 
        hours_requested: 0, 
        reason: '', 
        target_employee_emails: [], 
        role_filters: [] 
      });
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

  const myShifts = React.useMemo(() => 
    shifts.filter((s) =>
      s.employee_email === currentUser?.email &&
      new Date(s.end_date) >= new Date()
    ).sort((a, b) => new Date(a.start_date) - new Date(b.start_date))
  , [shifts, currentUser?.email]);

  const myTimeOffRequests = React.useMemo(() =>
    timeOffRequests.filter((r) =>
      r.employee_email === currentUser?.email
    ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
  , [timeOffRequests, currentUser?.email]);

  const pendingRequests = React.useMemo(() =>
    timeOffRequests.filter((r) =>
      r.status === 'pending'
    ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
  , [timeOffRequests]);

  const mySwaps = React.useMemo(() =>
    shiftSwaps.filter((s) =>
      s.requesting_employee_email === currentUser?.email ||
      s.target_employee_email === currentUser?.email
    )
  , [shiftSwaps, currentUser?.email]);

  const pendingSwaps = React.useMemo(() =>
    shiftSwaps.filter((s) => s.status === 'pending_employee' || s.status === 'pending_admin')
  , [shiftSwaps]);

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

  const handleSubmitShift = async () => {
    // Check for scheduling conflicts (double booking)
    if (shiftForm.employee_email) {
      const conflictingShifts = shifts.filter(s =>
        s.employee_email === shiftForm.employee_email &&
        s.id !== editingShift?.id &&
        !s.id?.toString().startsWith('auto-') &&
        s.start_date <= shiftForm.end_date &&
        s.end_date >= shiftForm.start_date
      );
      if (conflictingShifts.length > 0) {
        // Log to ScheduleConflict entity
        base44.entities.ScheduleConflict.create({
          employee_email: shiftForm.employee_email,
          employee_name: shiftForm.employee_name,
          conflict_type: 'double_booking',
          shift_date: shiftForm.start_date,
          description: `Double booking: already has ${conflictingShifts.length} shift(s) on ${shiftForm.start_date}`,
          severity: 'warning',
          status: 'active'
        }).catch(() => {});
        toast.warning(`⚠️ ${shiftForm.employee_name} already has a shift on this date. Proceeding anyway.`);
      }
    }

    // Check fatigue limits
    const fatigueCheck = await base44.functions.invoke('checkFatigueLimits', {
      employeeEmail: shiftForm.employee_email,
      proposedStartDate: shiftForm.start_date,
      proposedEndDate: shiftForm.end_date,
      proposedStartTime: shiftForm.start_time,
      proposedEndTime: shiftForm.end_time
    });

    if (fatigueCheck.data.hasFatigueViolations) {
      const violations = fatigueCheck.data.violations
        .map(v => v.message)
        .join(', ');
      toast.error(`Fatigue violation: ${violations}`);
      return;
    }

    const affectedUser = users.find(u => u.email === shiftForm.employee_email);
    
    if (editingShift) {
      updateShiftMutation.mutate({ id: editingShift.id, data: shiftForm, affectedUser });
    } else {
      createShiftMutation.mutate({ ...shiftForm, affectedUser });
    }
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = new Date(monthStart);
  calendarStart.setDate(calendarStart.getDate() - monthStart.getDay());
  const calendarEnd = new Date(monthEnd);
  calendarEnd.setDate(calendarEnd.getDate() + (6 - monthEnd.getDay()));
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getShiftsForDay = React.useCallback((day) => {
    return shifts.filter((shift) => {
      const shiftStart = parseISO(shift.start_date);
      const shiftEnd = parseISO(shift.end_date);
      return isWithinInterval(day, { start: shiftStart, end: shiftEnd });
    });
  }, [shifts]);

  const shiftColors = {
    'A': 'bg-blue-500/20 border-blue-500/40 text-blue-300',
    'B': 'bg-red-500/20 border-red-500/40 text-red-300',
    'C': 'bg-green-500/20 border-green-500/40 text-green-300',
    'Kelly Day': 'bg-purple-500/20 border-purple-500/40 text-purple-300',
    'Training': 'bg-amber-500/20 border-amber-500/40 text-amber-300',
    'Other': 'bg-slate-500/20 border-slate-500/40 text-slate-300'
  };

  const isLoading = isLoadingShifts || isLoadingTimeOff || isLoadingSwaps || (isAdmin && isLoadingUsers);

  if (!currentUser) return null;

  if (isLoading) {
    return (
      <PageContainer>
        <PageHeader
          title="Staff Scheduler"
          subtitle="Shift management"
          icon={Calendar}
          iconColor="bg-gradient-to-br from-indigo-500 to-purple-600"
          iconGlow="bg-indigo-500/40"
          headerBg="linear-gradient(135deg, rgba(10,5,55,0.97) 0%, rgba(20,10,70,0.93) 40%, rgba(15,23,42,0.95) 100%)"
          accentColor="#6366f1"
        />
        <ContentContainer maxWidth="7xl">
          <div className="flex items-center justify-center min-h-[60vh]">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-slate-400">Loading schedule...</p>
            </div>
          </div>
        </ContentContainer>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Staff Scheduler"
        subtitle="Shift management"
        icon={Calendar}
        iconColor="bg-gradient-to-br from-indigo-500 to-purple-600"
        iconGlow="bg-indigo-500/40"
        headerBg="linear-gradient(135deg, rgba(10,5,55,0.97) 0%, rgba(20,10,70,0.93) 40%, rgba(15,23,42,0.95) 100%)"
        accentColor="#6366f1"
        leftContent={
          <button
            onClick={() => setShowNavDrawer(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all backdrop-blur-sm relative z-50"
          >
            <Menu className="w-4 h-4" />
            <span className="text-sm font-medium hidden sm:inline">
              {['dashboard','calendar','requests','staffing','payroll'].includes(activeSection)
                ? { dashboard: 'My Dashboard', calendar: 'Calendar', requests: 'Requests', staffing: 'Staffing Matrix', payroll: 'Payroll Export' }[activeSection]
                : 'Menu'}
            </span>
          </button>
        }
        rightContent={isAdmin &&
          <div className="flex items-center gap-1 sm:gap-2">
            <CoverageAlertButton />
          </div>
        } />


      <ContentContainer maxWidth="7xl">
        <div className="space-y-4">

          {/* Quick Stats Bar */}
          {isAdmin && (() => {
            const today = format(new Date(), 'yyyy-MM-dd');
            const todayShift = getShiftForDate(new Date());
            const todayShifts = shifts.filter(s => s.start_date <= today && s.end_date >= today && s.shift_type === todayShift);
            return (
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border bg-blue-500/15 border-blue-500/30 text-blue-300">
                  <Users className="w-3.5 h-3.5" />
                  <span>{todayShifts.length} on shift today ({todayShift})</span>
                </div>
              </div>
            );
          })()}

          {/* Slide-out Drawer — rendered via portal to escape overflow/stacking context */}
          {showNavDrawer && createPortal(
            <SwipeableDrawer onClose={() => setShowNavDrawer(false)}>
              {/* Drawer */}
              <div className="fixed top-0 left-0 h-full w-52 z-[9999] bg-slate-900 border-r border-slate-700/50 shadow-2xl flex flex-col translate-x-0">
                <div className="p-4 border-b border-slate-700/50">
                  <div className="flex items-center justify-between">
                    <h2 className="text-white font-bold text-sm">Staff Scheduler</h2>
                    <button onClick={() => setShowNavDrawer(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
                  {[
                    { id: 'dashboard', label: 'My Dashboard', icon: Users, color: 'bg-blue-500/15 text-blue-400', activeColor: 'bg-blue-500/25 text-blue-300 border-l-2 border-blue-500' },
                    { id: 'calendar', label: 'Calendar', icon: Calendar, color: 'bg-indigo-500/15 text-indigo-400', activeColor: 'bg-indigo-500/25 text-indigo-300 border-l-2 border-indigo-500' },
                    ...(isAdmin ? [
                      { id: 'requests', label: 'Requests', icon: TrendingUp, color: 'bg-amber-500/15 text-amber-400', activeColor: 'bg-amber-500/25 text-amber-300 border-l-2 border-amber-500', badge: pendingRequests.length > 0 ? pendingRequests.length : null },
                      { id: 'staffing', label: 'Staffing Matrix', icon: BarChart3, color: 'bg-red-500/15 text-red-400', activeColor: 'bg-red-500/25 text-red-300 border-l-2 border-red-500', divider: true },
                      { id: 'payroll', label: 'Payroll Export', icon: FileText, color: 'bg-emerald-500/15 text-emerald-400', activeColor: 'bg-emerald-500/25 text-emerald-300 border-l-2 border-emerald-500' },
                    ] : [])
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeSection === tab.id;
                    return (
                      <React.Fragment key={tab.id}>
                        {tab.divider && <div className="my-2 border-t border-slate-700/50" />}
                        <button
                          onClick={() => { setActiveSection(tab.id); setShowNavDrawer(false); }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? tab.activeColor : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'}`}
                        >
                          <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${isActive ? '' : tab.color}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <span className="flex-1 text-left text-xs">{tab.label}</span>
                          {tab.badge && (
                            <span className="min-w-[18px] h-4 px-1 rounded-full text-[10px] flex items-center justify-center font-bold bg-red-500 text-white">
                              {tab.badge}
                            </span>
                          )}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </nav>

                {isAdmin && (
                  <div className="p-3 border-t border-slate-700/50">
                    <button onClick={() => { setShowCallbackList(true); setShowNavDrawer(false); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-all">
                      <Users className="w-3.5 h-3.5" />
                      Call Back List
                    </button>
                  </div>
                )}
              </div>
            </SwipeableDrawer>,
            document.body
          )}



          {activeSection === 'dashboard' && (
            <div className="space-y-4">
              {/* Next Shift Card */}
              <GlassCard className="p-4">
                <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-blue-400" />
                  Next Shift
                </h3>
                {myShifts.length === 0 ? (
                  <p className="text-slate-400 text-center py-8 text-sm">No upcoming shifts scheduled</p>
                ) : (
                  <div className={`p-4 border rounded-lg ${shiftColors[myShifts[0].shift_type]}`}>
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-xl font-bold">{myShifts[0].shift_type}</span>
                        {myShifts[0].station && (
                          <span className="text-sm opacity-90">
                            {stations.find(s => s.id === myShifts[0].station)?.name || myShifts[0].station}
                          </span>
                        )}
                        {myShifts[0].role && (
                          <span className="text-xs px-2 py-1 bg-white/10 rounded capitalize">
                            {myShifts[0].role}
                          </span>
                        )}
                      </div>
                      <div className="text-sm">
                        📅 {format(new Date(myShifts[0].start_date), 'EEEE, MMM d, yyyy')}
                        {myShifts[0].start_time && myShifts[0].end_time && (
                          <span className="ml-2">🕐 {myShifts[0].start_time} - {myShifts[0].end_time}</span>
                        )}
                      </div>
                      {myShifts[0].notes && (
                        <p className="text-xs mt-1 opacity-80 italic">{myShifts[0].notes}</p>
                      )}
                    </div>
                  </div>
                )}
              </GlassCard>

              {/* Time Off and Shift Trades - Side by Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Time Off Widget */}
                <GlassCard className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                      <FileText className="w-5 h-5 text-green-400" />
                      Time Off
                    </h3>
                    <Button 
                      size="sm"
                      onClick={() => setShowTimeOffModal(true)} 
                      className="bg-gradient-to-r from-green-500 to-emerald-600 h-8"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Request
                    </Button>
                  </div>
                  {(() => {
                    const twelveMonthsAgo = new Date();
                    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
                    const recentRequests = myTimeOffRequests.filter(r => 
                      new Date(r.created_date) >= twelveMonthsAgo
                    ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
                    
                    const nextApproved = recentRequests.find(r => 
                      r.status === 'approved' && new Date(r.end_date) >= new Date()
                    );
                    
                    return (
                      <>
                        {nextApproved ? (
                          <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-3">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-semibold capitalize text-sm text-white">{nextApproved.leave_type}</span>
                              <span className="text-xs px-2 py-1 bg-green-500/20 rounded text-green-300">Approved</span>
                            </div>
                            <p className="text-sm text-white">
                              {format(new Date(nextApproved.start_date + 'T12:00:00'), 'MMM d, yyyy')} - {format(new Date(nextApproved.end_date + 'T12:00:00'), 'MMM d, yyyy')}
                              {nextApproved.hours_requested && <span className="ml-2 font-semibold">({nextApproved.hours_requested} hrs)</span>}
                            </p>
                            {nextApproved.reason && <p className="text-xs mt-1 text-slate-200">{nextApproved.reason}</p>}
                          </div>
                        ) : (
                          <p className="text-slate-400 text-center py-4 text-sm mb-3">No upcoming time off</p>
                        )}
                        
                        {recentRequests.length > 0 && (
                          <Select onValueChange={(id) => {
                            const req = recentRequests.find(r => r.id === id);
                            if (req) {
                              alert(`${req.leave_type} - ${req.status}\n${format(new Date(req.start_date + 'T12:00:00'), 'MMM d, yyyy')} - ${format(new Date(req.end_date + 'T12:00:00'), 'MMM d, yyyy')} (${req.hours_requested || 0} hrs)\n\nSubmitted: ${format(new Date(req.created_date), 'MMM d, yyyy h:mm a')}\n\n${req.reason || ''}\n${req.admin_notes ? '\nAdmin: ' + req.admin_notes : ''}`);
                            }
                          }}>
                            <SelectTrigger className="w-full bg-slate-800/50 border-slate-600/50 text-sm h-9">
                              <SelectValue placeholder="View all requests (12 months)" />
                            </SelectTrigger>
                            <SelectContent className="bg-slate-900 border-slate-700 max-h-64">
                              {recentRequests.map(req => (
                                <SelectItem key={req.id} value={req.id} className="text-white">
                                  <div className="flex items-center gap-2">
                                    <span className={`w-2 h-2 rounded-full ${req.status === 'approved' ? 'bg-green-400' : req.status === 'denied' ? 'bg-red-400' : 'bg-amber-400'}`} />
                                    <span className="text-xs text-white">{format(new Date(req.start_date + 'T12:00:00'), 'MMM d')} - {format(new Date(req.end_date + 'T12:00:00'), 'MMM d')} ({req.hours_requested || 0}h)</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </>
                    );
                  })()}
                </GlassCard>

                {/* Shift Trades Widget */}
                <GlassCard className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                      <ArrowRightLeft className="w-5 h-5 text-purple-400" />
                      Shift Trades
                    </h3>
                    <Button 
                      size="sm"
                      onClick={() => setShowSwapModal(true)} 
                      className="bg-gradient-to-r from-purple-500 to-pink-600 h-8"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Request
                    </Button>
                  </div>
                  {(() => {
                    const twelveMonthsAgo = new Date();
                    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
                    const recentSwaps = mySwaps.filter(s => 
                      new Date(s.created_date) >= twelveMonthsAgo
                    ).sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
                    
                    const activeSwap = recentSwaps.find(s => s.status === 'pending_employee' || s.status === 'pending_admin');
                    
                    return (
                      <>
                        {activeSwap ? (
                          <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-3 mb-3">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs px-2 py-1 bg-purple-500/20 rounded text-purple-300 capitalize">{activeSwap.status.replace('_', ' ')}</span>
                            </div>
                            <p className="text-sm text-white">
                              Giving: {format(new Date(activeSwap.my_shift_start_date + 'T12:00:00'), 'MMM d')} - {format(new Date(activeSwap.my_shift_end_date + 'T12:00:00'), 'MMM d')}
                              <br />
                              Working: {format(new Date(activeSwap.their_shift_start_date + 'T12:00:00'), 'MMM d')} - {format(new Date(activeSwap.their_shift_end_date + 'T12:00:00'), 'MMM d')}
                            </p>
                          </div>
                        ) : (
                          <p className="text-slate-400 text-center py-4 text-sm mb-3">No active trades</p>
                        )}
                        
                        {recentSwaps.length > 0 && (
                          <Select onValueChange={(id) => {
                            const swap = recentSwaps.find(s => s.id === id);
                            if (swap) {
                              alert(`Status: ${swap.status.replace('_', ' ')}\n\nGiving away: ${format(new Date(swap.my_shift_start_date + 'T12:00:00'), 'MMM d, yyyy')} - ${format(new Date(swap.my_shift_end_date + 'T12:00:00'), 'MMM d, yyyy')}\nWorking for them: ${format(new Date(swap.their_shift_start_date + 'T12:00:00'), 'MMM d, yyyy')} - ${format(new Date(swap.their_shift_end_date + 'T12:00:00'), 'MMM d, yyyy')}\n\nSubmitted: ${format(new Date(swap.created_date), 'MMM d, yyyy h:mm a')}\n\n${swap.reason || ''}\n${swap.admin_notes ? '\nAdmin: ' + swap.admin_notes : ''}`);
                            }
                          }}>
                            <SelectTrigger className="w-full bg-slate-800/50 border-slate-600/50 text-sm h-9">
                              <SelectValue placeholder="View all trades (12 months)" />
                            </SelectTrigger>
                            <SelectContent className="bg-slate-900 border-slate-700 max-h-64">
                              {recentSwaps.map(swap => (
                                <SelectItem key={swap.id} value={swap.id} className="text-white">
                                  <div className="flex items-center gap-2">
                                    <span className={`w-2 h-2 rounded-full ${swap.status === 'approved' ? 'bg-green-400' : swap.status.includes('denied') ? 'bg-red-400' : 'bg-purple-400'}`} />
                                    <span className="text-xs text-white">{format(new Date(swap.my_shift_start_date + 'T12:00:00'), 'MMM d')} ↔ {format(new Date(swap.their_shift_start_date + 'T12:00:00'), 'MMM d')}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </>
                    );
                  })()}
                </GlassCard>
              </div>

              {/* My Pending Requests */}
              {myTimeOffRequests.filter(r => r.status === 'pending').length > 0 && (
                <GlassCard className="p-4">
                  <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" />
                    Pending Requests
                  </h3>
                  <div className="space-y-2">
                    {myTimeOffRequests.filter(r => r.status === 'pending').map(request => (
                      <div key={request.id} className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-white capitalize">{request.leave_type}</span>
                          <span className="text-xs px-2 py-1 bg-amber-500/20 rounded text-amber-300">Pending</span>
                        </div>
                        <p className="text-sm text-white">
                          {format(new Date(request.start_date + 'T12:00:00'), 'MMM d')} - {format(new Date(request.end_date + 'T12:00:00'), 'MMM d')}
                          {request.hours_requested && <span className="ml-2">({request.hours_requested}h)</span>}
                        </p>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              )}



              {/* Leave Balance */}
              <LeaveBalanceCard balance={leaveBalance} />

              {/* Quick OT Board */}
              <QuickOTWidget 
                isAdmin={isAdmin}
                currentUser={currentUser}
              />
            </div>
          )}

          {activeSection === 'calendar' && (
            <div className="space-y-4">
              <div className="flex justify-center">
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <div className="text-center px-4">
                    <span className="text-sm sm:text-base font-bold text-white">{format(currentMonth, 'MMMM yyyy')}</span>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <GlassCard className="p-2 sm:p-4">
                <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) =>
                <div key={idx} className="text-center text-slate-400 text-[10px] sm:text-sm font-medium p-1">
                      <span className="hidden sm:inline">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][idx]}</span>
                      <span className="sm:hidden">{day}</span>
                    </div>
                )}
                  {calendarDays.map((day, idx) => {
                  const dayShifts = getShiftsForDay(day);
                  const isCurrentMonth = day.getMonth() === currentMonth.getMonth();
                  const expectedShift = getShiftForDate(day);
                  const dayStr = format(day, 'yyyy-MM-dd');

                  // Calculate total minimum staffing needed
                  const totalMinStaffing = stations.reduce((sum, station) => {
                    return sum + (station.min_staffing ?
                    Object.values(station.min_staffing).reduce((s, v) => s + (v || 0), 0) :
                    0);
                  }, 0);

                  const totalStaffed = dayShifts.length;
                  const meetsRequirements = totalStaffed >= totalMinStaffing;
                  const hasOpenShift = !meetsRequirements && isCurrentMonth;

                  return (
                    <div
                      key={idx}
                      className={`relative min-h-16 sm:min-h-20 p-1 sm:p-2 border border-slate-700/50 rounded cursor-pointer hover:bg-slate-700/30 transition-colors ${
                      isCurrentMonth ? 'bg-slate-800/30' : 'bg-slate-900/20'} ${
                      isSameDay(day, new Date()) ? 'ring-2 ring-blue-500/50' : ''}`}
                      onClick={() => {
                        setSelectedDate(day);
                        setShowStaffingModal(true);
                      }}>

                        <div className="flex items-center justify-between mb-1">
                          <div className={`text-xs sm:text-sm ${isCurrentMonth ? 'text-white' : 'text-slate-600'} font-medium`}>
                            {format(day, 'd')}
                          </div>
                          <div className={`text-[8px] sm:text-[10px] px-1.5 py-0.5 rounded ${shiftColors[expectedShift]}`}>
                            {expectedShift}
                          </div>
                        </div>
                        {hasOpenShift &&
                      <div className="absolute bottom-1 right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" title="Open Shift Available" />
                      }
                      </div>);

                })}
                  </div>
                </GlassCard>
            </div>
          )}

          {isAdmin && activeSection === 'requests' && (
            <div className="space-y-4">
              <GlassCard className="p-4">
                <h3 className="text-base sm:text-lg font-semibold text-white mb-3">Pending Time Off Requests</h3>
                {pendingRequests.length === 0 ?
              <p className="text-slate-400 text-center py-8 text-sm">No pending requests</p> :

              <div className="space-y-2">
                    {pendingRequests.map((request) =>
                <div key={request.id} className="p-3 bg-slate-700/30 border border-slate-600/50 rounded-lg">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                          <div>
                            <span className="font-semibold text-white text-sm">{request.employee_name}</span>
                            <span className="text-xs text-slate-400 ml-2">
                              {format(new Date(request.start_date + 'T12:00:00'), 'MMM d')} - {format(new Date(request.end_date + 'T12:00:00'), 'MMM d')}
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
                )}
                  </div>
              }
              </GlassCard>

              {pendingSwaps.length > 0 &&
            <GlassCard className="p-4">
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3">Pending Shift Swaps</h3>
                  <div className="space-y-3">
                    {pendingSwaps.map((swap) =>
                <ShiftSwapCard
                  key={swap.id}
                  swap={swap}
                  shifts={shifts}
                  isAdmin={isAdmin}
                  currentUser={currentUser} />

                )}
                  </div>
                </GlassCard>
            }

              {/* Shift Bidding System */}
              <GlassCard className="p-4">
                <ShiftBiddingSystem
                  openShifts={manualShifts
                    .filter(s => s.status === 'open' || !s.employee_email || s.employee_email === '')
                    .map(s => ({ ...s, date: s.start_date, type: s.shift_type, hours: 12 }))}
                  stations={stations}
                  currentUser={currentUser}
                />
              </GlassCard>
            </div>
          )}



          {isAdmin && activeSection === 'staffing' && (
            <div className="space-y-4">
              <StaffingMatrix
                date={new Date()}
                shifts={shifts}
                stations={stations}
                roles={employeeRoles}
              />
            </div>
          )}

          {isAdmin && activeSection === 'payroll' && (
            <PayrollExport
              users={users}
              stations={stations}
              manualShifts={manualShifts}
            />
          )}
        </div>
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
                <UserSearchSelect
                  users={users}
                  value={shiftForm.employee_email}
                  onValueChange={(value) => {
                    const user = users.find((u) => u.email === value);
                    const fullName = getUserDisplayName(user);
                    setShiftForm({ ...shiftForm, employee_email: value, employee_name: fullName });
                  }}
                  placeholder="Select employee"
                  className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9 w-full" />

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
                    {stations.map((station) =>
                    <SelectItem key={station.id} value={station.id} className="text-xs sm:text-sm">
                        Station {station.number}
                      </SelectItem>
                    )}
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
              {editingShift &&
              <Button variant="outline" size="sm" className="border-red-500/50 text-red-400 px-3" onClick={() => {
                deleteShiftMutation.mutate(editingShift.id);
                setShowShiftModal(false);
                resetShiftForm();
              }}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              }
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Time Off Request Modal */}
      <Dialog open={showTimeOffModal} onOpenChange={setShowTimeOffModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Request Time Off</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Leave Type</Label>
              <Select value={timeOffForm.leave_type} onValueChange={(value) => setTimeOffForm({ ...timeOffForm, leave_type: value })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-600">
                  <SelectItem value="vacation" className="text-xs sm:text-sm text-white">Vacation</SelectItem>
                  <SelectItem value="sick" className="text-xs sm:text-sm text-white">Sick</SelectItem>
                  <SelectItem value="personal" className="text-xs sm:text-sm text-white">Personal</SelectItem>
                  <SelectItem value="fmla" className="text-xs sm:text-sm text-white">FMLA</SelectItem>
                  <SelectItem value="training" className="text-xs sm:text-sm text-white">Training</SelectItem>
                  <SelectItem value="military" className="text-xs sm:text-sm text-white">Military</SelectItem>
                  <SelectItem value="other" className="text-xs sm:text-sm text-white">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">From (Start Date & Time)</Label>
              <ShiftCalendarPicker 
                value={timeOffForm.start_date}
                onChange={(date) => {
                  setTimeOffForm({ ...timeOffForm, start_date: date });
                  // Auto-calculate hours when both dates are set
                  if (timeOffForm.end_date) {
                    const start = new Date(`${date}T${timeOffForm.start_time}`);
                    const end = new Date(`${timeOffForm.end_date}T${timeOffForm.end_time}`);
                    const hours = Math.max(0, (end - start) / (1000 * 60 * 60));
                    setTimeOffForm(prev => ({ ...prev, hours_requested: hours }));
                  }
                }}
                userShift={currentUser?.assigned_shift}
              />
              <Input 
                type="time" 
                step="3600"
                value={timeOffForm.start_time}
                onChange={(e) => {
                  setTimeOffForm({ ...timeOffForm, start_time: e.target.value });
                  // Auto-calculate hours
                  if (timeOffForm.start_date && timeOffForm.end_date) {
                    const start = new Date(`${timeOffForm.start_date}T${e.target.value}`);
                    const end = new Date(`${timeOffForm.end_date}T${timeOffForm.end_time}`);
                    const hours = Math.max(0, (end - start) / (1000 * 60 * 60));
                    setTimeOffForm(prev => ({ ...prev, hours_requested: hours }));
                  }
                }}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">To (End Date & Time)</Label>
              <ShiftCalendarPicker 
                value={timeOffForm.end_date}
                onChange={(date) => {
                  setTimeOffForm({ ...timeOffForm, end_date: date });
                  // Auto-calculate hours when both dates are set
                  if (timeOffForm.start_date) {
                    const start = new Date(`${timeOffForm.start_date}T${timeOffForm.start_time}`);
                    const end = new Date(`${date}T${timeOffForm.end_time}`);
                    const hours = Math.max(0, (end - start) / (1000 * 60 * 60));
                    setTimeOffForm(prev => ({ ...prev, hours_requested: hours }));
                  }
                }}
                userShift={currentUser?.assigned_shift}
              />
              <Input 
                type="time" 
                step="3600"
                value={timeOffForm.end_time}
                onChange={(e) => {
                  setTimeOffForm({ ...timeOffForm, end_time: e.target.value });
                  // Auto-calculate hours
                  if (timeOffForm.start_date && timeOffForm.end_date) {
                    const start = new Date(`${timeOffForm.start_date}T${timeOffForm.start_time}`);
                    const end = new Date(`${timeOffForm.end_date}T${e.target.value}`);
                    const hours = Math.max(0, (end - start) / (1000 * 60 * 60));
                    setTimeOffForm(prev => ({ ...prev, hours_requested: hours }));
                  }
                }}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2"
              />
            </div>

            {timeOffForm.hours_requested > 0 && (
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                <p className="text-xs text-blue-300 font-semibold">
                  Total Hours: {timeOffForm.hours_requested.toFixed(1)}h
                </p>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Reason</Label>
              <Textarea 
                value={timeOffForm.reason} 
                onChange={(e) => setTimeOffForm({ ...timeOffForm, reason: e.target.value })} 
                placeholder="Provide reason for time off..." 
                className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs sm:text-sm" 
              />
            </div>

            <Button 
              onClick={() => createTimeOffMutation.mutate(timeOffForm)} 
              disabled={!timeOffForm.start_date || !timeOffForm.end_date || !timeOffForm.reason || timeOffForm.hours_requested <= 0} 
              className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 h-9 text-xs sm:text-sm"
            >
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
        users={users} />


      {/* Callback List Modal */}
      <CallbackListModal
        isOpen={showCallbackList}
        onClose={() => setShowCallbackList(false)}
        users={users} />






      {/* Shift Swap Modal */}
      <Dialog open={showSwapModal} onOpenChange={setShowSwapModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Request Shift Swap</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Your Shift Start (giving away)</Label>
              <ShiftCalendarPicker 
                value={swapForm.my_shift_start_date}
                onChange={(date) => setSwapForm({ ...swapForm, my_shift_start_date: date })}
                userShift={currentUser?.assigned_shift}
              />
              <Input 
                type="time" 
                step="3600"
                value={swapForm.my_shift_start_time}
                onChange={(e) => setSwapForm({ ...swapForm, my_shift_start_time: e.target.value })}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Your Shift End (giving away)</Label>
              <ShiftCalendarPicker 
                value={swapForm.my_shift_end_date}
                onChange={(date) => setSwapForm({ ...swapForm, my_shift_end_date: date })}
                userShift={currentUser?.assigned_shift}
              />
              <Input 
                type="time" 
                step="3600"
                value={swapForm.my_shift_end_time}
                onChange={(e) => setSwapForm({ ...swapForm, my_shift_end_time: e.target.value })}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Their Shift Start (working for them)</Label>
              <ShiftCalendarPicker 
                value={swapForm.their_shift_start_date}
                onChange={(date) => setSwapForm({ ...swapForm, their_shift_start_date: date })}
                userShift={currentUser?.assigned_shift}
              />
              <Input 
                type="time" 
                step="3600"
                value={swapForm.their_shift_start_time}
                onChange={(e) => setSwapForm({ ...swapForm, their_shift_start_time: e.target.value })}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Their Shift End (working for them)</Label>
              <ShiftCalendarPicker 
                value={swapForm.their_shift_end_date}
                onChange={(date) => setSwapForm({ ...swapForm, their_shift_end_date: date })}
                userShift={currentUser?.assigned_shift}
              />
              <Input 
                type="time" 
                step="3600"
                value={swapForm.their_shift_end_time}
                onChange={(e) => setSwapForm({ ...swapForm, their_shift_end_time: e.target.value })}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Filter by Role (optional)</Label>
              <Select 
                value={swapForm.role_filters.join(',')}
                onValueChange={(value) => {
                  const roles = value ? value.split(',') : [];
                  setSwapForm({ ...swapForm, role_filters: roles });
                }}
              >
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs h-9">
                  <SelectValue placeholder="All roles" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-600">
                  <SelectItem value={null} className="text-xs text-white">All roles</SelectItem>
                  <SelectItem value="captain" className="text-xs text-white">Captain</SelectItem>
                  <SelectItem value="engineer" className="text-xs text-white">Engineer</SelectItem>
                  <SelectItem value="firefighter" className="text-xs text-white">Firefighter</SelectItem>
                  <SelectItem value="paramedic" className="text-xs text-white">Paramedic</SelectItem>
                  <SelectItem value="emt" className="text-xs text-white">EMT</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Select Personnel ({swapForm.target_employee_emails.length} selected)</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const filtered = users.filter(u => 
                      u.email !== currentUser.email &&
                      (swapForm.role_filters.length === 0 || swapForm.role_filters.includes(u.assigned_role))
                    );
                    setSwapForm({ ...swapForm, target_employee_emails: filtered.map(u => u.email) });
                  }}
                  className="h-6 text-xs border-purple-500/50 text-purple-400"
                >
                  Add All Filtered
                </Button>
              </div>
              <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-2 max-h-48 overflow-y-auto space-y-1">
                {users
                  .filter(u => 
                    u.email !== currentUser.email &&
                    (swapForm.role_filters.length === 0 || swapForm.role_filters.includes(u.assigned_role))
                  )
                  .map(user => {
                    const isSelected = swapForm.target_employee_emails.includes(user.email);
                    return (
                      <button
                        key={user.email}
                        onClick={() => {
                          if (isSelected) {
                            setSwapForm({
                              ...swapForm,
                              target_employee_emails: swapForm.target_employee_emails.filter(e => e !== user.email)
                            });
                          } else {
                            setSwapForm({
                              ...swapForm,
                              target_employee_emails: [...swapForm.target_employee_emails, user.email]
                            });
                          }
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded text-xs transition-colors ${
                          isSelected 
                            ? 'bg-purple-500/20 border border-purple-500/40 text-white' 
                            : 'bg-slate-700/30 hover:bg-slate-700/50 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{getUserDisplayName(user)}</span>
                          {user.assigned_role && (
                            <span className="text-[10px] px-1.5 py-0.5 bg-slate-600/50 rounded capitalize">
                              {user.assigned_role}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Reason</Label>
              <Textarea 
                value={swapForm.reason} 
                onChange={(e) => setSwapForm({ ...swapForm, reason: e.target.value })} 
                placeholder="Why do you need this swap?" 
                className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs sm:text-sm" 
              />
            </div>

            <Button 
              onClick={() => {
                console.log('Swap form data:', swapForm);
                createSwapMutation.mutate(swapForm);
              }} 
              disabled={!swapForm.my_shift_start_date || !swapForm.my_shift_end_date || !swapForm.their_shift_start_date || !swapForm.their_shift_end_date || swapForm.target_employee_emails.length === 0 || !swapForm.reason} 
              className="w-full bg-gradient-to-r from-purple-500 to-pink-600 h-9 text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Send to {swapForm.target_employee_emails.length || 0} Employee{swapForm.target_employee_emails.length !== 1 ? 's' : ''}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      </PageContainer>);

      }

export default function EmployeeScheduler() {
  return (
    <React.Suspense fallback={
      <PageContainer>
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-slate-400">Loading...</p>
          </div>
        </div>
      </PageContainer>
    }>
      <EmployeeSchedulerContent />
    </React.Suspense>
  );
}