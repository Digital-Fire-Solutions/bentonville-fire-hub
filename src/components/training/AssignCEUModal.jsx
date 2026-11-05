import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';
import GlassCard from '../ui/GlassCard';
import { Users, ClipboardList, CheckSquare, Square, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';
import { getUserDisplayName } from '../utils/userUtils';
import { useCEUCategories } from './useCEUCategories';

const ASSIGNED_ROLES = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

export default function AssignCEUModal({ isOpen, onClose, users, currentUser }) {
  const queryClient = useQueryClient();
  const { platoonsWithAdmin: SHIFTS } = usePlatoonOptions();
  const { categoryNames, getSubTypes } = useCEUCategories();

  const [form, setForm] = useState({
    training_title: '',
    training_type: 'EMS',
    training_sub_type: '',
    required_hours: '',
    accreditation_body: '',
    due_date: '',
    notes: '',
  });

  const [selectedEmails, setSelectedEmails] = useState(new Set());
  const [roleFilter, setRoleFilter] = useState('all');

  const filteredUsers = useMemo(() => {
    if (roleFilter === 'all') return users;
    return users.filter(u => u.assigned_role === roleFilter || u.assigned_role_secondary === roleFilter);
  }, [users, roleFilter]);

  const usersByShift = useMemo(() => {
    return SHIFTS.reduce((acc, s) => {
      acc[s] = filteredUsers.filter(u => u.assigned_shift === s || (!u.assigned_shift && s === 'Administration'));
      return acc;
    }, {});
  }, [filteredUsers]);

  const toggleUser = (email) => {
    setSelectedEmails(prev => {
      const next = new Set(prev);
      next.has(email) ? next.delete(email) : next.add(email);
      return next;
    });
  };

  const selectAll = () => setSelectedEmails(new Set(filteredUsers.map(u => u.email)));
  const deselectAll = () => setSelectedEmails(new Set());

  const selectShift = (shift) => {
    const emails = (usersByShift[shift] || []).map(u => u.email);
    setSelectedEmails(prev => { const next = new Set(prev); emails.forEach(e => next.add(e)); return next; });
  };

  const deselectShift = (shift) => {
    const emails = new Set((usersByShift[shift] || []).map(u => u.email));
    setSelectedEmails(prev => { const next = new Set(prev); emails.forEach(e => next.delete(e)); return next; });
  };

  const assignMutation = useMutation({
    mutationFn: async () => {
      const selectedUsers = users.filter(u => selectedEmails.has(u.email));
      const promises = selectedUsers.map(async (targetUser) => {
        const assignment = await base44.entities.CEUAssignment.create({
           assigned_to_email: targetUser.email,
           assigned_to_name: getUserDisplayName(targetUser),
           assigned_by_email: currentUser.email,
           assigned_by_name: getUserDisplayName(currentUser),
           training_title: form.training_title,
           training_type: form.training_type,
           training_sub_type: form.training_sub_type || undefined,
           required_hours: parseFloat(form.required_hours) || 0,
           due_date: form.due_date || undefined,
           notes: form.notes
             ? `${form.accreditation_body ? `Accreditation Body: ${form.accreditation_body}\n` : ''}${form.notes}`
             : form.accreditation_body ? `Accreditation Body: ${form.accreditation_body}` : '',
           status: 'pending',
         });

        await base44.entities.Notification.create({
          user_email: targetUser.email,
          type: 'training',
          title: 'New CEU Assignment',
          message: `You have been assigned: ${form.training_title} (${form.required_hours} ${form.training_type} hrs)${form.due_date ? ` — due ${new Date(form.due_date + 'T12:00:00').toLocaleDateString()}` : ''}`,
          priority: 'high',
          link: `/Training?tab=ceu&type=${encodeURIComponent(form.training_type)}&assignment=${assignment.id}`,
          related_entity_id: assignment.id,
        });
      });

      await Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['ceu-assignments-admin']);
      queryClient.invalidateQueries(['ceu-assignments']);
      toast.success(`Assignment sent to ${selectedEmails.size} member${selectedEmails.size !== 1 ? 's' : ''}`);
      handleClose();
    }
  });

  const handleClose = () => {
    setForm({ training_title: '', training_type: 'EMS', training_sub_type: '', required_hours: '', accreditation_body: '', due_date: '', notes: '' });
    setSelectedEmails(new Set());
    setRoleFilter('all');
    onClose();
  };

  const canSubmit = form.training_title && form.required_hours && selectedEmails.size > 0;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="text-white">Assign CEU Training</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Assignment Details */}
          <GlassCard padding="p-5">
            <h4 className="text-white font-semibold mb-4 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-amber-400" /> Assignment Details
            </h4>
            <div className="space-y-3">
              <div>
                <Label className="text-slate-400 text-xs mb-1 block">Training Title <span className="text-red-400">*</span></Label>
                <Input
                  value={form.training_title}
                  onChange={e => setForm({ ...form, training_title: e.target.value })}
                  className="bg-slate-800 border-slate-700 text-white"
                  placeholder="e.g., Annual EMS Refresher"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-400 text-xs mb-1 block">Training Type <span className="text-red-400">*</span></Label>
                  <Select value={form.training_type} onValueChange={v => setForm({ ...form, training_type: v, training_sub_type: '' })}>
                    <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      {categoryNames.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-slate-400 text-xs mb-1 block">Required Hours <span className="text-red-400">*</span></Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    value={form.required_hours}
                    onChange={e => setForm({ ...form, required_hours: e.target.value })}
                    className="bg-slate-800 border-slate-700 text-white"
                    placeholder="e.g., 4"
                  />
                </div>
              </div>

              {getSubTypes(form.training_type).length > 0 && (
                <div>
                  <Label className="text-slate-400 text-xs mb-1 block">Sub-category</Label>
                  <Select value={form.training_sub_type || ''} onValueChange={v => setForm({ ...form, training_sub_type: v || '' })}>
                    <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                      <SelectValue placeholder="Select sub-category…" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value={null} className="text-white">None</SelectItem>
                      {getSubTypes(form.training_type).map(s => {
                        const subName = typeof s === 'string' ? s : s.name;
                        return <SelectItem key={subName} value={subName} className="text-white">{subName}</SelectItem>;
                      })}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-slate-400 text-xs mb-1 block">Accreditation Body</Label>
                  <Input
                    value={form.accreditation_body}
                    onChange={e => setForm({ ...form, accreditation_body: e.target.value })}
                    className="bg-slate-800 border-slate-700 text-white"
                    placeholder="e.g., CAPCE, IFSAC"
                  />
                </div>
                <div>
                  <Label className="text-slate-400 text-xs mb-1 block">Due Date</Label>
                  <Input
                    type="date"
                    value={form.due_date}
                    onChange={e => setForm({ ...form, due_date: e.target.value })}
                    className="bg-slate-800 border-slate-700 text-white"
                  />
                </div>
              </div>

              <div>
                <Label className="text-slate-400 text-xs mb-1 block">Notes / Instructions</Label>
                <Textarea
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  className="bg-slate-800 border-slate-700 text-white"
                  placeholder="Any specific instructions..."
                  rows={2}
                />
              </div>
            </div>
          </GlassCard>

          {/* Personnel Selection */}
          <GlassCard padding="p-5">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-white font-semibold flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" /> Select Personnel
                <span className="text-sm text-slate-400 font-normal">({selectedEmails.size} selected)</span>
              </h4>
              <div className="flex gap-2">
                <button onClick={selectAll} className="text-xs text-blue-400 hover:text-blue-300 underline">Select All</button>
                <span className="text-slate-600">·</span>
                <button onClick={deselectAll} className="text-xs text-slate-400 hover:text-white underline">Clear</button>
              </div>
            </div>

            {/* Role filter */}
            <div className="flex flex-wrap gap-2 mb-3">
              {['all', ...ASSIGNED_ROLES].map(r => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-all capitalize ${roleFilter === r ? 'bg-purple-500/20 border-purple-500/40 text-purple-300' : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'}`}
                >
                  {r === 'all' ? 'All Roles' : r.replace('_', ' ')}
                </button>
              ))}
            </div>

            {/* Shift quick-selects */}
            <div className="flex flex-wrap gap-2 mb-4">
              {SHIFTS.map(s => {
                const shiftUsers = usersByShift[s] || [];
                const allShiftSelected = shiftUsers.length > 0 && shiftUsers.every(u => selectedEmails.has(u.email));
                return (
                  <button
                    key={s}
                    onClick={() => allShiftSelected ? deselectShift(s) : selectShift(s)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all ${allShiftSelected ? 'bg-blue-500/20 border-blue-500/40 text-blue-300' : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'}`}
                  >
                    {allShiftSelected ? '✓ ' : ''}Shift {s} ({shiftUsers.length})
                  </button>
                );
              })}
            </div>

            {/* User list grouped by shift */}
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {SHIFTS.map(s => {
                const shiftUsers = usersByShift[s] || [];
                if (shiftUsers.length === 0) return null;
                return (
                  <div key={s}>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5 px-1">Shift {s}</p>
                    <div className="space-y-1">
                      {shiftUsers.map(u => {
                        const checked = selectedEmails.has(u.email);
                        return (
                          <button
                            key={u.email}
                            onClick={() => toggleUser(u.email)}
                            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border transition-all text-left ${checked ? 'bg-blue-500/10 border-blue-500/30' : 'bg-slate-800/40 border-white/5 hover:bg-white/5'}`}
                          >
                            {checked
                              ? <CheckSquare className="w-4 h-4 text-blue-400 flex-shrink-0" />
                              : <Square className="w-4 h-4 text-slate-500 flex-shrink-0" />}
                            <span className="text-white text-sm font-medium">{getUserDisplayName(u)}</span>
                            <span className="text-slate-500 text-xs ml-auto capitalize">{u.assigned_role?.replace('_', ' ') || ''}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          <div className="flex gap-3">
            <Button variant="outline" onClick={handleClose} className="flex-1 border-slate-600 text-slate-300">Cancel</Button>
            <Button
              onClick={() => assignMutation.mutate()}
              disabled={!canSubmit || assignMutation.isPending}
              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
            >
              {assignMutation.isPending
                ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Sending…</>
                : `Assign to ${selectedEmails.size} Member${selectedEmails.size !== 1 ? 's' : ''}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}