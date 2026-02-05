import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { AlertCircle, UserPlus, Trash2, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import UserSearchSelect from '../ui/UserSearchSelect';
import GlassCard from '../ui/GlassCard';

export default function AlertRecipientManager({ collapsed, onToggle }) {
  const [isCollapsed, setIsCollapsed] = useState(collapsed);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedUserEmail, setSelectedUserEmail] = useState('');
  const queryClient = useQueryClient();

  const { data: recipients = [] } = useQuery({
    queryKey: ['alert-recipients'],
    queryFn: () => base44.entities.AlertRecipient.filter({ is_active: true }, 'user_name')
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list()
  });

  const addRecipientMutation = useMutation({
    mutationFn: async (userEmail) => {
      const user = users.find(u => u.email === userEmail);
      return await base44.entities.AlertRecipient.create({
        user_email: user.email,
        user_name: user.full_name,
        is_active: true
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-recipients'] });
      toast.success('Alert recipient added');
      setShowAddDialog(false);
      setSelectedUserEmail('');
    }
  });

  const removeRecipientMutation = useMutation({
    mutationFn: async (id) => {
      return await base44.entities.AlertRecipient.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-recipients'] });
      toast.success('Alert recipient removed');
    }
  });

  return (
    <div className="bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden shadow-lg">
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="w-full p-4 sm:p-6 flex items-center justify-between hover:bg-white/5 transition-colors border-b border-white/10 bg-gradient-to-r from-red-500/10 to-orange-500/10"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-orange-600 rounded-lg flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <h4 className="text-white font-bold text-base sm:text-lg">Critical Alert Recipients</h4>
            <p className="text-slate-400 text-xs sm:text-sm">Manage who receives apparatus critical alerts</p>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${isCollapsed ? '' : 'rotate-180'}`} />
      </button>

      {!isCollapsed && (
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <p className="text-sm text-slate-400">
              {recipients.length} recipient{recipients.length !== 1 ? 's' : ''} configured
            </p>
            <Button
              onClick={() => setShowAddDialog(true)}
              className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-sm sm:text-base h-9 sm:h-10 w-full sm:w-auto"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Add Recipient
            </Button>
          </div>

          <div className="space-y-2">
            {recipients.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No recipients configured</p>
                <p className="text-xs mt-1">Add users who should receive critical alerts</p>
              </div>
            ) : (
              recipients.map(recipient => (
                <GlassCard key={recipient.id} className="p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-slate-800/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-red-500/20 to-orange-500/20 rounded-full flex items-center justify-center shrink-0">
                      <AlertCircle className="w-5 h-5 text-red-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-white font-semibold text-sm sm:text-base truncate">{recipient.user_name}</p>
                      <p className="text-xs text-slate-400 truncate">{recipient.user_email}</p>
                    </div>
                  </div>
                  <Button
                    onClick={() => removeRecipientMutation.mutate(recipient.id)}
                    variant="ghost"
                    size="icon"
                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10 self-end sm:self-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </GlassCard>
              ))
            )}
          </div>

          {/* Add Recipient Dialog */}
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <AlertCircle className="w-5 h-5 text-red-400" />
                  Add Alert Recipient
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm text-slate-300 block mb-2">Select User</label>
                  <UserSearchSelect
                    users={users}
                    value={selectedUserEmail}
                    onValueChange={setSelectedUserEmail}
                    placeholder="Search for a user..."
                    className="w-full bg-slate-800/50 border-slate-700/50 text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => setShowAddDialog(false)}
                    variant="outline"
                    className="flex-1 text-sm sm:text-base"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => addRecipientMutation.mutate(selectedUserEmail)}
                    disabled={!selectedUserEmail || addRecipientMutation.isPending}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-sm sm:text-base"
                  >
                    Add Recipient
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}