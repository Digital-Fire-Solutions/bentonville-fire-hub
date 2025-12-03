import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Plus, Trash2, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import NotificationService from '../notifications/NotificationService';

export default function BulletinBoard({ isAdmin, notificationsEnabled = true }) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newBulletin, setNewBulletin] = useState({ title: '', message: '', priority: 'normal' });
  const queryClient = useQueryClient();

  const { data: bulletins = [] } = useQuery({
    queryKey: ['bulletins'],
    queryFn: () => base44.entities.Bulletin.filter({ is_active: true }, '-created_date')
  });

  const addMutation = useMutation({
    mutationFn: async (data) => {
      const bulletin = await base44.entities.Bulletin.create(data);
      // Send notification to subscribed users
      await NotificationService.sendBulletinNotification(
        data.title,
        data.message,
        data.priority === 'urgent' ? 'urgent' : data.priority === 'important' ? 'high' : 'normal'
      );
      // Send email notifications
      try {
        await base44.functions.invoke('sendEmailNotifications', {
          type: 'bulletin',
          title: data.title,
          message: data.message,
          priority: data.priority
        });
      } catch (err) {
        console.error('Failed to send email notifications:', err);
      }
      return bulletin;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['bulletins']);
      setShowAddModal(false);
      setNewBulletin({ title: '', message: '', priority: 'normal' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Bulletin.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['bulletins'])
  });

  if (!notificationsEnabled) {
    return null;
  }

  const getPriorityStyles = (priority) => {
    switch (priority) {
      case 'urgent':
        return { bg: 'bg-red-500/20 border-red-500/50', icon: AlertCircle, iconColor: 'text-red-400' };
      case 'important':
        return { bg: 'bg-amber-500/20 border-amber-500/50', icon: AlertTriangle, iconColor: 'text-amber-400' };
      default:
        return { bg: 'bg-slate-700/50 border-slate-600/50', icon: Info, iconColor: 'text-blue-400' };
    }
  };

  return (
    <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl border border-slate-700/50 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-amber-400" />
          <h3 className="text-white font-semibold">Bulletin Board</h3>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setShowAddModal(true)} className="bg-amber-600 hover:bg-amber-700 h-8">
            <Plus className="w-4 h-4" />
          </Button>
        )}
      </div>

      {bulletins.length === 0 ? (
        <p className="text-slate-400 text-sm text-center py-4">No announcements</p>
      ) : (
        <div className="space-y-2 max-h-[200px] overflow-y-auto">
          <AnimatePresence>
            {bulletins.map((bulletin) => {
              const styles = getPriorityStyles(bulletin.priority);
              const Icon = styles.icon;
              return (
                <motion.div
                  key={bulletin.id}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`${styles.bg} border rounded-lg p-3`}
                >
                  <div className="flex items-start gap-2">
                    <Icon className={`w-4 h-4 ${styles.iconColor} mt-0.5 flex-shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-white font-medium text-sm">{bulletin.title}</h4>
                        {isAdmin && (
                          <button
                            onClick={() => deleteMutation.mutate(bulletin.id)}
                            className="text-slate-400 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-slate-300 text-sm mt-1">{bulletin.message}</p>
                      <p className="text-slate-500 text-xs mt-1">
                        {format(new Date(bulletin.created_date), 'MMM d, h:mm a')}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-800 border-slate-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Add Announcement</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Title"
              value={newBulletin.title}
              onChange={(e) => setNewBulletin({ ...newBulletin, title: e.target.value })}
              className="bg-slate-700 border-slate-600"
            />
            <Textarea
              placeholder="Message"
              value={newBulletin.message}
              onChange={(e) => setNewBulletin({ ...newBulletin, message: e.target.value })}
              className="bg-slate-700 border-slate-600"
            />
            <Select
              value={newBulletin.priority}
              onValueChange={(value) => setNewBulletin({ ...newBulletin, priority: value })}
            >
              <SelectTrigger className="bg-slate-700 border-slate-600">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="important">Important</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={() => addMutation.mutate(newBulletin)}
              disabled={!newBulletin.title || !newBulletin.message}
              className="w-full bg-amber-600 hover:bg-amber-700"
            >
              Post Announcement
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}