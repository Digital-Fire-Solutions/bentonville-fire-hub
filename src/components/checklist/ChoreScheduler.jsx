import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClipboardList, Plus, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { format, addDays, addWeeks, addMonths } from 'date-fns';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

export default function ChoreScheduler({ stations, currentUser }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const queryClient = useQueryClient();

  const [choreForm, setChoreForm] = useState({
    chore_name: '',
    description: '',
    station: '',
    assigned_to_email: '',
    assigned_to_name: '',
    due_date: '',
    frequency: 'weekly',
    priority: 'normal'
  });

  const { data: chores = [] } = useQuery({
    queryKey: ['chore-assignments'],
    queryFn: () => base44.entities.ChoreAssignment.list('-due_date', 100),
    staleTime: 5 * 60 * 1000
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list()
  });

  const createChoreMutation = useMutation({
    mutationFn: (data) => base44.entities.ChoreAssignment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['chore-assignments']);
      toast.success('Chore assigned');
      setShowCreateModal(false);
      setChoreForm({
        chore_name: '',
        description: '',
        station: '',
        assigned_to_email: '',
        assigned_to_name: '',
        due_date: '',
        frequency: 'weekly',
        priority: 'normal'
      });
    }
  });

  const completechoreMutation = useMutation({
    mutationFn: async ({ choreId, notes }) => {
      const chore = chores.find(c => c.id === choreId);
      await base44.entities.ChoreAssignment.update(choreId, {
        status: 'completed',
        completed_date: new Date().toISOString(),
        completed_by: currentUser.full_name,
        notes
      });
      
      // Auto-create next occurrence based on frequency
      if (chore.frequency !== 'one-time') {
        let nextDueDate = new Date(chore.due_date);
        switch (chore.frequency) {
          case 'daily':
            nextDueDate = addDays(nextDueDate, 1);
            break;
          case 'weekly':
            nextDueDate = addWeeks(nextDueDate, 1);
            break;
          case 'bi-weekly':
            nextDueDate = addWeeks(nextDueDate, 2);
            break;
          case 'monthly':
            nextDueDate = addMonths(nextDueDate, 1);
            break;
          case 'quarterly':
            nextDueDate = addMonths(nextDueDate, 3);
            break;
        }
        
        await base44.entities.ChoreAssignment.create({
          ...chore,
          id: undefined,
          due_date: format(nextDueDate, 'yyyy-MM-dd'),
          status: 'pending',
          completed_date: null,
          completed_by: null,
          notes: null
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['chore-assignments']);
      toast.success('Chore completed and next occurrence scheduled');
    }
  });

  const pendingChores = chores.filter(c => c.status === 'pending' || c.status === 'overdue');
  const myChores = pendingChores.filter(c => c.assigned_to_email === currentUser?.email);
  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">Chore Schedule</h3>
        {isAdmin && (
          <Button size="sm" onClick={() => setShowCreateModal(true)} className="bg-gradient-to-r from-purple-500 to-indigo-600">
            <Plus className="w-4 h-4 mr-2" />
            Assign Chore
          </Button>
        )}
      </div>

      {(isAdmin ? pendingChores : myChores).length === 0 ? (
        <GlassCard className="p-8">
          <p className="text-slate-400 text-center text-sm">No pending chores</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {(isAdmin ? pendingChores : myChores).map(chore => {
            const isOverdue = new Date(chore.due_date) < new Date();
            const station = stations.find(s => s.id === chore.station);
            
            return (
              <GlassCard key={chore.id} className={`p-4 ${isOverdue ? 'border-red-500/30' : ''}`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {chore.priority === 'high' && (
                        <span className="px-2 py-1 rounded text-xs font-medium bg-red-500/20 text-red-400">HIGH</span>
                      )}
                      {isOverdue && (
                        <span className="px-2 py-1 rounded text-xs font-medium bg-red-500/20 text-red-400 animate-pulse">OVERDUE</span>
                      )}
                      <span className="text-xs text-slate-400">Due: {format(new Date(chore.due_date), 'MMM d')}</span>
                      <span className="text-xs text-slate-500 capitalize">• {chore.frequency}</span>
                    </div>
                    <h4 className="text-white font-semibold text-sm sm:text-base">{chore.chore_name}</h4>
                    {chore.description && (
                      <p className="text-slate-400 text-xs sm:text-sm mt-1">{chore.description}</p>
                    )}
                    <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                      <span>{station?.name || 'Unknown Station'}</span>
                      <span>Assigned to: {chore.assigned_to_name}</span>
                    </div>
                  </div>
                  
                  {chore.assigned_to_email === currentUser?.email && (
                    <Button size="sm" className="bg-gradient-to-r from-green-500 to-emerald-600 text-xs" onClick={() => {
                      const notes = prompt('Add completion notes (optional):');
                      completechoreMutation.mutate({
                        choreId: chore.id,
                        notes: notes || ''
                      });
                    }}>
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Complete
                    </Button>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-sm sm:text-base">Assign Chore</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Chore Name</Label>
              <Input value={choreForm.chore_name} onChange={(e) => setChoreForm({ ...choreForm, chore_name: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" placeholder="e.g., Clean kitchen" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description (Optional)</Label>
              <Textarea value={choreForm.description} onChange={(e) => setChoreForm({ ...choreForm, description: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs min-h-[60px]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Station</Label>
                <Select value={choreForm.station} onValueChange={(value) => setChoreForm({ ...choreForm, station: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {stations.map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-xs">Station {station.number}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Due Date</Label>
                <Input type="date" value={choreForm.due_date} onChange={(e) => setChoreForm({ ...choreForm, due_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Assign To</Label>
              <Select value={choreForm.assigned_to_email} onValueChange={(value) => {
                const user = users.find(u => u.email === value);
                setChoreForm({ ...choreForm, assigned_to_email: value, assigned_to_name: user?.full_name || '' });
              }}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9">
                  <SelectValue placeholder="Select employee..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 max-h-60">
                  {users.map(user => (
                    <SelectItem key={user.email} value={user.email} className="text-xs">{user.full_name || user.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Frequency</Label>
                <Select value={choreForm.frequency} onValueChange={(value) => setChoreForm({ ...choreForm, frequency: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="bi-weekly">Bi-Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={choreForm.priority} onValueChange={(value) => setChoreForm({ ...choreForm, priority: value })}>
                  <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={() => createChoreMutation.mutate(choreForm)} disabled={!choreForm.chore_name || !choreForm.station || !choreForm.assigned_to_email || !choreForm.due_date} className="w-full bg-gradient-to-r from-purple-500 to-indigo-600 h-9 text-xs">
              Assign Chore
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}