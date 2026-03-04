import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Calendar } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';

export default function PathAssignmentModal({ pathId, pathName, isOpen, onClose }) {
  const queryClient = useQueryClient();
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [targetDate, setTargetDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list-admin'],
    queryFn: () => base44.entities.User.list(),
  });

  const { data: existingAssignments = [] } = useQuery({
    queryKey: ['path-assignments', pathId],
    queryFn: () => base44.entities.PathAssignment.filter({ path_id: pathId, is_active: true }),
  });

  const assignMutation = useMutation({
    mutationFn: async (assignments) => {
      return Promise.all(
        assignments.map(a => base44.entities.PathAssignment.create(a))
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['path-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['user-assigned-paths'] });
      toast.success(`Path assigned to ${selectedUsers.length} user(s)`);
      setSelectedUsers([]);
      setTargetDate('');
      onClose();
    }
  });

  const removeMutation = useMutation({
    mutationFn: (assignmentId) => base44.entities.PathAssignment.delete(assignmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['path-assignments'] });
      queryClient.invalidateQueries({ queryKey: ['user-assigned-paths'] });
      toast.success('Assignment removed');
    }
  });

  const filteredUsers = allUsers.filter(u => {
    const search = searchTerm.toLowerCase();
    return (u.full_name?.toLowerCase().includes(search) || u.email?.toLowerCase().includes(search)) &&
      !existingAssignments.some(a => a.user_email === u.email);
  });

  const handleAssign = () => {
    if (selectedUsers.length === 0) {
      toast.error('Select at least one user');
      return;
    }
    const assignments = selectedUsers.map(userEmail => ({
      user_email: userEmail,
      path_id: pathId,
      path_name: pathName,
      assigned_date: new Date().toISOString(),
      target_completion_date: targetDate || null,
      is_active: true
    }));
    assignMutation.mutate(assignments);
  };

  if (!isOpen) return null;

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-slate-300 text-xs">Search Users</Label>
        <Input
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          className="bg-slate-800 border-slate-700 text-white mt-1"
          placeholder="Search by name or email..."
        />
      </div>

      <div>
        <Label className="text-slate-300 text-xs mb-2 block">Target Completion Date (Optional)</Label>
        <Input
          type="date"
          value={targetDate}
          onChange={e => setTargetDate(e.target.value)}
          className="bg-slate-800 border-slate-700 text-white"
        />
      </div>

      <div>
        <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Select Users</p>
        <div className="bg-slate-800/50 rounded-lg max-h-48 overflow-y-auto space-y-1 p-2">
          {filteredUsers.length === 0 ? (
            <p className="text-xs text-slate-500 italic p-2">No unassigned users found</p>
          ) : (
            filteredUsers.map(user => (
              <button
                key={user.email}
                onClick={() => setSelectedUsers(prev => 
                  prev.includes(user.email) 
                    ? prev.filter(e => e !== user.email)
                    : [...prev, user.email]
                )}
                className={`w-full text-left px-3 py-2 rounded text-sm transition-colors ${
                  selectedUsers.includes(user.email)
                    ? 'bg-emerald-600/50 text-white'
                    : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <p className="font-medium">{getUserDisplayName(user)}</p>
                <p className="text-xs opacity-75">{user.email}</p>
              </button>
            ))
          )}
        </div>
      </div>

      <p className="text-xs text-slate-400">{selectedUsers.length} user(s) selected</p>

      <div className="flex gap-2">
        <Button 
          onClick={handleAssign} 
          disabled={selectedUsers.length === 0 || assignMutation.isPending}
          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Plus className="w-4 h-4 mr-1" /> Assign Path
        </Button>
        <Button onClick={onClose} variant="outline" className="flex-1">
          Cancel
        </Button>
      </div>

      {existingAssignments.length > 0 && (
        <div className="border-t border-white/10 pt-4">
          <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Currently Assigned ({existingAssignments.length})</p>
          <div className="space-y-1">
            {existingAssignments.map(assignment => {
              const user = allUsers.find(u => u.email === assignment.user_email);
              return (
                <div key={assignment.id} className="flex items-center justify-between bg-slate-800/40 rounded px-2 py-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-white font-medium">{getUserDisplayName(user || { email: assignment.user_email })}</p>
                    {assignment.target_completion_date && (
                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Target: {new Date(assignment.target_completion_date).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => removeMutation.mutate(assignment.id)}
                    className="text-slate-600 hover:text-red-400 transition-colors flex-shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}