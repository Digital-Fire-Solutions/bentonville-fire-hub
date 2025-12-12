import React, { useState, useCallback } from 'react';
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
import { useTheme } from '../theme/ThemeDecorations';

const BulletinBoard = React.memo(function BulletinBoard({ isAdmin, notificationsEnabled = true }) {
  const { decorations, isHoliday } = useTheme();
  const [showAddModal, setShowAddModal] = useState(false);
  const [newBulletin, setNewBulletin] = useState({ title: '', message: '', priority: 'normal' });
  const queryClient = useQueryClient();

  const { data: bulletins = [] } = useQuery({
    queryKey: ['bulletins'],
    queryFn: () => base44.entities.Bulletin.filter({ is_active: true }, '-created_date'),
    staleTime: 5 * 60 * 1000,
    cacheTime: 15 * 60 * 1000
  });

  const addMutation = useMutation({
    mutationFn: async (data) => {
      const bulletin = await base44.entities.Bulletin.create(data);
      
      // Send notifications in background (non-blocking)
      NotificationService.sendBulletinNotification(
        data.title,
        data.message,
        data.priority === 'urgent' ? 'urgent' : data.priority === 'important' ? 'high' : 'normal'
      ).catch(err => console.error('Failed to send notifications:', err));
      
      base44.functions.invoke('sendEmailNotifications', {
        type: 'bulletin',
        title: data.title,
        message: data.message,
        priority: data.priority
      }).catch(err => console.error('Failed to send email notifications:', err));
      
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

  const getPriorityStyles = useCallback((priority) => {
    switch (priority) {
      case 'urgent':
        return { bg: 'bg-red-500/20 border-red-500/50', icon: AlertCircle, iconColor: 'text-red-400' };
      case 'important':
        return { bg: 'bg-amber-500/20 border-amber-500/50', icon: AlertTriangle, iconColor: 'text-amber-400' };
      default:
        return { bg: 'bg-slate-700/50 border-slate-600/50', icon: Info, iconColor: 'text-blue-400' };
    }
  }, []);

  if (!notificationsEnabled) {
    return null;
  }

  return (
    <div className={`relative overflow-hidden backdrop-blur-xl rounded-2xl border shadow-2xl shadow-black/20 ${isHoliday ? `${decorations.borderAccent} bg-gradient-to-br ${decorations.cardBg}` : 'bg-slate-900/40 border-white/10'}`} style={{ zIndex: 1 }}>
      {/* Subtle gradient accent */}
      <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${isHoliday ? decorations.primaryColor : 'from-amber-500/50 via-orange-500/50 to-amber-500/50'}`} />
      {isHoliday && (
        <>
          <span className="absolute top-2 right-2 text-lg opacity-50">{decorations.particles?.[0]}</span>
          <span className="absolute bottom-2 left-2 text-lg opacity-50">{decorations.particles?.[1]}</span>
        </>
      )}
      
      <div className="p-4 md:p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-amber-500/30 rounded-lg blur-md" />
              <div className="relative w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500/30 to-orange-500/20 border border-amber-500/30 flex items-center justify-center">
                <MessageSquare className="w-4.5 h-4.5 text-amber-400" />
              </div>
            </div>
            <div>
              <h3 className="text-white font-semibold tracking-tight">Bulletin Board</h3>
              <p className="text-slate-500 text-xs">{bulletins.length} announcement{bulletins.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          {isAdmin && (
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowAddModal(true)} 
              className={`h-9 w-9 flex items-center justify-center rounded-xl bg-gradient-to-br ${isHoliday ? decorations.primaryColor : 'from-amber-500 to-orange-600'} hover:opacity-90 shadow-lg ${decorations.buttonGlow || 'shadow-amber-500/25'} transition-all duration-300`}
            >
              <Plus className="w-4 h-4 text-white" />
            </motion.button>
          )}
        </div>

        {bulletins.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center">
              <MessageSquare className="w-6 h-6 text-slate-600" />
            </div>
            <p className="text-slate-500 text-sm">No announcements</p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[200px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent pr-1">
            <AnimatePresence>
              {bulletins.map((bulletin, index) => {
                const styles = getPriorityStyles(bulletin.priority);
                const Icon = styles.icon;
                return (
                  <motion.div
                    key={bulletin.id}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: index * 0.05 }}
                    className={`relative overflow-hidden ${styles.bg} border rounded-xl p-3.5 group hover:border-opacity-70 transition-all duration-300`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-lg ${bulletin.priority === 'urgent' ? 'bg-red-500/20' : bulletin.priority === 'important' ? 'bg-amber-500/20' : 'bg-blue-500/20'} flex items-center justify-center flex-shrink-0`}>
                        <Icon className={`w-4 h-4 ${styles.iconColor}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-white font-medium text-sm leading-tight">{bulletin.title}</h4>
                          {isAdmin && (
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => deleteMutation.mutate(bulletin.id)}
                              className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-all duration-200"
                            >
                              <Trash2 className="w-4 h-4" />
                            </motion.button>
                          )}
                        </div>
                        <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">{bulletin.message}</p>
                        <p className="text-slate-600 text-xs mt-2 font-medium">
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
      </div>

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md shadow-2xl !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 !z-[100]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Add Announcement</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <Input
              placeholder="Title"
              value={newBulletin.title}
              onChange={(e) => setNewBulletin({ ...newBulletin, title: e.target.value })}
              className="bg-slate-800/50 border-slate-700/50 focus:border-amber-500/50 focus:ring-amber-500/20 transition-all"
            />
            <Textarea
              placeholder="Message"
              value={newBulletin.message}
              onChange={(e) => setNewBulletin({ ...newBulletin, message: e.target.value })}
              className="bg-slate-800/50 border-slate-700/50 focus:border-amber-500/50 focus:ring-amber-500/20 transition-all min-h-[100px]"
            />
            <Select
              value={newBulletin.priority}
              onValueChange={(value) => setNewBulletin({ ...newBulletin, priority: value })}
            >
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="important">Important</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={() => addMutation.mutate(newBulletin)}
              disabled={!newBulletin.title || !newBulletin.message}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 shadow-lg shadow-amber-500/25 font-semibold transition-all duration-300"
            >
              Post Announcement
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
});

export default BulletinBoard;