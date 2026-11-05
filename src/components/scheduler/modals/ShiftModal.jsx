import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Trash2 } from 'lucide-react';
import UserSearchSelect from '../../ui/UserSearchSelect';
import { getUserDisplayName } from '../../utils/userUtils';
import usePlatoonOptions from '../../../hooks/usePlatoonOptions';

const ROLES = ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

export default function ShiftModal({ isOpen, onClose, form, setForm, stations, users, editingShift, onSubmit, onDelete }) {
  const { platoons } = usePlatoonOptions();
  const shiftTypes = [...platoons, 'Kelly Day', 'Training', 'Other'];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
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
                value={form.employee_email}
                onValueChange={(value) => {
                  const user = users.find(u => u.email === value);
                  setForm({ ...form, employee_email: value, employee_name: getUserDisplayName(user) });
                }}
                placeholder="Select employee"
                className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9 w-full"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Shift Type</Label>
              <Select value={form.shift_type} onValueChange={v => setForm({ ...form, shift_type: v })}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs sm:text-sm h-9"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {shiftTypes.map(t => <SelectItem key={t} value={t} className="text-xs">{platoons.includes(t) ? `${t}-Shift` : t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Station</Label>
              <Select value={form.station} onValueChange={v => setForm({ ...form, station: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9"><SelectValue placeholder="Select station" /></SelectTrigger>
                <SelectContent className="bg-slate-700 border-slate-600">
                  {stations.map(s => <SelectItem key={s.id} value={s.id} className="text-xs">Station {s.number}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Role</Label>
              <Select value={form.role} onValueChange={v => setForm({ ...form, role: v })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 text-white text-xs sm:text-sm h-9"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-slate-700 border-slate-600">
                  {ROLES.map(r => <SelectItem key={r} value={r} className="text-xs capitalize">{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Date</Label>
              <Input type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Start Time</Label>
              <Input type="time" step="3600" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Time</Label>
              <Input type="time" step="3600" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Notes (Optional)</Label>
            <Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className="bg-slate-800/50 border-slate-700/50 min-h-[60px] text-xs" />
          </div>
          <div className="flex gap-2">
            <Button onClick={onSubmit} className="flex-1 bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 h-9 text-xs font-bold">
              {editingShift ? 'Update' : 'Create'}
            </Button>
            {editingShift && (
              <Button variant="outline" size="sm" className="border-red-500/50 text-red-400 px-3" onClick={onDelete}>
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}