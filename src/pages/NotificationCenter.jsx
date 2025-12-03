import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  ArrowLeft, Bell, Check, CheckCheck, Trash2, Filter, 
  Cloud, MessageSquare, BookOpen, FileText, Calendar, Info,
  AlertTriangle, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';

const NOTIFICATION_TYPES = {
  weather_alert: { label: 'Weather Alert', icon: Cloud, color: 'text-sky-400', bg: 'bg-sky-500/20' },
  bulletin: { label: 'Bulletin', icon: MessageSquare, color: 'text-amber-400', bg: 'bg-amber-500/20' },
  training: { label: 'Training', icon: BookOpen, color: 'text-emerald-400', bg: 'bg-emerald-500/20' },
  protocol_update: { label: 'Protocol Update', icon: FileText, color: 'text-blue-400', bg: 'bg-blue-500/20' },
  event: { label: 'Event', icon: Calendar, color: 'text-purple-400', bg: 'bg-purple-500/20' },
  system: { label: 'System', icon: Info, color: 'text-slate-400', bg: 'bg-slate-500/20' }
};

const PRIORITY_STYLES = {
  urgent: 'border-l-4 border-l-red-500',
  high: 'border-l-4 border-l-orange-500',
  normal: 'border-l-4 border-l-slate-600',
  low: 'border-l-4 border-l-slate-700'
};

export default function NotificationCenter() {
  const [currentUser, setCurrentUser] = useState(null);
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['all-notifications', currentUser?.email],
    queryFn: () => base44.entities.Notification.filter({ user_email: currentUser.email }, '-created_date'),
    enabled: !!currentUser?.email,
    refetchInterval: 30000
  });

  const markReadMutation = useMutation({
    mutationFn: (id) => base44.entities.Notification.update(id, { is_read: true }),
    onSuccess: () => queryClient.invalidateQueries(['all-notifications'])
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const unread = notifications.filter(n => !n.is_read);
      await Promise.all(unread.map(n => base44.entities.Notification.update(n.id, { is_read: true })));
    },
    onSuccess: () => queryClient.invalidateQueries(['all-notifications'])
  });

  const deleteNotificationMutation = useMutation({
    mutationFn: (id) => base44.entities.Notification.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['all-notifications'])
  });

  const deleteAllReadMutation = useMutation({
    mutationFn: async () => {
      const readNotifications = notifications.filter(n => n.is_read);
      await Promise.all(readNotifications.map(n => base44.entities.Notification.delete(n.id)));
    },
    onSuccess: () => queryClient.invalidateQueries(['all-notifications'])
  });

  const filteredNotifications = notifications.filter(n => {
    const typeMatch = filterType === 'all' || n.type === filterType;
    const statusMatch = filterStatus === 'all' || 
      (filterStatus === 'unread' && !n.is_read) || 
      (filterStatus === 'read' && n.is_read);
    return typeMatch && statusMatch;
  });

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-amber-600 rounded-lg flex items-center justify-center relative">
                  <Bell className="w-7 h-7 text-white" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-medium">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white tracking-tight">Notifications</h1>
                  <p className="text-slate-400 text-sm">{unreadCount} unread</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => markAllReadMutation.mutate()}
                  className="border-slate-600 text-slate-300 hover:bg-slate-700"
                >
                  <CheckCheck className="w-4 h-4 mr-1" />
                  Mark all read
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="max-w-4xl mx-auto px-6 py-4">
        <div className="flex flex-wrap items-center gap-3 bg-slate-800/50 rounded-xl border border-slate-700/50 p-4">
          <Filter className="w-5 h-5 text-slate-400" />
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-40 bg-slate-700 border-slate-600 text-white">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {Object.entries(NOTIFICATION_TYPES).map(([key, { label }]) => (
                <SelectItem key={key} value={key}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32 bg-slate-700 border-slate-600 text-white">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="unread">Unread</SelectItem>
              <SelectItem value="read">Read</SelectItem>
            </SelectContent>
          </Select>
          {notifications.some(n => n.is_read) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => deleteAllReadMutation.mutate()}
              className="ml-auto text-slate-400 hover:text-red-400"
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Clear read
            </Button>
          )}
        </div>
      </div>

      {/* Notifications List */}
      <div className="max-w-4xl mx-auto px-6 pb-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="text-center py-16">
            <Bell className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No notifications</h3>
            <p className="text-slate-400">
              {filterType !== 'all' || filterStatus !== 'all' 
                ? 'Try adjusting your filters' 
                : "You're all caught up!"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {filteredNotifications.map((notification) => {
                const typeConfig = NOTIFICATION_TYPES[notification.type] || NOTIFICATION_TYPES.system;
                const Icon = typeConfig.icon;
                
                return (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className={`bg-slate-800/50 rounded-xl border border-slate-700/50 overflow-hidden ${PRIORITY_STYLES[notification.priority]} ${!notification.is_read ? 'bg-slate-800/80' : ''}`}
                  >
                    <div className="p-4">
                      <div className="flex items-start gap-4">
                        <div className={`w-10 h-10 rounded-lg ${typeConfig.bg} flex items-center justify-center flex-shrink-0`}>
                          <Icon className={`w-5 h-5 ${typeConfig.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className={`font-medium ${notification.is_read ? 'text-slate-300' : 'text-white'}`}>
                                {notification.title}
                              </h4>
                              <span className={`text-xs ${typeConfig.color}`}>{typeConfig.label}</span>
                            </div>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {!notification.is_read && (
                                <button
                                  onClick={() => markReadMutation.mutate(notification.id)}
                                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded"
                                  title="Mark as read"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => deleteNotificationMutation.mutate(notification.id)}
                                className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <p className={`mt-1 text-sm ${notification.is_read ? 'text-slate-500' : 'text-slate-300'}`}>
                            {notification.message}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-xs text-slate-500">
                              {format(new Date(notification.created_date), 'MMM d, h:mm a')}
                            </span>
                            {notification.link && (
                              <Link to={notification.link}>
                                <Button size="sm" variant="ghost" className="text-xs text-slate-400 hover:text-white h-7">
                                  View details →
                                </Button>
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}