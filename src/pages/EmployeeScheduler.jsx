import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { base44 } from '@/api/base44Client';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, Users, TrendingUp, FileText, X, Phone, Shield } from 'lucide-react';
import { toast } from 'sonner';

import { INITIAL_SHIFT_FORM, INITIAL_TIME_OFF_FORM, INITIAL_SWAP_FORM, filterActiveShifts } from '../utils/shiftUtils';
import { todayStr } from '../utils/dateUtils';
import { isSwapPending } from '../utils/swapUtils';
import { doesLeaveImpactStaffing } from '../utils/openShifts';
import { useSchedulerData } from '../hooks/useSchedulerData';
import { useSchedulerMutations } from '../hooks/useSchedulerMutations';
import { getUserDisplayName } from '../components/utils/userUtils';
import { useIsAdmin } from '../hooks/useIsAdmin';

import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import SwipeableDrawer from '../components/layout/SwipeableDrawer';
import CoverageAlertButton from '../components/scheduler/CoverageAlertButton';
import CallbackListModal from '../components/scheduler/CallbackListModal';
import DailyStaffingModal from '../components/scheduler/DailyStaffingModal';
import PayrollExport from '../components/scheduler/PayrollExport';

import ShiftModal from '../components/scheduler/modals/ShiftModal';
import TimeOffModal from '../components/scheduler/modals/TimeOffModal';
import SwapModal from '../components/scheduler/modals/SwapModal';
import DashboardTab from '../components/scheduler/tabs/DashboardTab';
import CalendarTab from '../components/scheduler/tabs/CalendarTab';
import RequestsTab from '../components/scheduler/tabs/RequestsTab';
import CallbackManager from '../components/scheduler/CallbackManager';
import SchedulingAssistantChat from '../components/scheduler/SchedulingAssistantChat';
import AdminCommandCenter from '../components/scheduler/admin/AdminCommandCenter';

