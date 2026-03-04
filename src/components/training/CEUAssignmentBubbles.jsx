import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, CheckCircle2, Clock, Archive, Plus, Filter, X, Award } from 'lucide-react';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import GlassCard from '../ui/GlassCard';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { toast } from 'sonner';
import AssignCEUModal from './AssignCEUModal';

const TYPE_COLORS = {
  EMS: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Fire: 'bg-red-500/20 text-red-300 border-red-500/30',
  HazMat: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  TRT: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  General: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  Leadership: 'bg-green-500/20 text-green-300 border-green-500/30',
};

export default function CEUAssignmentBubbles({ currentUser, allUsers }) {
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDetail, setShowDetail] = useState(null);
  const [filterIncomplete, setFilterIncomplete] = useState(false);
  const queryClient = useQueryClient();

  const { data: assignments = [] } = useQuery({
    queryKey: ['ceu-assignments-bubbles'],
    queryFn: () => base44.entities.CEUAssignment.list('-created_date')
  });

  const { data: settingsList = [] } = useQuery({
    queryKey: ['ceu-settings-bubbles'],
    queryFn: () => base44.entities.CEUSettings.list()
  });

  const categorySetting = settingsList.find(s => s.setting_key === 'categories');
  const categories = categorySetting?.setting_value?.list || [];

  const markCompleteMutation = useMutation({
    mutationFn: (id) => base44.entities.CEUAssignment.update(id, { status: 'banked' }),
    onSuccess: () => {
      queryClient.invalidateQueries(['ceu-assignments-bubbles']);
      setShowDetail(null);
      toast.success('Assignment moved to CEU Bank');
    }
  });

  const deleteAssignmentMutation = useMutation({
    mutationFn: (id) => base44.entities.CEUAssignment.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['ceu-assignments-bubbles'])
  });

  // Group assignments by training title
  const groupedAssignments = useMemo(() => {
    const groups = {};
    assignments.filter(a => a.status !== 'banked').forEach(a => {
      const key = a.training_title;
      if (!groups[key]) {
        groups[key] = { assignment: a, count: 0, completed: 0, users: [] };
      }
      groups[key].count++;
      if (a.status === 'completed') groups[key].completed++;
      groups[key].users.push(a);
    });
    return Object.values(groups);
  }, [assignments]);

  const bankedAssignments = useMemo(() => {
    const groups = {};
    assignments.filter(a => a.status === 'banked').forEach(a => {
      const key = a.training_title;
      if (!groups[key]) {
        groups[key] = { assignment: a, count: 0, completed: 0, users: [] };
      }
      groups[key].count++;
      groups[key].users.push(a);
    });
    return Object.values(groups);
  }, [assignments]);

  const displayedBubbles = filterIncomplete ? groupedAssignments.filter(g => g.completed < g.count) : groupedAssignments;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-semibold">CEU Assignments</h3>
        <div className="flex gap-2">
          <Button size="sm" variant={filterIncomplete ? "default" : "outline"} onClick={() => setFilterIncomplete(!filterIncomplete)} className={filterIncomplete ? "bg-amber-600 hover:bg-amber-700" : ""}>
            <Filter className="w-4 h-4 mr-1" /> Incomplete
          </Button>
          <Button onClick={() => setShowAssignModal(true)} size="sm" className="bg-amber-600 hover:bg-amber-700 text-white">
            <Plus className="w-4 h-4 mr-1" /> New Assignment
          </Button>
        </div>
      </div>

      {displayedBubbles.length === 0 ? (
        <GlassCard padding="p-8">
          <p className="text-center text-slate-400">
            {filterIncomplete ? 'All assignments are complete!' : 'No active assignments. Create one to get started.'}
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {displayedBubbles.map(group => {
            const completionRate = group.count > 0 ? (group.completed / group.count) * 100 : 0;
            const isComplete = completionRate === 100;
            return (
              <button
                key={group.assignment.id}
                onClick={() => setShowDetail(group)}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border border-white/10 bg-slate-800/50 hover:bg-slate-800/80 hover:border-white/20 transition-all cursor-pointer"
              >
                <div className={`w-12 h-12 rounded-full ${isComplete ? 'bg-green-500/20' : 'bg-blue-500/20'} flex items-center justify-center`}>
                  <span className="text-lg font-bold text-white">{group.completed}/{group.count}</span>
                </div>
                <p className="text-white text-center text-sm font-medium line-clamp-2">{group.assignment.training_title}</p>
                <span className={`text-xs px-2 py-0.5 rounded border ${TYPE_COLORS[group.assignment.training_type] || TYPE_COLORS.General}`}>
                  {group.assignment.training_type}
                </span>
                <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${isComplete ? 'bg-green-500' : 'bg-blue-500'}`}
                    style={{ width: `${completionRate}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* CEU Bank */}
      {bankedAssignments.length > 0 && (
        <div className="pt-4 border-t border-white/10">
          <h3 className="text-white font-semibold flex items-center gap-2 mb-3">
            <Archive className="w-4 h-4 text-emerald-400" /> CEU Bank (Reusable)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {bankedAssignments.map(group => (
              <div
                key={group.assignment.id}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/10 transition-all"
              >
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <Archive className="w-5 h-5 text-emerald-400" />
                </div>
                <p className="text-white text-center text-sm font-medium line-clamp-2">{group.assignment.training_title}</p>
                <span className={`text-xs px-2 py-0.5 rounded border ${TYPE_COLORS[group.assignment.training_type] || TYPE_COLORS.General}`}>
                  {group.assignment.training_type}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShowAssignModal(true);
                    // Can pre-fill modal with this assignment details
                  }}
                  className="text-xs text-emerald-400 hover:text-emerald-300"
                >
                  Re-assign
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <Dialog open={!!showDetail} onOpenChange={() => setShowDetail(null)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">{showDetail?.assignment.training_title}</DialogTitle>
          </DialogHeader>
          {showDetail && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-800/60 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-1">Total Assigned</p>
                  <p className="text-3xl font-bold text-white">{showDetail.count}</p>
                </div>
                <div className="bg-slate-800/60 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-1">Completed</p>
                  <p className="text-3xl font-bold text-emerald-400">{showDetail.completed}</p>
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Assignments</p>
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {showDetail.users.map(user => (
                    <div key={user.id} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium">{user.assigned_to_name}</p>
                        <p className="text-xs text-slate-400">{user.assigned_to_email}</p>
                      </div>
                      {user.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  onClick={() => markCompleteMutation.mutate(showDetail.assignment.id)}
                  disabled={showDetail.completed === 0}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                >
                  <Archive className="w-4 h-4 mr-2" /> Mark Complete & Bank
                </Button>
                <Button
                  variant="outline"
                  onClick={() => deleteAssignmentMutation.mutate(showDetail.assignment.id)}
                  className="flex-1 border-red-500/40 text-red-400 hover:bg-red-500/10"
                >
                  <X className="w-4 h-4" /> Delete
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showAssignModal} onOpenChange={setShowAssignModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-white">New CEU Assignment</DialogTitle>
          </DialogHeader>
          <AssignCEUModal
            isOpen={showAssignModal}
            onClose={() => setShowAssignModal(false)}
            users={allUsers}
            currentUser={currentUser}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}