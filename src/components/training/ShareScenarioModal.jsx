import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { Checkbox } from '../ui/checkbox';
import { Users, UserCheck, Share2 } from 'lucide-react';
import { toast } from 'sonner';

export default function ShareScenarioModal({ isOpen, onClose, scenario, scenarioType, currentUser }) {
  const [shareType, setShareType] = useState('shared');
  const [filterType, setFilterType] = useState('ALL');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const queryClient = useQueryClient();

  const isAdmin = currentUser?.role === 'admin';

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list(),
    enabled: isOpen,
    staleTime: 60000
  });

  const { data: preferences = [] } = useQuery({
    queryKey: ['all-preferences'],
    queryFn: () => base44.entities.UserPreferences.list(),
    enabled: isOpen,
    staleTime: 60000
  });

  const shareScenarioMutation = useMutation({
    mutationFn: async ({ title, sharedWith, sharedType }) => {
      const record = await base44.entities.ScenarioRecord.create({
        scenario_type: scenarioType,
        scenario_data: scenario,
        title,
        shared_type: sharedType,
        shared_with: sharedWith,
        owner_email: currentUser.email,
        owner_name: currentUser.full_name
      });

      // Create notifications for each recipient
      await Promise.all(sharedWith.map(email => 
        base44.entities.Notification.create({
          user_email: email,
          type: 'training',
          title: sharedType === 'assigned' ? 'New Training Scenario Assigned' : 'Training Scenario Shared',
          message: `${currentUser.full_name} has ${sharedType === 'assigned' ? 'assigned' : 'shared'} a ${scenarioType.toUpperCase()} scenario with you: ${title}`,
          priority: sharedType === 'assigned' ? 'high' : 'normal'
        })
      ));

      return record;
    },
    onSuccess: () => {
      toast.success('Scenario shared successfully!');
      queryClient.invalidateQueries(['scenario-records']);
      onClose();
    }
  });

  const getFilteredUsers = () => {
    let filtered = allUsers.filter(u => u.email !== currentUser?.email);

    if (filterType === 'ALL') return filtered;

    const prefsMap = {};
    preferences.forEach(p => {
      prefsMap[p.created_by] = p;
    });

    if (filterType === 'A' || filterType === 'B' || filterType === 'C') {
      filtered = filtered.filter(u => prefsMap[u.email]?.shift === filterType);
    } else if (filterType === 'TRT' || filterType === 'Hazmat') {
      filtered = filtered.filter(u => prefsMap[u.email]?.specialty_team === filterType);
    } else if (filterType.startsWith('Station')) {
      // Future: filter by station if needed
    }

    return filtered;
  };

  const filteredUsers = getFilteredUsers();

  const toggleUser = (email) => {
    setSelectedUsers(prev => 
      prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]
    );
  };

  const handleShare = () => {
    if (selectedUsers.length === 0) {
      toast.error('Please select at least one user');
      return;
    }

    const title = scenarioType === 'ems' 
      ? scenario.sceneOverview?.slice(0, 60) 
      : scenarioType === 'fire' 
      ? scenario.dispatch?.slice(0, 60)
      : scenario.dispatch?.slice(0, 60);

    shareScenarioMutation.mutate({
      title: title || 'Training Scenario',
      sharedWith: selectedUsers,
      sharedType: shareType
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl max-h-[80vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="text-white">Share Scenario</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Share Type */}
          {isAdmin && (
            <div>
              <Label className="text-slate-300 mb-2 block">Share Type</Label>
              <div className="flex gap-3">
                <button
                  onClick={() => setShareType('shared')}
                  className={`flex-1 p-3 rounded-lg border-2 transition-all ${
                    shareType === 'shared'
                      ? 'bg-blue-500/20 border-blue-500'
                      : 'bg-slate-800/50 border-slate-700'
                  }`}
                >
                  <Share2 className="w-5 h-5 mx-auto mb-1" />
                  <div className="text-sm font-semibold">Share</div>
                </button>
                <button
                  onClick={() => setShareType('assigned')}
                  className={`flex-1 p-3 rounded-lg border-2 transition-all ${
                    shareType === 'assigned'
                      ? 'bg-red-500/20 border-red-500'
                      : 'bg-slate-800/50 border-slate-700'
                  }`}
                >
                  <UserCheck className="w-5 h-5 mx-auto mb-1" />
                  <div className="text-sm font-semibold">Assign</div>
                </button>
              </div>
            </div>
          )}

          {/* Filters */}
          <div>
            <Label className="text-slate-300 mb-2 block">Filter Users</Label>
            <div className="flex flex-wrap gap-2">
              {['ALL', 'A', 'B', 'C', 'TRT', 'Hazmat'].map(filter => (
                <button
                  key={filter}
                  onClick={() => setFilterType(filter)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    filterType === filter
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {filter === 'ALL' ? 'All Users' : filter}
                </button>
              ))}
            </div>
          </div>

          {/* User List */}
          <div>
            <Label className="text-slate-300 mb-2 block">
              Select Users ({selectedUsers.length} selected)
            </Label>
            <div className="bg-slate-800/50 rounded-lg border border-slate-700/50 max-h-64 overflow-y-auto">
              {filteredUsers.length === 0 ? (
                <p className="text-slate-500 text-sm p-4 text-center">No users found</p>
              ) : (
                filteredUsers.map(user => (
                  <div
                    key={user.email}
                    className="flex items-center gap-3 p-3 hover:bg-slate-700/30 transition-colors border-b border-slate-700/30 last:border-0"
                  >
                    <Checkbox
                      checked={selectedUsers.includes(user.email)}
                      onCheckedChange={() => toggleUser(user.email)}
                    />
                    <div className="flex-1">
                      <div className="text-white text-sm font-medium">{user.full_name}</div>
                      <div className="text-slate-400 text-xs">{user.email}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end pt-4">
            <Button onClick={onClose} variant="outline" className="border-slate-700 text-slate-300">
              Cancel
            </Button>
            <Button
              onClick={handleShare}
              disabled={shareScenarioMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Users className="w-4 h-4 mr-2" />
              {shareType === 'assigned' ? 'Assign' : 'Share'} Scenario
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}