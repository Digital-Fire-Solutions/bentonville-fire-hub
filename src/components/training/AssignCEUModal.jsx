import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';

const TRAINING_TYPES = ['EMS', 'Fire', 'HazMat', 'TRT', 'General', 'Leadership'];

export default function AssignCEUModal({ isOpen, onClose, users, currentUser }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    assigned_to_email: '',
    training_title: '',
    training_type: 'EMS',
    required_hours: '',
    due_date: '',
    notes: '',
  });

  const assignMutation = useMutation({
    mutationFn: async (data) => {
      const targetUser = users.find(u => u.email === data.assigned_to_email);
      // Create assignment record
      const assignment = await base44.entities.CEUAssignment.create({
        ...data,
        assigned_to_name: targetUser ? getUserDisplayName(targetUser) : data.assigned_to_email,
        assigned_by_email: currentUser.email,
        assigned_by_name: getUserDisplayName(currentUser),
        required_hours: parseFloat(data.required_hours) || 0,
        status: 'pending',
      });

      // Send notification to user
      await base44.entities.Notification.create({
        user_email: data.assigned_to_email,
        type: 'training',
        title: 'New CEU Assignment',
        message: `You have been assigned: ${data.training_title} (${data.required_hours} ${data.training_type} hrs)${data.due_date ? ` — due ${new Date(data.due_date + 'T12:00:00').toLocaleDateString()}` : ''}`,
        priority: 'high',
        link: `/Training?tab=ceu&type=${encodeURIComponent(data.training_type)}&assignment=${assignment.id}`,
        related_entity_id: assignment.id,
      });

      return assignment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['ceu-assignments-admin']);
      queryClient.invalidateQueries(['ceu-assignments']);
      toast.success('CEU assignment sent and user notified');
      onClose();
      setForm({ assigned_to_email: '', training_title: '', training_type: 'EMS', required_hours: '', due_date: '', notes: '' });
    }
  });

  const canSubmit = form.assigned_to_email && form.training_title && form.required_hours;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="text-white">Assign CEU Training</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-slate-300">Assign To</Label>
            <Select value={form.assigned_to_email} onValueChange={v => setForm({ ...form, assigned_to_email: v })}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1">
                <SelectValue placeholder="Select member..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {users.filter(u => u.email !== currentUser?.email).map(u => (
                <SelectItem key={u.email} value={u.email} className="text-white">
                  {getUserDisplayName(u)}
                </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-slate-300">Training Title</Label>
            <Input
              value={form.training_title}
              onChange={e => setForm({ ...form, training_title: e.target.value })}
              className="bg-slate-800 border-slate-700 text-white mt-1"
              placeholder="e.g., Annual EMS Refresher"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-slate-300">Training Type</Label>
              <Select value={form.training_type} onValueChange={v => setForm({ ...form, training_type: v })}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {TRAINING_TYPES.map(t => (
                    <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300">Required Hours</Label>
              <Input
                type="number"
                min="0"
                step="0.5"
                value={form.required_hours}
                onChange={e => setForm({ ...form, required_hours: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="e.g., 4"
              />
            </div>
          </div>

          <div>
            <Label className="text-slate-300">Due Date (optional)</Label>
            <Input
              type="date"
              value={form.due_date}
              onChange={e => setForm({ ...form, due_date: e.target.value })}
              className="bg-slate-800 border-slate-700 text-white mt-1"
            />
          </div>

          <div>
            <Label className="text-slate-300">Notes / Instructions</Label>
            <Textarea
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              className="bg-slate-800 border-slate-700 text-white mt-1"
              placeholder="Any specific instructions for the member..."
              rows={3}
            />
          </div>

          <div className="flex gap-3 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1 border-slate-600 text-slate-300">
              Cancel
            </Button>
            <Button
              onClick={() => assignMutation.mutate(form)}
              disabled={!canSubmit || assignMutation.isPending}
              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
            >
              {assignMutation.isPending ? 'Sending...' : 'Assign & Notify'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}