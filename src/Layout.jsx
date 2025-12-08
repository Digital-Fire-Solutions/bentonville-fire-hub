import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import ChatBubble from './components/chat/ChatBubble';
import { ThemeParticles, ThemeBanner } from './components/theme/ThemeDecorations';

// Auto-register Service Worker for offline support (only once)
let swRegistered = false;
const registerServiceWorker = async () => {
  if (!('serviceWorker' in navigator) || swRegistered) return;
  
  try {
    swRegistered = true;
    // Unregister existing service workers to force fresh registration
    const existingReg = await navigator.serviceWorker.getRegistration();
    if (existingReg) {
      await existingReg.unregister();
      console.log('Unregistered old service worker');
    }
    
    // Clear all caches
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map(name => caches.delete(name)));
    console.log('Cleared all caches');
    
    const response = await base44.functions.invoke('sw');
    const swScript = response.data.script;
    const blob = new Blob([swScript], { type: 'application/javascript' });
    const swUrl = URL.createObjectURL(blob);
    await navigator.serviceWorker.register(swUrl, { scope: '/' });
    console.log('Service Worker registered for offline support');
  } catch (error) {
    console.error('Service Worker registration failed:', error);
    swRegistered = false;
  }
};

export default function Layout({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const location = useLocation();

  // Scroll to top on page navigation
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    registerServiceWorker();
    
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
    staleTime: 30 * 60 * 1000,
    cacheTime: 60 * 60 * 1000
  });

  const { data: appTheme } = useQuery({
    queryKey: ['app-theme'],
    queryFn: async () => {
      const configs = await base44.entities.AppTheme.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 10 * 60 * 1000,
    cacheTime: 30 * 60 * 1000
  });

  const theme = preferences?.theme || 'dark';
  const activeTheme = appTheme?.active_theme || 'original';

  return (
    <div className={`min-h-screen ${theme === 'light' ? 'light-theme' : ''}`} data-theme={activeTheme}>
      <ThemeParticles />
      <ThemeBanner />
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
      <ChatBubble />
    </div>
  );
}