export default function EmployeeScheduler() {
  const [currentUser, setCurrentUser] = useState(null);
  // Shared with the calendar so navigating months loads that month's shifts.
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeSection = searchParams.get('tab') || 'dashboard';
  const setActiveSection = (tab) => navigate(`/EmployeeScheduler?tab=${tab}`);

  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showTimeOffModal, setShowTimeOffModal] = useState(false);
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [showStaffingModal, setShowStaffingModal] = useState(false);
  const [showCallbackList, setShowCallbackList] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [editingShift, setEditingShift] = useState(null);

  const [shiftForm, setShiftForm] = useState(INITIAL_SHIFT_FORM);
  const [timeOffForm, setTimeOffForm] = useState(INITIAL_TIME_OFF_FORM);
  const [swapForm, setSwapForm] = useState(INITIAL_SWAP_FORM);

  useEffect(() => { base44.auth.me().then(setCurrentUser); }, []);

  const isAdmin = useIsAdmin(currentUser);

  // Admins can flip into the same view a regular employee sees.
  const [viewMode, setViewMode] = useState('admin');
  const adminView = isAdmin && viewMode === 'admin';
  const switchView = (mode) => {
    setViewMode(mode);
    if (mode === 'user' && ['callbacks', 'payroll'].includes(activeSection)) setActiveSection('dashboard');
  };

  const { stations, apparatus, users, manualShifts, shifts, timeOffRequests, shiftSwaps, leaveBalance, employeeRoles, isLoading } =
    useSchedulerData({ currentUser, isAdmin, currentMonth });

  const { createShiftMutation, updateShiftMutation, deleteShiftMutation, createTimeOffMutation, approveTimeOffMutation, denyTimeOffMutation, cancelTimeOffMutation, createSwapMutation } =
    useSchedulerMutations({ currentUser, users, shifts });

  const myEmail = currentUser?.email;
  // Date-only strings compare correctly as strings — avoids the UTC-parsing day shift
  // that was dropping today's shift out of "Next Shift".
  const myShifts = useMemo(() => {
    const today = todayStr();
    return filterActiveShifts(shifts)
      .filter(s => s.employee_email === myEmail && (s.end_date || s.start_date) >= today)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
  }, [shifts, myEmail]);
  const myTimeOffRequests = useMemo(() => timeOffRequests.filter(r => r.employee_email === myEmail).sort((a, b) => new Date(b.created_date) - new Date(a.created_date)), [timeOffRequests, myEmail]);
  const mySwaps = useMemo(() => shiftSwaps.filter(s => s.requesting_employee_email === myEmail || s.target_employee_email === myEmail), [shiftSwaps, myEmail]);
  const pendingRequests = useMemo(() => timeOffRequests.filter(r => r.status === 'pending').sort((a, b) => new Date(b.created_date) - new Date(a.created_date)), [timeOffRequests]);
  const pendingSwaps = useMemo(() => shiftSwaps.filter(s => isSwapPending(s.status)), [shiftSwaps]);

  const openShiftModal = (shift = null) => {
    setEditingShift(shift);
    setShiftForm(shift ? { employee_email: shift.employee_email, employee_name: shift.employee_name, shift_type: shift.shift_type, station: shift.station || '', role: shift.role || 'firefighter', start_date: shift.start_date, end_date: shift.end_date, start_time: shift.start_time || '07:00', end_time: shift.end_time || '07:00', notes: shift.notes || '' } : INITIAL_SHIFT_FORM);
    setShowShiftModal(true);
  };

  const handleSubmitShift = async () => {
    if (!shiftForm.employee_email) { toast.error('Select an employee for this shift'); return; }
    if (!shiftForm.station) { toast.error('Select a station for this shift'); return; }
    if (!shiftForm.start_date || !shiftForm.end_date) { toast.error('Select both a start and end date'); return; }
    if (shiftForm.end_date < shiftForm.start_date) { toast.error('End date must be on or after the start date'); return; }

    const conflicting = shifts.filter(s => s.employee_email === shiftForm.employee_email && s.id !== editingShift?.id && !s.id?.toString().startsWith('auto-') && s.start_date <= shiftForm.end_date && s.end_date >= shiftForm.start_date);
    if (conflicting.length > 0) {
      base44.entities.ScheduleConflict.create({ employee_email: shiftForm.employee_email, employee_name: shiftForm.employee_name, conflict_type: 'double_booking', shift_date: shiftForm.start_date, description: `Double booking on ${shiftForm.start_date}`, severity: 'warning', status: 'active' }).catch(() => {});
      toast.warning(`⚠️ ${shiftForm.employee_name} already has a shift on this date.`);
    }
    // A failed fatigue check must not silently block a legitimate assignment.
    try {
      const fatigue = await base44.functions.invoke('checkFatigueLimits', { employeeEmail: shiftForm.employee_email, proposedStartDate: shiftForm.start_date, proposedEndDate: shiftForm.end_date, proposedStartTime: shiftForm.start_time, proposedEndTime: shiftForm.end_time });
      if (fatigue?.data?.hasFatigueViolations) {
        toast.error(`Fatigue violation: ${(fatigue.data.violations || []).map(v => v.message).join(', ')}`);
        return;
      }
    } catch {
      toast.warning('Could not verify fatigue limits — please double-check hours manually.');
    }
    const affectedUser = users.find(u => u.email === shiftForm.employee_email);
    if (editingShift) {
      updateShiftMutation.mutate({ id: editingShift.id, data: shiftForm, affectedUser }, { onSuccess: () => { setShowShiftModal(false); setShiftForm(INITIAL_SHIFT_FORM); setEditingShift(null); } });
    } else {
      createShiftMutation.mutate({ ...shiftForm, affectedUser }, { onSuccess: () => { setShowShiftModal(false); setShiftForm(INITIAL_SHIFT_FORM); } });
    }
  };

  const handleDeleteShift = () => {
    deleteShiftMutation.mutate(editingShift.id, { onSuccess: () => { setShowShiftModal(false); setShiftForm(INITIAL_SHIFT_FORM); setEditingShift(null); } });
  };

  const handleSubmitTimeOff = () => {
    const impacts = doesLeaveImpactStaffing({ employeeEmail: currentUser.email, startDate: timeOffForm.start_date, endDate: timeOffForm.end_date, shifts, stations, apparatus });
    createTimeOffMutation.mutate({ ...timeOffForm, impacts_minimum_staffing: impacts }, { onSuccess: () => { setShowTimeOffModal(false); setTimeOffForm(INITIAL_TIME_OFF_FORM); } });
  };

  const handleSubmitSwap = () => {
    createSwapMutation.mutate(swapForm, { onSuccess: () => { setShowSwapModal(false); setSwapForm(INITIAL_SWAP_FORM); } });
  };

  const navTabs = [
    { id: 'dashboard', label: adminView ? 'Command Center' : 'My Dashboard', icon: adminView ? Shield : Users },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'requests', label: 'Requests', icon: TrendingUp, badge: adminView && pendingRequests.length ? pendingRequests.length : null },
    ...(adminView ? [
      { id: 'callbacks', label: 'Callbacks', icon: Phone, divider: true },
    ] : []),
  ];

  if (!currentUser) return null;

  if (isLoading) {
    return (
      <PageContainer>
        <PageHeader title="Staff Scheduler" subtitle="Shift management" icon={Calendar} iconColor="bg-gradient-to-br from-red-600 to-orange-500" iconGlow="bg-red-500/40" headerBg="linear-gradient(135deg, rgba(40,5,5,0.98) 0%, rgba(80,20,10,0.95) 40%, rgba(15,10,10,0.97) 100%)" accentColor="#ef4444" />
        <ContentContainer maxWidth="7xl">
          <div className="flex items-center justify-center min-h-[60vh]">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-red-500/30 border-t-red-500 rounded-full animate-spin mx-auto mb-4"></div>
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
        title="Staff Scheduler" subtitle="Shift management" icon={Calendar}
        iconColor="bg-gradient-to-br from-red-600 to-orange-500" iconGlow="bg-red-500/40"
        headerBg="linear-gradient(135deg, rgba(40,5,5,0.98) 0%, rgba(80,20,10,0.95) 40%, rgba(15,10,10,0.97) 100%)"
        accentColor="#ef4444"
        leftContent={
          <button
            onClick={() => setShowNavDrawer(true)}
            className="flex md:hidden items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all backdrop-blur-sm relative z-50"
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            <span className="text-sm font-medium hidden sm:inline">
              {activeSection === 'dashboard' ? 'My Dashboard' : activeSection === 'calendar' ? 'Calendar' : activeSection === 'requests' ? 'Requests' : activeSection === 'payroll' ? 'Payroll' : activeSection === 'callbacks' ? 'Callbacks' : 'Menu'}
            </span>
          </button>
        }
        rightContent={isAdmin && (
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-white/5 border border-white/10 p-0.5 backdrop-blur-sm relative z-50">
              <button
                onClick={() => switchView('admin')}
                title="Admin view"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${adminView ? 'bg-red-500/30 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>
              <button
                onClick={() => switchView('user')}
                title="My view — what a regular employee sees"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${!adminView ? 'bg-white/15 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>My View</span>
              </button>
            </div>
            {adminView && <CoverageAlertButton />}
          </div>
        )}
      />

      <ContentContainer maxWidth="7xl">
        <div className="space-y-4">
          {/* Nav Drawer */}
          {showNavDrawer && createPortal(
            <SwipeableDrawer onClose={() => setShowNavDrawer(false)}>
              <div className="fixed top-0 left-0 h-full w-52 z-[9999] bg-zinc-950 border-r border-red-900/40 shadow-2xl flex flex-col">
                <div className="p-4 border-b border-red-900/40 flex items-center justify-between">
                  <h2 className="text-white font-bold text-sm tracking-widest uppercase">🔥 Scheduler</h2>
                  <button onClick={() => setShowNavDrawer(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-red-900/30 transition-colors"><X className="w-4 h-4" /></button>
                </div>
                <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
                  {navTabs.map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeSection === tab.id;
                    return (
                      <React.Fragment key={tab.id}>
                        {tab.divider && <div className="my-2 border-t border-red-900/30" />}
                        <button onClick={() => { setActiveSection(tab.id); setShowNavDrawer(false); }} className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-red-500/20 text-red-300 border-l-2 border-red-500' : 'text-slate-400 hover:text-slate-200 hover:bg-red-900/20'}`}>
                          <span className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 bg-red-500/15 text-red-400"><Icon className="w-3.5 h-3.5" /></span>
                          <span className="flex-1 text-left text-xs">{tab.label}</span>
                          {tab.badge && <span className="min-w-[18px] h-4 px-1 rounded-full text-[10px] flex items-center justify-center font-bold bg-red-500 text-white">{tab.badge}</span>}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </nav>
                {adminView && (
                  <div className="p-3 border-t border-red-900/40">
                    <button onClick={() => { setShowCallbackList(true); setShowNavDrawer(false); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs text-slate-400 hover:text-orange-300 hover:bg-red-900/20 transition-all">
                      <Users className="w-3.5 h-3.5" />Call Back List
                    </button>
                  </div>
                )}
              </div>
            </SwipeableDrawer>,
            document.body
          )}

          {/* Tab Content */}
          {activeSection === 'dashboard' && (
            adminView ? (
              <AdminCommandCenter
                shifts={shifts} stations={stations} apparatus={apparatus}
                users={users} timeOffRequests={timeOffRequests} shiftSwaps={shiftSwaps}
                currentUser={currentUser}
                onApprove={approveTimeOffMutation.mutate}
                onDeny={denyTimeOffMutation.mutate}
                onOpenStaffing={(date) => { setSelectedDate(date || new Date()); setShowStaffingModal(true); }}
                onNavigateToTab={setActiveSection}
              />
            ) : (
              <div className="flex flex-col md:grid md:grid-cols-[1fr_480px] gap-6 items-start">
                {/* Calendar — hidden on mobile */}
                <div className="hidden md:block">
                  <CalendarTab shifts={shifts} stations={stations} apparatus={apparatus} timeOffRequests={timeOffRequests} onDayClick={(day) => { setSelectedDate(day); setShowStaffingModal(true); }} month={currentMonth} onMonthChange={setCurrentMonth} />
                </div>
                {/* Dashboard — always visible */}
                <DashboardTab
                  isAdmin={adminView} myShifts={myShifts} stations={stations}
                  myTimeOffRequests={myTimeOffRequests} mySwaps={mySwaps}
                  leaveBalance={leaveBalance} currentUser={currentUser}
                  shifts={shifts} users={users} timeOffRequests={timeOffRequests}
                  onOpenStaffing={(date) => { setSelectedDate(date || new Date()); setShowStaffingModal(true); }}
                  onOpenTimeOff={() => setShowTimeOffModal(true)}
                  onOpenSwap={() => setShowSwapModal(true)}
                />
              </div>
            )
          )}
          {activeSection === 'calendar' && (
            <CalendarTab shifts={shifts} stations={stations} apparatus={apparatus} timeOffRequests={timeOffRequests} onDayClick={(day) => { setSelectedDate(day); setShowStaffingModal(true); }} month={currentMonth} onMonthChange={setCurrentMonth} />
          )}
          {activeSection === 'requests' && (
            <RequestsTab allTimeOffRequests={timeOffRequests} allSwaps={shiftSwaps} manualShifts={manualShifts} stations={stations} apparatus={apparatus} users={users} currentUser={currentUser} isAdmin={adminView} shifts={shifts} onApprove={approveTimeOffMutation.mutate} onDeny={denyTimeOffMutation.mutate} onCancel={cancelTimeOffMutation.mutate} onBulkApprove={approveTimeOffMutation.mutateAsync} />
          )}
          {adminView && activeSection === 'payroll' && (
            <PayrollExport users={users} stations={stations} />
          )}
          {adminView && activeSection === 'callbacks' && (
            <CallbackManager stations={stations} currentUser={currentUser} shifts={shifts} apparatus={apparatus} timeOffRequests={timeOffRequests} />
          )}
        </div>
      </ContentContainer>

      {/* Modals */}
      <ShiftModal isOpen={showShiftModal} onClose={() => setShowShiftModal(false)} form={shiftForm} setForm={setShiftForm} stations={stations} users={users} editingShift={editingShift} onSubmit={handleSubmitShift} onDelete={handleDeleteShift} />
      <TimeOffModal isOpen={showTimeOffModal} onClose={() => setShowTimeOffModal(false)} form={timeOffForm} setForm={setTimeOffForm} currentUser={currentUser} leaveBalance={leaveBalance} onSubmit={handleSubmitTimeOff} />
      <SwapModal isOpen={showSwapModal} onClose={() => setShowSwapModal(false)} form={swapForm} setForm={setSwapForm} users={users} currentUser={currentUser} onSubmit={handleSubmitSwap} />
      <DailyStaffingModal isOpen={showStaffingModal} onClose={() => setShowStaffingModal(false)} date={selectedDate} stations={stations} shifts={shifts} users={users} />
      <CallbackListModal isOpen={showCallbackList} onClose={() => setShowCallbackList(false)} users={users} />
      <SchedulingAssistantChat />
    </PageContainer>
  );
}