import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import ChatBubble from './components/chat/ChatBubble';
import MsLindaBubble from './components/scheduler/MsLindaBubble';

export default function Layout({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const location = useLocation();

  // Scroll to top on page navigation
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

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
    enabled: !!currentUser?.email,
    staleTime: 120 * 60 * 1000,
    gcTime: 240 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: appTheme } = useQuery({
    queryKey: ['app-theme'],
    queryFn: async () => {
      const configs = await base44.entities.AppTheme.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 120 * 60 * 1000,
    gcTime: 240 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1
  });

  const theme = preferences?.theme || 'dark';
  const activeTheme = appTheme?.active_theme || 'original';

  return (
    <div className={`min-h-screen ${theme === 'light' ? 'light-theme' : ''}`}>
      <style>{`
        .light-theme {
          --bg-card: rgba(255, 255, 255, 0.85);
          --bg-card-solid: #f1f5f9;
          --text-primary: #1e293b;
          --text-secondary: #475569;
          --border-color: rgba(148, 163, 184, 0.5);
        }
        .light-theme .bg-slate-800\\/50,
        .light-theme .bg-slate-800\\/30 {
          background: var(--bg-card) !important;
          backdrop-filter: blur(8px);
        }
        .light-theme .bg-slate-950\\/50,
        .light-theme .bg-slate-950\\/70 {
          background: rgba(255, 255, 255, 0.8) !important;
          backdrop-filter: blur(8px);
        }
        .light-theme .bg-slate-700,
        .light-theme .bg-slate-700\\/50 {
          background: var(--bg-card-solid) !important;
        }
        .light-theme .text-white {
          color: var(--text-primary) !important;
        }
        .light-theme .text-slate-400,
        .light-theme .text-slate-300 {
          color: var(--text-secondary) !important;
        }
        .light-theme .border-slate-700,
        .light-theme .border-slate-700\\/50,
        .light-theme .border-slate-600\\/50 {
          border-color: var(--border-color) !important;
        }
        .light-theme input.bg-slate-700,
        .light-theme textarea.bg-slate-700 {
          background: white !important;
          color: var(--text-primary) !important;
          border-color: #cbd5e1 !important;
        }
        
        /* Smooth transitions optimization */
        * {
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }

        /* GPU acceleration for animated elements */
        [class*="animate-"], 
        .transition-all,
        .transition-transform,
        .transition-opacity {
          transform: translateZ(0);
          backface-visibility: hidden;
        }

        /* Optimize page transitions for mobile */
        @media (max-width: 768px) {
          [class*="animate-"],
          .transition-all {
            transition-duration: 0.2s !important;
          }
        }
      `}</style>
      {children}
      <MsLindaBubble />
      <ChatBubble />
    </div>
  );
}