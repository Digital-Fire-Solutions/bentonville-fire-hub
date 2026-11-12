import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { addDays, format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import ShiftCalendarPicker from '../ShiftCalendarPicker';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';
import { getUserDisplayName } from '../../utils/userUtils';

const EMPTY_FORM = {
  shift_date: '',
  end_date: '',
  start_time: '07:00',
  end_time: '07:00',
  shift_type: 'A',
  station: '',
  required_rank: '',
  required_ems_level: '',
  reason: 'minimum_staffing',
  priority: 'routine',
  notes: '',
};

const hoursBetween = (startDate, startTime, endDate, endTime) => {
  if (!startDate || !endDate || !startTime || !endTime) return 0;
  const ms = new Date(`${endDate}T${endTime}`) - new Date(`${startDate}T${startTime}`);
  return Math.max(0, ms / 3600000);
};

const toDateOnly = (value) => (value ? String(value).slice(0, 10) : '');

const field = 'bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white';

/** Create or edit a callback request, priced by rank, EMS level and a coverage window. */
export default function CallbackFormDialog({ open, onOpenChange, callback, stations = [], currentUser }) {
  const { platoons } = usePlatoonOptions();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY_FORM);

  const { data: ranks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
    staleTime: 10 * 60 * 1000,
  });
  const { data: emsLevels = [] } = useQuery({
    queryKey: ['ems-levels'],
    queryFn: () => base44.entities.EMSLevel.list('order'),
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (!open) return;
    setForm(callback ? {
      shift_date: toDateOnly(callback.shift_date),
      end_date: toDateOnly(callback.end_date) || toDateOnly(callback.shift_date),
      start_time: callback.start_time || '07:00',
      end_time: callback.end_time || '07:00',
      shift_type: callback.shift_type || 'A',
      station: callback.station || '',
      required_rank: callback.required_rank || '',
      required_ems_level: callback.required_ems_level || '',
      reason: callback.reason || 'minimum_staffing',
      priority: callback.priority || 'routine',
      notes: callback.notes || '',
    } : EMPTY_FORM);
  }, [open, callback]);

  const set = (patch) => setForm(f => ({ ...f, ...patch }));

  // Picking the first day defaults the window to that 24-hour shift.
  const pickStart = (dateStr) => setForm(f => {
    const endTooEarly = !f.end_date || f.end_date <= dateStr;
    return { ...f, shift_date: dateStr, end_date: endTooEarly ? format(addDays(new Date(`${dateStr}T00:00:00`), 1), 'yyyy-MM-dd') : f.end_date };
  });

  const hours = useMemo(
    () => hoursBetween(form.shift_date, form.start_time, form.end_date, form.end_time),
    [form.shift_date, form.start_time, form.end_date, form.end_time]
  );

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const payload = { ...data, hours };
      return callback
        ? base44.entities.CallbackRequest.update(callback.id, payload)
        : base44.entities.CallbackRequest.create({ ...payload, created_by: getUserDisplayName(currentUser) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['callback-requests'] });
      toast.success(callback ? 'Callback updated' : 'Callback created');
      onOpenChange(false);
    },
    onError: () => toast.error(callback ? 'Could not update callback' : 'Could not create callback'),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-sm sm:text-base">{callback ? 'Edit Callback' : 'New Callback'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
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
            <div className="space-y-1">
              <Label className="text-xs">Station</Label>
              <Select value={form.station} onValueChange={v => set({ station: v })}>
                <SelectTrigger className={field}><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {stations.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">{s.name || `Station ${s.number}`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Coverage Starts</Label>
            <ShiftCalendarPicker value={form.shift_date} onChange={pickStart} userShift={currentUser?.assigned_shift} />
            <Input type="time" step="3600" value={form.start_time} onChange={e => set({ start_time: e.target.value })} className={`${field} mt-2`} />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Coverage Ends</Label>
            <ShiftCalendarPicker value={form.end_date} onChange={d => set({ end_date: d })} userShift={currentUser?.assigned_shift} />
            <Input type="time" step="3600" value={form.end_time} onChange={e => set({ end_time: e.target.value })} className={`${field} mt-2`} />
          </div>

          {hours > 0 && (
            <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-2.5">
              <p className="text-xs font-semibold text-orange-300">Coverage window: {hours.toFixed(1)}h</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Rank Needed</Label>
              <Select value={form.required_rank || 'any'} onValueChange={v => set({ required_rank: v === 'any' ? '' : v })}>
                <SelectTrigger className={field}><SelectValue placeholder="Any rank" /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="any" className="text-xs">Any rank</SelectItem>
                  {ranks.filter(r => r.is_active !== false).map(r => (
                    <SelectItem key={r.id} value={r.name} className="text-xs">{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">EMS Level Needed</Label>
              <Select value={form.required_ems_level || 'any'} onValueChange={v => set({ required_ems_level: v === 'any' ? '' : v })}>
                <SelectTrigger className={field}><SelectValue placeholder="Any level" /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="any" className="text-xs">Any level</SelectItem>
                  {emsLevels.filter(l => l.is_active !== false).map(l => (
                    <SelectItem key={l.id} value={l.name} className="text-xs">{l.name}</SelectItem>
                  ))}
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
            <Label className="text-xs">Notes for the alert (included in the text message and email)</Label>
            <Textarea
              value={form.notes}
              onChange={e => set({ notes: e.target.value })}
              placeholder="e.g. Bring turnout gear, report to Station 1 at 06:45..."
              className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs"
            />
          </div>

          <Button
            onClick={() => saveMutation.mutate(form)}
            disabled={!form.shift_date || !form.end_date || !form.station || hours <= 0 || saveMutation.isPending}
            className="w-full bg-red-600 hover:bg-red-700 h-9 text-xs font-semibold"
          >
            {saveMutation.isPending ? 'Saving...' : callback ? 'Save Changes' : 'Create Callback'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}