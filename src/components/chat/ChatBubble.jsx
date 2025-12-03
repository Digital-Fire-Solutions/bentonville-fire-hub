import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ChatGroupList from './ChatGroupList';
import ChatWindow from './ChatWindow';

export default function ChatBubble() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences-chat', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const { data: chatStatuses = [] } = useQuery({
    queryKey: ['chat-statuses', currentUser?.email],
    queryFn: () => base44.entities.UserChatStatus.filter({ user_email: currentUser?.email }),
    enabled: !!currentUser?.email
  });

  const shift = preferences?.shift;
  const hiddenGroups = preferences?.hidden_chat_groups || [];

  const getGroupsForShift = (shift) => {
    if (!shift) return [];
    const stations = ['Station 1', 'Station 2', 'Station 3', 'Station 4', 'Station 5', 'Station 6', 'Station 7'];
    const groups = stations.map(station => ({
      id: `${shift}-${station}`,
      name: station,
      shift: shift
    }));
    groups.push({
      id: `${shift}-Shift`,
      name: `${shift}-Shift`,
      shift: shift
    });
    return groups;
  };

  const groups = getGroupsForShift(shift);
  const visibleGroups = groups.filter(g => !hiddenGroups.includes(g.id));



  // Hide chat bubble on protocol pages where Jarvis is shown
  const protocolPaths = ['/EMSProtocols', '/FireSOGs', '/ProtocolSection', '/SectionSubcategories', '/PediatricReference'];
  const isOnProtocolPage = protocolPaths.some(path => location.pathname.includes(path));

  if (!currentUser) return null;

  // Don't render on protocol pages
  if (isOnProtocolPage) return null;

  return (
    <>
      {/* Chat Bubble Button */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-blue-600 hover:bg-blue-700 rounded-full shadow-lg flex items-center justify-center transition-colors"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {isOpen ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <MessageCircle className="w-6 h-6 text-white" />
        )}

      </motion.button>

      {/* Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 right-6 z-50 w-80 sm:w-96 h-[500px] bg-slate-800 rounded-xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col"
          >
            {!shift ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <MessageCircle className="w-12 h-12 text-slate-500 mb-4" />
                <h3 className="text-white font-semibold mb-2">No Shift Selected</h3>
                <p className="text-slate-400 text-sm">Please select your shift in Settings to access the messaging center.</p>
              </div>
            ) : selectedGroup ? (
              <ChatWindow
                group={selectedGroup}
                currentUser={currentUser}
                preferences={preferences}
                onBack={() => {
                  setSelectedGroup(null);
                }}
              />
            ) : (
              <ChatGroupList
                groups={groups}
                hiddenGroups={hiddenGroups}
                preferences={preferences}
                currentUser={currentUser}
                messages={[]}
                chatStatuses={chatStatuses}
                onSelectGroup={(group) => {
                  setSelectedGroup(group);
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}