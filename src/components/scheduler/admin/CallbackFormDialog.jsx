import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';
import { ROLE_ORDER, getRoleLabel } from '@/constants/scheduler';
import { getUserDisplayName } from '../../utils/userUtils';

const EMPTY_FORM = {
  shift_date: '',
  shift_type: 'A',
  station: '',
  role: 'firefighter',
  reason: 'minimum_staffing',
  priority: 'routine',
  hours: 24,
};

/** Create or edit a callback request straight from the admin dashboard. */
export default function CallbackFormDialog({ open, onOpenChange, callback, stations = [], currentUser }) {
  const { platoons } = usePlatoonOptions();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!open) return;
    setForm(callback ? {
      shift_date: callback.shift_date || '',
      shift_type: callback.shift_type || 'A',
      station: callback.station || '',
      role: callback.role || 'firefighter',
      reason: callback.reason || 'minimum_staffing',
      priority: callback.priority || 'routine',
      hours: callback.hours ?? 24,
    } : EMPTY_FORM);
  }, [open, callback]);

  const saveMutation = useMutation({
    mutationFn: (data) => callback
      ? base44.entities.CallbackRequest.update(callback.id, data)
      : base44.entities.CallbackRequest.create({ ...data, created_by: getUserDisplayName(currentUser) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['callback-requests'] });
      toast.success(callback ? 'Callback updated' : 'Callback created');
      onOpenChange(false);
    },
    onError: () => toast.error(callback ? 'Could not update callback' : 'Could not create callback'),
  });

  const set = (patch) => setForm(f => ({ ...f, ...patch }));
  const field = 'bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm sm:text-base">{callback ? 'Edit Callback' : 'New Callback'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Shift Date</Label>
              <Input type="date" value={form.shift_date} onChange={e => set({ shift_date: e.target.value })} className={field} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Shift</Label>
              <Select value={form.shift_type} onValueChange={v => set({ shift_type: v })}>
                <SelectTrigger className={field}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {platoons.map(p => <SelectItem key={p} value={p}>{p}-Shift</SelectItem>)}
                  <SelectItem value="Standby">Standby</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Station</Label>
              <Select value={form.station} onValueChange={v => set({ station: v })}>
                <SelectTrigger className={field}><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {stations.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name || `Station ${s.number}`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Role</Label>
              <Select value={form.role} onValueChange={v => set({ role: v })}>
                <SelectTrigger className={field}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {ROLE_ORDER.map(r => <SelectItem key={r} value={r} className="text-xs">{getRoleLabel(r)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Reason</Label>
              <Select value={form.reason} onValueChange={v => set({ reason: v })}>
                <SelectTrigger className={field}><SelectValue /></SelectTrigger>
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
              <Select value={form.priority} onValueChange={v => set({ priority: v })}>
                <SelectTrigger className={field}><SelectValue /></SelectTrigger>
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
            <Input type="number" value={form.hours} onChange={e => set({ hours: parseFloat(e.target.value) })} className={field} />
          </div>
          <Button
            onClick={() => saveMutation.mutate(form)}
            disabled={!form.shift_date || !form.station || saveMutation.isPending}
            className="w-full bg-red-600 hover:bg-red-700 h-9 text-xs font-semibold"
          >
            {saveMutation.isPending ? 'Saving...' : callback ? 'Save Changes' : 'Create Callback'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}