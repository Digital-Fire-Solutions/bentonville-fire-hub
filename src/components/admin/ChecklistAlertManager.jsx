import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle, Clock, User, FileText, ChevronDown, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

export default function ChecklistAlertManager({ collapsed, onToggle }) {
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const queryClient = useQueryClient();

  const { data: alerts = [] } = useQuery({
    queryKey: ['checklist-alerts'],
    queryFn: () => base44.entities.ChecklistAlert.list('-created_date')
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list()
  });

  const updateAlertMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.ChecklistAlert.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-alerts']);
      setSelectedAlert(null);
      setResolutionNotes('');
      toast.success('Alert updated');
    }
  });

  const deleteAlertMutation = useMutation({
    mutationFn: (id) => base44.entities.ChecklistAlert.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-alerts']);
      toast.success('Alert dismissed');
    }
  });

  const handleResolve = () => {
    updateAlertMutation.mutate({
      id: selectedAlert.id,
      data: {
        resolution_status: 'resolved',
        resolution_notes: resolutionNotes,
        resolved_by: selectedAlert.assigned_to || 'admin',
        resolved_date: new Date().toISOString()
      }
    });
  };

  const handleAssign = (alertId, userId) => {
    updateAlertMutation.mutate({
      id: alertId,
      data: {
        assigned_to: userId,
        resolution_status: 'in_progress'
      }
    });
  };

  const pendingAlerts = alerts.filter(a => a.resolution_status === 'pending');
  const inProgressAlerts = alerts.filter(a => a.resolution_status === 'in_progress');
  const resolvedAlerts = alerts.filter(a => a.resolution_status === 'resolved');

  const statusColors = {
    fail: 'bg-red-500/20 border-red-500/50 text-red-300',
    needs_attention: 'bg-amber-500/20 border-amber-500/50 text-amber-300'
  };

  const resolutionColors = {
    pending: 'bg-slate-700/30 border-slate-600/50',
    in_progress: 'bg-blue-500/10 border-blue-500/30',
    resolved: 'bg-green-500/10 border-green-500/30'
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full p-5 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-orange-600 rounded-lg flex items-center justify-center shadow-lg">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            {pendingAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {pendingAlerts.length}
              </span>
            )}
          </div>
          <div className="text-left">
            <h3 className="text-white font-semibold">Department Check Alerts</h3>
            <p className="text-slate-400 text-sm">
              {pendingAlerts.length} pending • {inProgressAlerts.length} in progress • {resolvedAlerts.length} resolved
            </p>
          </div>
        </div>
        {collapsed ? <ChevronRight className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      {!collapsed && (
        <div className="p-5 pt-0 space-y-6">
          {/* Pending Alerts */}
          {pendingAlerts.length > 0 && (
            <div>
              <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                Pending ({pendingAlerts.length})
              </h4>
              <div className="space-y-2">
                {pendingAlerts.map(alert => (
                  <motion.div
                    key={alert.id}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`p-4 border rounded-lg ${resolutionColors.pending}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium border ${statusColors[alert.status]}`}>
                            {alert.status === 'fail' ? 'FAILED' : 'NEEDS ATTENTION'}
                          </span>
                          <span className="text-white font-medium">{alert.section_name}</span>
                        </div>
                        <p className="text-white text-sm mb-1">📋 {alert.item_name}</p>
                        {alert.notes && <p className="text-slate-400 text-sm mb-2">💬 {alert.notes}</p>}
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span>👤 {alert.checked_by_name}</span>
                          <span>🔄 {alert.shift}-Shift</span>
                          <span>📅 {format(new Date(alert.created_date), 'MMM d, h:mm a')}</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Select onValueChange={(value) => handleAssign(alert.id, value)}>
                          <SelectTrigger className="w-32 h-8 text-xs bg-slate-700/50 border-slate-600/50">
                            <SelectValue placeholder="Assign to..." />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700">
                            {users.filter(u => u.role === 'admin').map(user => (
                              <SelectItem key={user.email} value={user.email}>{user.full_name || user.email}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-green-500/50 text-green-400 hover:bg-green-500/10"
                          onClick={() => setSelectedAlert(alert)}
                        >
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Resolve
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-slate-500 hover:text-red-400"
                          onClick={() => deleteAlertMutation.mutate(alert.id)}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* In Progress Alerts */}
          {inProgressAlerts.length > 0 && (
            <div>
              <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-400 animate-pulse" />
                In Progress ({inProgressAlerts.length})
              </h4>
              <div className="space-y-2">
                {inProgressAlerts.map(alert => (
                  <div key={alert.id} className={`p-4 border rounded-lg ${resolutionColors.in_progress}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium border ${statusColors[alert.status]}`}>
                            {alert.status === 'fail' ? 'FAILED' : 'NEEDS ATTENTION'}
                          </span>
                          <span className="text-white font-medium">{alert.section_name}</span>
                        </div>
                        <p className="text-white text-sm mb-1">📋 {alert.item_name}</p>
                        {alert.notes && <p className="text-slate-400 text-sm mb-2">💬 {alert.notes}</p>}
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span>👤 {alert.checked_by_name}</span>
                          {alert.assigned_to && <span>👨‍💼 Assigned to: {alert.assigned_to}</span>}
                          <span>📅 {format(new Date(alert.created_date), 'MMM d, h:mm a')}</span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-green-500/50 text-green-400 hover:bg-green-500/10"
                        onClick={() => setSelectedAlert(alert)}
                      >
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Resolve
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Resolved Alerts (Last 5) */}
          {resolvedAlerts.length > 0 && (
            <div>
              <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-400" />
                Recently Resolved
              </h4>
              <div className="space-y-2">
                {resolvedAlerts.slice(0, 5).map(alert => (
                  <div key={alert.id} className={`p-3 border rounded-lg ${resolutionColors.resolved}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-white text-sm font-medium">{alert.section_name} - {alert.item_name}</span>
                        </div>
                        {alert.resolution_notes && <p className="text-green-300 text-xs mb-1">✅ {alert.resolution_notes}</p>}
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span>🔧 {alert.resolved_by}</span>
                          <span>📅 {format(new Date(alert.resolved_date), 'MMM d, h:mm a')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {alerts.length === 0 && (
            <div className="text-center py-8">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
              <p className="text-slate-400">No alerts - all checks passing!</p>
            </div>
          )}
        </div>
      )}

      {/* Resolve Alert Dialog */}
      <Dialog open={!!selectedAlert} onOpenChange={() => setSelectedAlert(null)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Resolve Alert</DialogTitle>
          </DialogHeader>
          {selectedAlert && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                <p className="text-white font-medium mb-1">{selectedAlert.section_name} - {selectedAlert.item_name}</p>
                <p className="text-slate-400 text-sm">Flagged by: {selectedAlert.checked_by_name}</p>
                {selectedAlert.notes && <p className="text-slate-400 text-sm mt-2">Notes: {selectedAlert.notes}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-slate-300 text-sm font-medium">Resolution Notes</label>
                <Textarea
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Describe what action was taken to resolve this issue..."
                  className="bg-slate-800/50 border-slate-700/50 min-h-24"
                />
              </div>
              <Button onClick={handleResolve} disabled={!resolutionNotes} className="w-full bg-gradient-to-r from-green-500 to-emerald-600">
                <CheckCircle className="w-4 h-4 mr-2" />
                Mark as Resolved
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}