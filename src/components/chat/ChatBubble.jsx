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

  const { data: allPreferences = [] } = useQuery({
    queryKey: ['all-user-preferences'],
    queryFn: () => base44.entities.UserPreferences.list(),
    enabled: !!currentUser?.email
  });

  const { data: chatStatuses = [] } = useQuery({
    queryKey: ['chat-statuses', currentUser?.email],
    queryFn: () => base44.entities.UserChatStatus.filter({ user_email: currentUser?.email }),
    enabled: !!currentUser?.email
  });

  const shift = preferences?.shift;
  const specialtyTeam = preferences?.specialty_team;

  // Fetch all messages for unread badge calculation
  const { data: allMessages = [] } = useQuery({
    queryKey: ['all-messages-for-badge', shift, specialtyTeam],
    queryFn: async () => {
      if (!shift) return [];
      const groups = getGroupsForShift(shift, specialtyTeam);
      const groupIds = groups.map((g) => g.id);
      const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);

      // Fetch messages for all groups
      const allMsgs = await base44.entities.Message.filter({}, '-created_date', 200);
      return allMsgs.filter((m) =>
      groupIds.includes(m.group_id) &&
      new Date(m.created_date) > fortyEightHoursAgo
      );
    },
    enabled: !!shift,
    refetchInterval: 5000
  });
  const hiddenGroups = preferences?.hidden_chat_groups || [];

  const getGroupsForShift = (shift, specialtyTeam) => {
    if (!shift) return [];
    const stations = ['Station 1', 'Station 2', 'Station 3', 'Station 4', 'Station 5', 'Station 6', 'Station 7'];
    const groups = stations.map((station) => ({
      id: `${shift}-${station}`,
      name: station,
      shift: shift
    }));
    groups.push({
      id: `${shift}-Shift`,
      name: `${shift}-Shift`,
      shift: shift
    });
    
    // Add specialty team chat if user is part of a specialty team
    if (specialtyTeam) {
      groups.push({
        id: `Team-${specialtyTeam}`,
        name: `${specialtyTeam} Team`,
        shift: 'Team',
        isSpecialtyTeam: true
      });
    }
    
    return groups;
  };

  const groups = getGroupsForShift(shift, specialtyTeam);
  const visibleGroups = groups.filter((g) => !hiddenGroups.includes(g.id));

  // Calculate total unread count
  const getTotalUnreadCount = () => {
    if (!shift || !currentUser) return 0;
    let count = 0;
    for (const group of visibleGroups) {
      const status = chatStatuses.find((s) => s.group_id === group.id);
      const lastRead = status?.last_read_date ? new Date(status.last_read_date) : new Date(0);
      const unreadMessages = allMessages.filter((m) =>
      m.group_id === group.id &&
      new Date(m.created_date) > lastRead &&
      m.sender_email !== currentUser.email
      );
      count += unreadMessages.length;
    }
    return count;
  };

  const totalUnread = getTotalUnreadCount();

  if (!currentUser) return null;

  return (
    <>
      {/* Chat Bubble Button */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)} 
        className="bg-blue-600 rounded-full fixed bottom-20 right-2 md:bottom-6 md:right-6 z-[9999] w-12 h-12 md:w-14 md:h-14 hover:bg-blue-700 shadow-lg flex items-center justify-center transition-colors relative"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}>
        {isOpen ? <X className="w-5 h-5 md:w-6 md:h-6 text-white" /> : <MessageCircle className="w-5 h-5 md:w-6 md:h-6 text-white" />}
        {totalUnread > 0 && !isOpen && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
            {totalUnread > 9 ? '9+' : totalUnread}
          </span>
        )}
      </motion.button>

      {/* Chat Panel */}
      <AnimatePresence>
        {isOpen &&
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          className="fixed bottom-[140px] md:bottom-24 right-2 md:right-6 z-[9999] w-80 sm:w-96 h-[500px] bg-slate-800 rounded-xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col">

            {!shift ?
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <MessageCircle className="w-12 h-12 text-slate-500 mb-4" />
                <h3 className="text-white font-semibold mb-2">No Shift Selected</h3>
                <p className="text-slate-400 text-sm">Please select your shift in Settings to access the messaging center.</p>
              </div> :
          selectedGroup ?
          <ChatWindow
            group={selectedGroup}
            currentUser={currentUser}
            preferences={preferences}
            allPreferences={allPreferences}
            onBack={() => {
              setSelectedGroup(null);
              queryClient.invalidateQueries(['chat-statuses']);
              queryClient.invalidateQueries(['all-messages-for-badge']);
            }} /> :


          <ChatGroupList
            groups={groups}
            hiddenGroups={hiddenGroups}
            preferences={preferences}
            currentUser={currentUser}
            messages={allMessages}
            chatStatuses={chatStatuses}
            onSelectGroup={(group) => {
              setSelectedGroup(group);
            }} />

          }
          </motion.div>
        }
      </AnimatePresence>
    </>);

}