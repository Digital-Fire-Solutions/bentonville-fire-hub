import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { AlertCircle, UserPlus, Trash2, ChevronDown, Bell, Shield, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import UserSearchSelect from '../ui/UserSearchSelect';
import GlassCard from '../ui/GlassCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

export default function AlertRecipientManager({ collapsed, onToggle }) {
  const [isCollapsed, setIsCollapsed] = useState(collapsed);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedUserEmail, setSelectedUserEmail] = useState('');
  const queryClient = useQueryClient();

  const { data: recipients = [] } = useQuery({
    queryKey: ['alert-recipients'],
    queryFn: () => base44.entities.AlertRecipient.filter({ is_active: true }, 'user_name')
  });

  const { data: narcoticsRecipients = [] } = useQuery({
    queryKey: ['narcotics-notification-users'],
    queryFn: () => base44.entities.NarcoticsNotificationUser.filter({ is_active: true })
  });

  const { data: narcoticsAlerts = [] } = useQuery({
    queryKey: ['narcotics-alerts'],
    queryFn: () => base44.entities.NarcoticsAlert.filter({ is_resolved: false }, '-created_date', 50)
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

  const createNarcoticsRecipientMutation = useMutation({
    mutationFn: (userEmail) => {
      const user = users.find(u => u.email === userEmail);
      return base44.entities.NarcoticsNotificationUser.create({
        user_email: user.email,
        user_name: user.full_name,
        notification_types: ['all'],
        is_active: true
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['narcotics-notification-users'] });
      toast.success('Narcotics alert recipient added');
      setShowAddDialog(false);
      setSelectedUserEmail('');
    }
  });

  const deleteNarcoticsRecipientMutation = useMutation({
    mutationFn: (id) => base44.entities.NarcoticsNotificationUser.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-notification-users']);
      toast.success('User removed from narcotics notifications');
    }
  });

  const resolveNarcoticsAlertMutation = useMutation({
    mutationFn: (id) => base44.entities.NarcoticsAlert.update(id, { is_resolved: true }),
    onSuccess: () => {
      queryClient.invalidateQueries(['narcotics-alerts']);
      toast.success('Alert resolved');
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
        <div className="p-4 sm:p-6">
          <Tabs defaultValue="apparatus" className="space-y-4">
            <TabsList className="bg-slate-900/40 p-1 grid grid-cols-2">
              <TabsTrigger value="apparatus" className="flex items-center gap-2 text-xs sm:text-sm">
                <Truck className="w-4 h-4" />
                Apparatus Alerts
              </TabsTrigger>
              <TabsTrigger value="narcotics" className="flex items-center gap-2 text-xs sm:text-sm">
                <Shield className="w-4 h-4" />
                Narcotics Alerts
                {narcoticsAlerts.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px]">
                    {narcoticsAlerts.length}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="apparatus" className="space-y-4">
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
                    <p className="text-xs mt-1">Add users who should receive apparatus alerts</p>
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
            </TabsContent>

            <TabsContent value="narcotics" className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                <p className="text-sm text-slate-400">
                  {narcoticsRecipients.length} recipient{narcoticsRecipients.length !== 1 ? 's' : ''} configured
                </p>
                <Button
                  onClick={() => setShowAddDialog(true)}
                  className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-sm sm:text-base h-9 sm:h-10 w-full sm:w-auto"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Recipient
                </Button>
              </div>

              <div className="space-y-2">
                {narcoticsRecipients.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <Shield className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No recipients configured</p>
                    <p className="text-xs mt-1">Add users who should receive narcotics alerts</p>
                  </div>
                ) : (
                  narcoticsRecipients.map(recipient => (
                    <GlassCard key={recipient.id} className="p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-slate-800/50">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-full flex items-center justify-center shrink-0">
                          <Shield className="w-5 h-5 text-purple-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-white font-semibold text-sm sm:text-base truncate">{recipient.user_name}</p>
                          <p className="text-xs text-slate-400 truncate">{recipient.user_email}</p>
                        </div>
                      </div>
                      <Button
                        onClick={() => deleteNarcoticsRecipientMutation.mutate(recipient.id)}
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

              {narcoticsAlerts.length > 0 && (
                <div className="mt-6 space-y-2">
                  <h4 className="font-semibold text-white text-sm">Active Narcotics Alerts</h4>
                  {narcoticsAlerts.map(alert => (
                    <div key={alert.id} className="p-3 sm:p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Bell className="w-4 h-4 text-red-400 shrink-0" />
                            <span className="font-semibold text-white text-sm capitalize">{alert.alert_type?.replace('_', ' ')}</span>
                          </div>
                          <p className="text-sm text-slate-300 mt-1 truncate">{alert.medication_name}</p>
                          <p className="text-xs text-slate-400 mt-1">{alert.message}</p>
                          {alert.current_quantity !== undefined && (
                            <p className="text-xs text-red-300 mt-1">Current: {alert.current_quantity} units</p>
                          )}
                          <p className="text-xs text-slate-500 mt-2">
                            {format(new Date(alert.created_date), 'MMM d, h:mm a')}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => resolveNarcoticsAlertMutation.mutate(alert.id)}
                          className="bg-green-600 hover:bg-green-700 shrink-0 text-xs h-8"
                        >
                          Resolve
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>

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
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    onClick={() => addRecipientMutation.mutate(selectedUserEmail)}
                    disabled={!selectedUserEmail || addRecipientMutation.isPending}
                    className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-xs sm:text-sm"
                  >
                    <Truck className="w-3 h-3 mr-1" />
                    Apparatus
                  </Button>
                  <Button
                    onClick={() => createNarcoticsRecipientMutation.mutate(selectedUserEmail)}
                    disabled={!selectedUserEmail || createNarcoticsRecipientMutation.isPending}
                    className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-xs sm:text-sm"
                  >
                    <Shield className="w-3 h-3 mr-1" />
                    Narcotics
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