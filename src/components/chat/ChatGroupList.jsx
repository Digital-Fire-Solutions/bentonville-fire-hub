import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Settings, Eye, EyeOff, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ChatGroupList({ 
  groups, 
  hiddenGroups, 
  preferences, 
  currentUser, 
  messages, 
  chatStatuses,
  onSelectGroup 
}) {
  const [showSettings, setShowSettings] = useState(false);
  const queryClient = useQueryClient();

  const updatePreferencesMutation = useMutation({
    mutationFn: (data) => base44.entities.UserPreferences.update(preferences.id, data),
    onSuccess: () => queryClient.invalidateQueries(['user-preferences-chat'])
  });

  const toggleGroupVisibility = (groupId) => {
    const newHidden = hiddenGroups.includes(groupId)
      ? hiddenGroups.filter(id => id !== groupId)
      : [...hiddenGroups, groupId];
    updatePreferencesMutation.mutate({ hidden_chat_groups: newHidden });
  };

  const getUnreadCount = (groupId) => {
    const status = chatStatuses.find(s => s.group_id === groupId && s.user_email === currentUser?.email);
    const lastRead = status?.last_read_date ? new Date(status.last_read_date) : new Date(0);
    return messages.filter(m => m.group_id === groupId && new Date(m.created_date) > lastRead).length;
  };

  const getLastMessage = (groupId) => {
    const groupMessages = messages.filter(m => m.group_id === groupId);
    return groupMessages[0];
  };

  const visibleGroups = groups.filter(g => !hiddenGroups.includes(g.id));

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-slate-900/50">
        <h3 className="text-white font-semibold">Messages</h3>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className={`p-2 rounded-lg transition-colors ${showSettings ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Settings Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-b border-slate-700 overflow-hidden"
          >
            <div className="p-3 bg-slate-900/30">
              <p className="text-xs text-slate-400 mb-2">Toggle group visibility</p>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {groups.map(group => (
                  <button
                    key={group.id}
                    onClick={() => toggleGroupVisibility(group.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-700/50 transition-colors"
                  >
                    <span className="text-sm text-slate-300">{group.name}</span>
                    {hiddenGroups.includes(group.id) ? (
                      <EyeOff className="w-4 h-4 text-slate-500" />
                    ) : (
                      <Eye className="w-4 h-4 text-emerald-400" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Group List */}
      <div className="flex-1 overflow-y-auto">
        {visibleGroups.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center">
            <EyeOff className="w-10 h-10 text-slate-500 mb-3" />
            <p className="text-slate-400 text-sm">All groups are hidden.</p>
            <p className="text-slate-500 text-xs mt-1">Click settings to show groups.</p>
          </div>
        ) : (
          visibleGroups.map(group => {
            const unread = getUnreadCount(group.id);
            const lastMessage = getLastMessage(group.id);
            
            return (
              <button
                key={group.id}
                onClick={() => onSelectGroup(group)}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-700/50 transition-colors border-b border-slate-700/50"
              >
                <div className="w-10 h-10 rounded-full bg-blue-600/20 flex items-center justify-center flex-shrink-0">
                  <MessageCircle className="w-5 h-5 text-blue-400" />
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-white font-medium text-sm">{group.name}</span>
                    {unread > 0 && (
                      <span className="w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </div>
                  {lastMessage && (
                    <p className="text-slate-400 text-xs truncate mt-0.5">
                      <span className="font-medium">{lastMessage.sender_name.split(' ')[0]}:</span> {lastMessage.content}
                    </p>
                  )}
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}