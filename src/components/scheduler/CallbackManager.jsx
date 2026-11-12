import React, { useState, useMemo } from 'react';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertCircle, Clock, CheckCircle, XCircle, Phone } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';
import GlassCard from '../ui/GlassCard';
import ShiftBiddingSystem from './ShiftBiddingSystem';
import { computeOpenShifts } from '../../utils/openShifts';
import { ROLE_ORDER } from '../../constants/scheduler';

export default function CallbackManager({ stations, currentUser, shifts = [], apparatus = [], timeOffRequests = [] }) {
  const { platoons } = usePlatoonOptions();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const queryClient = useQueryClient();

  const [callbackForm, setCallbackForm] = useState({
    shift_date: '',
    shift_type: 'A',
    station: '',
    role: 'firefighter',
    reason: 'minimum_staffing',
    priority: 'routine',
    hours: 24,
    notes: ''
  });
  const [autoCascade, setAutoCascade] = useState(true);

  const { data: callbacks = [] } = useQuery({
    queryKey: ['callback-requests'],
    queryFn: () => base44.entities.CallbackRequest.list('-created_date', 50),
    staleTime: 2 * 60 * 1000
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list()
  });

  const createCallbackMutation = useMutation({
    mutationFn: (data) => base44.entities.CallbackRequest.create({
      ...data,
      created_by: getUserDisplayName(currentUser)
    }),
    onSuccess: async (callback) => {
      queryClient.invalidateQueries(['callback-requests']);
      
      // Send notifications to all eligible employees
      await base44.functions.invoke('sendEmailNotifications', {
        type: 'system',
        title: 'Shift Coverage Needed',
        message: `${callback.role} needed for ${callback.shift_type} shift on ${format(new Date(callback.shift_date), 'MMM d')} at ${stations.find(s => s.id === callback.station)?.name || 'station'}${callback.notes ? ` — Notes: ${callback.notes}` : ''}`,
        priority: callback.priority === 'critical' ? 'urgent' : 'normal'
      });
      
      toast.success('Callback request created and notifications sent');
      setShowCreateModal(false);
      setCallbackForm({
        shift_date: '',
        shift_type: 'A',
        station: '',
        role: 'firefighter',
        reason: 'minimum_staffing',
        priority: 'routine',
        hours: 24,
        notes: ''
      });
    }
  });

  const respondToCallbackMutation = useMutation({
    mutationFn: async ({ callbackId, response, employeeEmail, employeeName }) => {
      const callback = callbacks.find(c => c.id === callbackId);
      const responses = callback.responses || [];
      responses.push({
        employee_email: employeeEmail,
        employee_name: employeeName,
        response,
        response_time: new Date().toISOString()
      });
      
      await base44.entities.CallbackRequest.update(callbackId, { responses });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['callback-requests']);
      toast.success('Response recorded');
    }
  });

  const assignCallbackMutation = useMutation({
    mutationFn: async ({ callbackId, employeeEmail, employeeName }) => {
      await base44.entities.CallbackRequest.update(callbackId, {
        status: 'filled',
        assigned_to: employeeEmail,
        assigned_date: new Date().toISOString()
      });
      
      // Create overtime assignment
      const callback = callbacks.find(c => c.id === callbackId);
      await base44.entities.OvertimeAssignment.create({
        employee_email: employeeEmail,
        employee_name: employeeName,
        shift_date: callback.shift_date,
        shift_type: callback.shift_type,
        station: callback.station,
        role: callback.role,
        hours: callback.hours,
        reason: callback.reason,
        status: 'accepted'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['callback-requests']);
      queryClient.invalidateQueries(['overtime-assignments']);
      toast.success('Callback assigned');
    }
  });

  const launchCascadeMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke('runCallbackCascade', {
      ...data,
      station_name: stations.find(s => s.id === data.station)?.name || data.station,
    }),
    onSuccess: (res) => {
      queryClient.invalidateQueries(['callback-requests']);
      const notified = res.data.notified?.filter(n => n.sent) || [];
      toast.success(`Auto-callback launched: ${res.data.eligible_count} eligible, ${notified.length} texted`);
      setShowCreateModal(false);
      setCallbackForm({ shift_date: '', shift_type: 'A', station: '', role: 'firefighter', reason: 'minimum_staffing', priority: 'routine', hours: 24, notes: '' });
    },
    onError: (e) => toast.error(e?.response?.data?.error || 'Could not launch auto-callback'),
  });

  const acceptCallbackMutation = useMutation({
    mutationFn: (callbackId) => base44.functions.invoke('acceptCallback', { callback_id: callbackId }),
    onSuccess: () => {
      queryClient.invalidateQueries(['callback-requests']);
      toast.success('You accepted the callback — OT shift created');
    },
    onError: (e) => toast.error(e?.response?.data?.error || 'Could not accept callback'),
  });

  const openShifts = useMemo(
    () => computeOpenShifts({ shifts, stations, apparatus, timeOffRequests, days: 14 }),
    [shifts, stations, apparatus, timeOffRequests]
  );

  const openCallbacks = callbacks.filter(c => c.status === 'open');
  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">Callback Requests</h3>
        {isAdmin && (
          <Button size="sm" onClick={() => setShowCreateModal(true)} className="bg-gradient-to-r from-red-500 to-pink-600">
            <Phone className="w-4 h-4 mr-2" />
            Create Callback
          </Button>
        )}
      </div>

      {openCallbacks.length === 0 ? (
        <GlassCard className="p-8">
          <p className="text-slate-400 text-center text-sm">No open callback requests</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {openCallbacks.map(callback => {
            const station = stations.find(s => s.id === callback.station);
            const hasResponded = callback.responses?.some(r => r.employee_email === currentUser?.email);
            const interestedResponses = callback.responses?.filter(r => r.response === 'interested') || [];
            
            return (
              <GlassCard key={callback.id} className={`p-4 ${callback.priority === 'critical' ? 'border-red-500/30' : ''}`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        callback.priority === 'critical' ? 'bg-red-500/20 text-red-400 animate-pulse' :
                        callback.priority === 'urgent' ? 'bg-amber-500/20 text-amber-400' :
                        'bg-blue-500/20 text-blue-400'
                      }`}>
                        {callback.priority.toUpperCase()}
                      </span>
                      <span className="text-xs text-slate-400">{format(new Date(callback.shift_date), 'MMM d, yyyy')}</span>
                      <span className="text-xs text-slate-500 capitalize">• {callback.reason.replace('_', ' ')}</span>
                    </div>
                    <h4 className="text-white font-semibold text-sm sm:text-base">
                      {[callback.required_rank, callback.required_ems_level].filter(Boolean).join(' · ') || callback.role} - {callback.shift_type} Shift
                    </h4>
                    <p className="text-slate-400 text-xs sm:text-sm mt-1">
                      {station?.name || 'Unknown Station'} • {callback.hours}h
                    </p>
                    {interestedResponses.length > 0 && (
                      <div className="mt-2 text-xs text-emerald-400">
                        {interestedResponses.length} employee(s) interested
                      </div>
                    )}
                  </div>
                  
                  <div className="flex gap-2">
                    {!isAdmin && !hasResponded && (
                      <>
                        <Button size="sm" className="bg-gradient-to-r from-emerald-500 to-green-600 text-xs" disabled={acceptCallbackMutation.isPending} onClick={() => acceptCallbackMutation.mutate(callback.id)}>
                          <CheckCircle className="w-3 h-3 mr-1" />
                          {acceptCallbackMutation.isPending ? 'Accepting...' : 'Accept OT'}
                        </Button>
                        <Button size="sm" variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10 text-xs" onClick={() =>
                          respondToCallbackMutation.mutate({
                            callbackId: callback.id,
                            response: 'declined',
                            employeeEmail: currentUser.email,
                            employeeName: getUserDisplayName(currentUser)
                            })
                            }>
                            <XCircle className="w-3 h-3 mr-1" />
                          Decline
                        </Button>
                      </>
                    )}
                    
                    {isAdmin && interestedResponses.length > 0 && (
                      <Select onValueChange={(email) => {
                        const employee = interestedResponses.find(r => r.employee_email === email);
                        if (employee) {
                          assignCallbackMutation.mutate({
                            callbackId: callback.id,
                            employeeEmail: employee.employee_email,
                            employeeName: employee.employee_name
                          });
                        }
                      }}>
                        <SelectTrigger className="w-40 bg-slate-800/50 border-slate-700/50 h-8 text-xs">
                          <SelectValue placeholder="Assign to..." />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-800 border-slate-700 text-white">
                          {interestedResponses.map(r => (
                            <SelectItem key={r.employee_email} value={r.employee_email} className="text-xs">
                              {r.employee_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      <GlassCard className="p-4">
        <ShiftBiddingSystem openShifts={openShifts} stations={stations} currentUser={currentUser} isAdmin={isAdmin} />
      </GlassCard>

      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Create Callback Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Shift Date</Label>
                <Input type="date" value={callbackForm.shift_date} onChange={(e) => setCallbackForm({ ...callbackForm, shift_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Shift Type</Label>
                <Select value={callbackForm.shift_type} onValueChange={(value) => setCallbackForm({ ...callbackForm, shift_type: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {platoons.map(p => <SelectItem key={p} value={p}>{p}-Shift</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Station</Label>
                <Select value={callbackForm.station} onValueChange={(value) => setCallbackForm({ ...callbackForm, station: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {stations.map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-xs">Station {station.number}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Select value={callbackForm.role} onValueChange={(value) => setCallbackForm({ ...callbackForm, role: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {ROLE_ORDER.map(r => <SelectItem key={r} value={r} className="capitalize">{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Reason</Label>
                <Select value={callbackForm.reason} onValueChange={(value) => setCallbackForm({ ...callbackForm, reason: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="sick_call">Sick Call</SelectItem>
                    <SelectItem value="emergency">Emergency</SelectItem>
                    <SelectItem value="minimum_staffing">Minimum Staffing</SelectItem>
                    <SelectItem value="vacation">Vacation Coverage</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={callbackForm.priority} onValueChange={(value) => setCallbackForm({ ...callbackForm, priority: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="routine">Routine</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Hours</Label>
              <Input type="number" value={callbackForm.hours} onChange={(e) => setCallbackForm({ ...callbackForm, hours: parseFloat(e.target.value) })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes for the alert (text message & email)</Label>
              <Textarea value={callbackForm.notes || ''} onChange={(e) => setCallbackForm({ ...callbackForm, notes: e.target.value })} placeholder="Details the crew should know..." className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs" />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" checked={autoCascade} onChange={(e) => setAutoCascade(e.target.checked)} className="rounded border-slate-600" />
              <span>Auto-text eligible personnel in equity order (cascade)</span>
            </label>
            <Button
              onClick={() => autoCascade ? launchCascadeMutation.mutate(callbackForm) : createCallbackMutation.mutate(callbackForm)}
              disabled={!callbackForm.shift_date || !callbackForm.station || (autoCascade && launchCascadeMutation.isPending)}
              className="w-full bg-gradient-to-r from-red-500 to-pink-600 h-9 text-xs"
            >
              {autoCascade ? (launchCascadeMutation.isPending ? 'Launching Cascade...' : 'Launch Auto-Callback') : 'Create & Notify All'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}