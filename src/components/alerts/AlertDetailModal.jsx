import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { User, Clock, FileText, Image as ImageIcon } from 'lucide-react';

export default function AlertDetailModal({ alert, users, onClose, onUpdate }) {
  const [resolutionNotes, setResolutionNotes] = useState(alert.resolution_notes || '');
  const [assignedTo, setAssignedTo] = useState(alert.assigned_to || '');
  const [status, setStatus] = useState(alert.resolution_status);

  const handleSave = () => {
    onUpdate({
      assigned_to: assignedTo,
      resolution_status: status,
      resolution_notes: resolutionNotes,
      resolved_by: status === 'resolved' ? users.find(u => u.email === assignedTo)?.email : alert.resolved_by,
      resolved_date: status === 'resolved' && !alert.resolved_date ? new Date().toISOString() : alert.resolved_date
    });
    onClose();
  };

  const adminUsers = users.filter(u => u.role === 'admin');

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="text-2xl">Alert Details</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Alert Info */}
          <div className="space-y-3">
            <div>
              <label className="text-sm text-slate-400">Item</label>
              <p className="text-white text-lg font-semibold">{alert.item_name}</p>
            </div>

            <div>
              <label className="text-sm text-slate-400">Section</label>
              <p className="text-white">{alert.section_name}</p>
            </div>

            <div className="flex items-center gap-3">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                alert.status === 'fail'
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                  : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}>
                {alert.status.toUpperCase()}
              </span>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                alert.resolution_status === 'pending'
                  ? 'bg-red-500/20 text-red-400'
                  : alert.resolution_status === 'in_progress'
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-green-500/20 text-green-400'
              }`}>
                {alert.resolution_status.replace('_', ' ').toUpperCase()}
              </span>
            </div>
          </div>

          {/* Reporter Info */}
          <div className="bg-slate-800/50 rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2 text-slate-300">
              <User className="w-4 h-4" />
              <span className="text-sm">Reported by <strong>{alert.checked_by_name}</strong></span>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <Clock className="w-4 h-4" />
              <span className="text-sm">{format(new Date(alert.created_date), 'MMM d, yyyy h:mm a')}</span>
            </div>
            {alert.shift && (
              <div className="text-sm text-slate-300">
                Shift: <strong>{alert.shift}</strong>
              </div>
            )}
          </div>

          {/* Notes */}
          {alert.notes && (
            <div>
              <label className="text-sm text-slate-400 mb-2 block flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Reporter Notes
              </label>
              <div className="bg-slate-800/50 rounded-lg p-4 text-slate-300 text-sm border border-slate-700">
                {alert.notes}
              </div>
            </div>
          )}

          {/* File Attachments (if any exist in the log) */}
          <div className="border-t border-slate-700 pt-4">
            <h4 className="text-sm font-semibold text-slate-400 mb-3">Management</h4>
            
            {/* Assign To */}
            <div className="mb-4">
              <label className="text-sm text-slate-400 mb-2 block">Assign To</label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger className="bg-slate-800 border-slate-700">
                  <SelectValue placeholder="Select personnel" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={null}>Unassigned</SelectItem>
                  {adminUsers.map(user => (
                    <SelectItem key={user.email} value={user.email}>
                      {user.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Status */}
            <div className="mb-4">
              <label className="text-sm text-slate-400 mb-2 block">Status</label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="bg-slate-800 border-slate-700">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Resolution Notes */}
            <div>
              <label className="text-sm text-slate-400 mb-2 block">Resolution Notes</label>
              <Textarea
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                placeholder="Add notes about actions taken, repairs made, etc..."
                className="bg-slate-800 border-slate-700 min-h-[100px]"
              />
            </div>
          </div>

          {/* Resolved Info */}
          {alert.resolved_by && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
              <p className="text-sm text-green-400">
                Resolved by <strong>{users.find(u => u.email === alert.resolved_by)?.full_name || alert.resolved_by}</strong>
                {alert.resolved_date && ` on ${format(new Date(alert.resolved_date), 'MMM d, yyyy')}`}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <Button onClick={onClose} variant="outline" className="flex-1 border-slate-700">
              Cancel
            </Button>
            <Button onClick={handleSave} className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600">
              Save Changes
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}