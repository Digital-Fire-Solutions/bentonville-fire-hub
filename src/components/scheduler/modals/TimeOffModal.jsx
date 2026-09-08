import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import ShiftCalendarPicker from '../ShiftCalendarPicker';
import { LEAVE_TYPE_FIELDS } from '../../../utils/leaveBalance';

const LEAVE_TYPES = ['vacation', 'sick', 'personal', 'fmla', 'training', 'military', 'other'];

function calcHours(startDate, startTime, endDate, endTime) {
  if (!startDate || !endDate) return 0;
  return Math.max(0, (new Date(`${endDate}T${endTime}`) - new Date(`${startDate}T${startTime}`)) / 3600000);
}

export default function TimeOffModal({ isOpen, onClose, form, setForm, currentUser, leaveBalance, onSubmit }) {
  const updateTime = (field, value) => {
    const next = { ...form, [field]: value };
    next.hours_requested = calcHours(next.start_date, next.start_time, next.end_date, next.end_time);
    setForm(next);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="text-sm sm:text-base">Request Time Off</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs">Leave Type</Label>
            <Select value={form.leave_type} onValueChange={v => setForm({ ...form, leave_type: v })}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs h-9"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-600">
                {LEAVE_TYPES.map(t => <SelectItem key={t} value={t} className="text-xs text-white capitalize">{t.toUpperCase()}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">From (Start Date & Time)</Label>
            <ShiftCalendarPicker value={form.start_date} onChange={d => updateTime('start_date', d)} userShift={currentUser?.assigned_shift} />
            <Input type="time" step="3600" value={form.start_time} onChange={e => updateTime('start_time', e.target.value)} className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">To (End Date & Time)</Label>
            <ShiftCalendarPicker value={form.end_date} onChange={d => updateTime('end_date', d)} userShift={currentUser?.assigned_shift} />
            <Input type="time" step="3600" value={form.end_time} onChange={e => updateTime('end_time', e.target.value)} className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2" />
          </div>
          {form.hours_requested > 0 && (
            <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-3">
              <p className="text-xs text-orange-300 font-semibold">Total Hours: {form.hours_requested.toFixed(1)}h</p>
            </div>
          )}
          {(() => {
            const field = LEAVE_TYPE_FIELDS[form.leave_type];
            const available = field && leaveBalance ? (leaveBalance[field] || 0) : null;
            if (available === null) return null;
            const insufficient = form.hours_requested > available;
            return (
              <div className={`rounded-lg p-3 border ${insufficient ? 'bg-red-500/10 border-red-500/30' : 'bg-blue-500/10 border-blue-500/30'}`}>
                <p className={`text-xs font-semibold ${insufficient ? 'text-red-300' : 'text-blue-300'}`}>
                  {form.leave_type.toUpperCase()} balance: {available.toFixed(1)}h available
                  {insufficient && ' — insufficient. Request will still submit for admin review.'}
                </p>
              </div>
            );
          })()}
          <div className="space-y-1">
            <Label className="text-xs">Reason</Label>
            <Textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="Provide reason..." className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs" />
          </div>
          <Button
            onClick={onSubmit}
            disabled={!form.start_date || !form.end_date || !form.reason || form.hours_requested <= 0}
            className="w-full bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 h-9 text-xs font-bold"
          >
            Submit Request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}