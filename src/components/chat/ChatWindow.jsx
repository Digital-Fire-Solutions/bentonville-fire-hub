import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Send, Loader2 } from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { motion } from 'framer-motion';

export default function ChatWindow({ group, currentUser, preferences, allPreferences = [], onBack }) {
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef(null);
  const queryClient = useQueryClient();

  // Fetch messages for this group
  const { data: allMessages = [], isLoading } = useQuery({
    queryKey: ['messages', group.id],
    queryFn: () => base44.entities.Message.filter({ group_id: group.id }, '-created_date', 100),
    refetchInterval: 2000
  });

  // Filter to last 48 hours
  const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const messages = allMessages
    .filter(m => new Date(m.created_date) > fortyEightHoursAgo)
    .reverse();

  // Update last read status
  const updateStatusMutation = useMutation({
    mutationFn: async () => {
      const existingStatus = await base44.entities.UserChatStatus.filter({
        user_email: currentUser.email,
        group_id: group.id
      });
      
      if (existingStatus.length > 0) {
        return base44.entities.UserChatStatus.update(existingStatus[0].id, {
          last_read_date: new Date().toISOString()
        });
      } else {
        return base44.entities.UserChatStatus.create({
          user_email: currentUser.email,
          group_id: group.id,
          last_read_date: new Date().toISOString()
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['chat-statuses']);
      queryClient.invalidateQueries(['all-messages-for-badge']);
    }
  });

  // Mark as read immediately when opening the chat
  useEffect(() => {
    // Small delay to ensure the component is mounted
    const timer = setTimeout(() => {
      updateStatusMutation.mutate();
    }, 100);
    
    return () => clearTimeout(timer);
  }, [group.id]);

  // Scroll to bottom on new messages and update read status
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    
    // Mark as read when new messages arrive
    if (messages.length > 0) {
      const timer = setTimeout(() => {
        updateStatusMutation.mutate();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [messages.length]);

  // Send message mutation
  const displayName = preferences?.chat_display_name || currentUser.full_name || currentUser.email;

  const sendMessageMutation = useMutation({
    mutationFn: (content) => base44.entities.Message.create({
      content,
      sender_email: currentUser.email,
      sender_name: displayName,
      group_id: group.id
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['messages', group.id]);
      queryClient.invalidateQueries(['all-messages-for-badge']);
      setMessage('');
    }
  });

  const handleSend = () => {
    if (!message.trim()) return;
    sendMessageMutation.mutate(message.trim());
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatMessageTime = (date) => {
    const d = new Date(date);
    if (isToday(d)) {
      return format(d, 'h:mm a');
    } else if (isYesterday(d)) {
      return `Yesterday ${format(d, 'h:mm a')}`;
    }
    return format(d, 'MMM d, h:mm a');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-700 bg-slate-900/50">
        <button
          onClick={onBack}
          className="p-1 hover:bg-slate-700 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-slate-400" />
        </button>
        <div>
          <h3 className="text-white font-semibold">{group.name}</h3>
          <p className="text-slate-400 text-xs">
            {group.isSpecialtyTeam ? 'Specialty Team' : `${group.shift}-Shift`}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <p className="text-slate-400 text-sm">No messages yet</p>
            <p className="text-slate-500 text-xs mt-1">Be the first to send a message!</p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isOwn = msg.sender_email === currentUser.email;
            const showSender = !isOwn && (index === 0 || messages[index - 1]?.sender_email !== msg.sender_email);
            const senderPrefs = allPreferences.find(p => p.created_by === msg.sender_email);
            const senderPicture = senderPrefs?.profile_picture;
            
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex gap-2 max-w-[85%] ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                  {!isOwn && showSender && (
                    <div className="flex-shrink-0 mt-4">
                      {senderPicture ? (
                        <img src={senderPicture} alt="" className="w-8 h-8 rounded-full object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-500 to-slate-600 flex items-center justify-center text-xs font-bold text-white">
                          {msg.sender_name?.[0]?.toUpperCase() || '?'}
                        </div>
                      )}
                    </div>
                  )}
                  {!isOwn && !showSender && <div className="w-8 flex-shrink-0" />}
                  <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                    {showSender && (
                      <span className="text-xs text-slate-400 mb-1 px-1">{msg.sender_name}</span>
                    )}
                    <div
                      className={`px-3 py-2 rounded-2xl ${
                        isOwn
                          ? 'bg-blue-600 text-white rounded-br-md'
                          : 'bg-slate-700 text-white rounded-bl-md'
                      }`}
                    >
                      <p className="text-sm break-words">{msg.content}</p>
                    </div>
                    <span className="text-xs text-slate-500 mt-1 px-1">
                      {formatMessageTime(msg.created_date)}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-700 bg-slate-900/30">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type a message..."
            className="flex-1 bg-slate-700 border border-slate-600 rounded-full px-4 py-2 text-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={handleSend}
            disabled={!message.trim() || sendMessageMutation.isPending}
            className="w-10 h-10 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 disabled:cursor-not-allowed rounded-full flex items-center justify-center transition-colors"
          >
            {sendMessageMutation.isPending ? (
              <Loader2 className="w-4 h-4 text-white animate-spin" />
            ) : (
              <Send className="w-4 h-4 text-white" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}