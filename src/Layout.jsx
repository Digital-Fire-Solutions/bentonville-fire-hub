import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import ChatBubble from './components/chat/ChatBubble';

export default function Layout({ children }) {
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (e) {
        // User not logged in
      }
    };
    fetchUser();
  }, []);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences-theme', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const theme = preferences?.theme || 'dark';

  return (
    <div className={`min-h-screen ${theme === 'light' ? 'light-theme' : ''}`}>
      <style>{`
        .light-theme {
          --bg-primary: #f8fafc;
          --bg-secondary: #e2e8f0;
          --bg-card: #ffffff;
          --text-primary: #1e293b;
          --text-secondary: #475569;
          --border-color: #cbd5e1;
        }
        .light-theme .bg-slate-900,
        .light-theme .bg-gradient-to-br.from-slate-900 {
          background: var(--bg-primary) !important;
        }
        .light-theme .bg-slate-800,
        .light-theme .bg-slate-800\\/50,
        .light-theme .bg-slate-800\\/30,
        .light-theme .bg-slate-800\\/70 {
          background: var(--bg-card) !important;
        }
        .light-theme .bg-slate-950\\/50,
        .light-theme .bg-slate-950\\/70,
        .light-theme .bg-slate-900\\/60,
        .light-theme .bg-slate-900\\/80 {
          background: rgba(255, 255, 255, 0.9) !important;
        }
        .light-theme .bg-slate-700,
        .light-theme .bg-slate-700\\/50 {
          background: var(--bg-secondary) !important;
        }
        .light-theme .text-white {
          color: var(--text-primary) !important;
        }
        .light-theme .text-slate-400,
        .light-theme .text-slate-300 {
          color: var(--text-secondary) !important;
        }
        .light-theme .text-slate-500 {
          color: #64748b !important;
        }
        .light-theme .border-slate-700,
        .light-theme .border-slate-700\\/50,
        .light-theme .border-slate-600,
        .light-theme .border-slate-600\\/50 {
          border-color: var(--border-color) !important;
        }
        .light-theme input,
        .light-theme textarea,
        .light-theme select {
          background: var(--bg-secondary) !important;
          color: var(--text-primary) !important;
          border-color: var(--border-color) !important;
        }
        .light-theme .hover\\:bg-slate-800:hover,
        .light-theme .hover\\:bg-slate-700:hover,
        .light-theme .hover\\:bg-slate-700\\/70:hover {
          background: var(--bg-secondary) !important;
        }
      `}</style>
      {children}
      <ChatBubble />
    </div>
  );
}