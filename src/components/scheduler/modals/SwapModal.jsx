import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import ShiftCalendarPicker from '../ShiftCalendarPicker';
import { getUserDisplayName } from '../../utils/userUtils';

const ROLES = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];
// Radix Select rejects a null/empty item value — use an explicit sentinel instead.
const ALL_ROLES = '__all__';

function DateTimeBlock({ label, dateKey, timeKey, form, setForm, userShift }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <ShiftCalendarPicker value={form[dateKey]} onChange={d => setForm({ ...form, [dateKey]: d })} userShift={userShift} />
      <Input type="time" step="3600" value={form[timeKey]} onChange={e => setForm({ ...form, [timeKey]: e.target.value })} className="bg-slate-700 border-slate-600 text-white text-xs h-8 mt-2" />
    </div>
  );
}

export default function SwapModal({ isOpen, onClose, form, setForm, users, currentUser, onSubmit }) {
  const filteredUsers = users.filter(u =>
    u.email !== currentUser?.email &&
    (form.role_filters.length === 0 || form.role_filters.includes(u.assigned_role))
  );

  const toggleEmail = (email) => setForm({
    ...form,
    target_employee_emails: form.target_employee_emails.includes(email)
      ? form.target_employee_emails.filter(e => e !== email)
      : [...form.target_employee_emails, email],
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="text-sm">Request Shift Swap</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <DateTimeBlock label="Your Shift Start (giving away)" dateKey="my_shift_start_date" timeKey="my_shift_start_time" form={form} setForm={setForm} userShift={currentUser?.assigned_shift} />
          <DateTimeBlock label="Your Shift End (giving away)" dateKey="my_shift_end_date" timeKey="my_shift_end_time" form={form} setForm={setForm} userShift={currentUser?.assigned_shift} />
          <DateTimeBlock label="Their Shift Start (working for them)" dateKey="their_shift_start_date" timeKey="their_shift_start_time" form={form} setForm={setForm} userShift={currentUser?.assigned_shift} />
          <DateTimeBlock label="Their Shift End (working for them)" dateKey="their_shift_end_date" timeKey="their_shift_end_time" form={form} setForm={setForm} userShift={currentUser?.assigned_shift} />

          <div className="space-y-1">
            <Label className="text-xs">Filter by Role (optional)</Label>
            <Select value={form.role_filters[0] || ALL_ROLES} onValueChange={v => setForm({ ...form, role_filters: v === ALL_ROLES ? [] : [v] })}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs h-9"><SelectValue placeholder="All roles" /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-600">
                <SelectItem value={ALL_ROLES} className="text-xs text-white">All roles</SelectItem>
                {ROLES.map(r => <SelectItem key={r} value={r} className="text-xs text-white capitalize">{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Select Personnel ({form.target_employee_emails.length} selected)</Label>
              <Button size="sm" variant="outline" onClick={() => setForm({ ...form, target_employee_emails: filteredUsers.map(u => u.email) })} className="h-6 text-xs border-purple-500/50 text-purple-400">
                Add All
              </Button>
            </div>
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-2 max-h-48 overflow-y-auto space-y-1">
              {filteredUsers.map(user => {
                const selected = form.target_employee_emails.includes(user.email);
                return (
                  <button key={user.email} onClick={() => toggleEmail(user.email)} className={`w-full text-left px-2 py-1.5 rounded text-xs transition-colors flex items-center justify-between ${selected ? 'bg-purple-500/20 border border-purple-500/40 text-white' : 'bg-slate-700/30 hover:bg-slate-700/50 text-slate-300'}`}>
                    <span>{getUserDisplayName(user)}</span>
                    {user.assigned_role && <span className="text-[10px] px-1.5 py-0.5 bg-slate-600/50 rounded capitalize">{user.assigned_role}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Reason</Label>
            <Textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="Why do you need this swap?" className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs" />
          </div>

          <Button
            onClick={onSubmit}
            disabled={!form.my_shift_start_date || !form.their_shift_start_date || form.target_employee_emails.length === 0 || !form.reason}
            className="w-full bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 h-9 text-xs font-bold"
          >
            Send to {form.target_employee_emails.length || 0} Employee{form.target_employee_emails.length !== 1 ? 's' : ''}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}