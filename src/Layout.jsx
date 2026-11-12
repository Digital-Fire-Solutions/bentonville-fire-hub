import React, { useState, useEffect, useRef } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useMyPreferences } from './hooks/useUserPreferences';
import { useCalendarAutoSync } from './hooks/useCalendarAutoSync';
import { createPageUrl } from '@/utils';


export default function Layout({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  const navigationHistory = useRef({
    DepartmentChecks: ['/DepartmentChecks'],
    Home: ['/Home', '/'],
    EmployeeScheduler: ['/EmployeeScheduler']
  });

  // Derive expanded section directly from URL — case-insensitive
  const pathLower = location.pathname.toLowerCase();
  const expandedSection = pathLower.includes('/employeescheduler')
    ? 'EmployeeScheduler'
    : pathLower.includes('/departmentchecks')
    ? 'DepartmentChecks'
    : pathLower.includes('/cadportal')
    ? 'CADPortal'
    : pathLower.includes('/training')
    ? 'Training'
    : null;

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

  const { data: preferences } = useMyPreferences(currentUser?.email);

  // Keep the user's linked personal calendar in step with their shifts
  useCalendarAutoSync(currentUser?.email);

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
    <div className={`h-screen overflow-hidden mobile-app-layout ${theme === 'light' ? 'light-theme' : ''}`}>
      <style>{`
        /* Color Scheme Support */
        @media (prefers-color-scheme: light) {
          :root:not(.light-theme):not(.dark-theme) {
            --bg-card: rgba(255, 255, 255, 0.85);
            --bg-card-solid: #f1f5f9;
            --text-primary: #1e293b;
            --text-secondary: #475569;
            --border-color: rgba(148, 163, 184, 0.5);
          }
        }

        /* Mobile App Optimizations */
        .mobile-app-layout {
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
          overscroll-behavior-y: none;
          -webkit-overflow-scrolling: touch;
          padding-top: env(safe-area-inset-top);
          padding-bottom: calc(env(safe-area-inset-bottom) + 60px);
        }

        /* Ensure full viewport coverage */
        html, body {
          background: #020617;
          height: 100vh;
          overflow: hidden;
        }

        /* Allow text selection for specific elements */
        input, textarea, [contenteditable], .selectable {
          user-select: text !important;
          -webkit-user-select: text !important;
        }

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
        .transition-all,
        .transition-transform,
        .transition-opacity {
          transform: translateZ(0);
          backface-visibility: hidden;
        }

        /* Custom Scrollbar */
        ::-webkit-scrollbar {
          width: 12px;
          height: 12px;
        }

        ::-webkit-scrollbar-track {
          background: rgba(15, 23, 42, 0.5);
        }

        ::-webkit-scrollbar-thumb {
          background: linear-gradient(to bottom, rgba(59, 130, 246, 0.5), rgba(30, 64, 175, 0.5));
          border-radius: 6px;
          border: 2px solid rgba(15, 23, 42, 0.5);
        }

        ::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(to bottom, rgba(59, 130, 246, 0.7), rgba(30, 64, 175, 0.7));
        }

        /* Optimize page transitions for mobile */
        @media (max-width: 768px) {
          [class*="animate-"],
          .transition-all {
            transition-duration: 0.2s !important;
          }
        }

        /* Sidebar Navigation - Desktop */
        .sidebar-nav {
          position: fixed;
          left: 0;
          top: 0;
          bottom: 0;
          width: 160px;
          background: linear-gradient(to right, rgba(15, 23, 42, 0.98), rgba(30, 41, 59, 0.95));
          backdrop-filter: blur(16px);
          border-right: 1px solid rgba(59, 130, 246, 0.2);
          box-shadow: 4px 0 24px rgba(0, 0, 0, 0.3);
          z-index: 50;
          display: flex;
          flex-direction: column;
          padding: 16px 12px;
          gap: 6px;
        }

        @media (max-width: 768px) {
          .sidebar-nav {
            display: none;
          }
        }

        .sidebar-nav-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          color: rgba(148, 163, 184, 0.9);
          text-decoration: none;
          border-radius: 10px;
          transition: all 0.2s;
          cursor: pointer;
          background: transparent;
          border: none;
          width: 100%;
          text-align: left;
          font-size: 14px;
          font-weight: 500;
        }

        .sidebar-nav-item:hover {
          background: rgba(59, 130, 246, 0.1);
          color: rgba(255, 255, 255, 0.95);
          transform: translateX(2px);
        }

        .sidebar-nav-item.active {
          background: linear-gradient(to right, rgba(59, 130, 246, 0.2), rgba(59, 130, 246, 0.1));
          color: #60a5fa;
          border-left: 3px solid #3b82f6;
          padding-left: 9px;
        }

        .sidebar-nav-item svg {
          width: 18px;
          height: 18px;
        }

        .main-content-with-sidebar {
          margin-left: 160px;
        }

        @media (max-width: 768px) {
          .main-content-with-sidebar {
            margin-left: 0;
          }
        }

        /* Bottom Navigation - Mobile */
        .bottom-nav {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          height: 60px;
          background: rgba(15, 23, 42, 0.95);
          backdrop-filter: blur(12px);
          border-top: 1px solid rgba(255, 255, 255, 0.1);
          z-index: 50;
          display: none;
          padding-bottom: env(safe-area-inset-bottom);
        }

        @media (max-width: 768px) {
          .bottom-nav {
            display: flex;
          }
        }

        .bottom-nav-item {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 4px;
          color: rgba(148, 163, 184, 0.8);
          text-decoration: none;
          transition: all 0.2s;
          padding: 8px 4px;
        }

        .bottom-nav-item.active {
          color: #3b82f6;
        }

        .bottom-nav-item:active {
          transform: scale(0.95);
        }

        .bottom-nav-item svg {
          width: 20px;
          height: 20px;
        }

        .bottom-nav-item span {
          font-size: 10px;
          font-weight: 500;
        }
      `}</style>

      {/* Sidebar Navigation for Desktop */}
      <nav className="sidebar-nav">
        <div className="mb-1" />

        {/* Home - visually distinct */}
        <button
          onClick={() => {
            const tabKey = 'Home';
            const history = navigationHistory.current[tabKey];
            if (location.pathname === '/Home' || location.pathname === '/') {
              if (history.length > 1) {
                history.pop();
                navigate(history[history.length - 1]);
              }
            } else {
              navigationHistory.current[tabKey] = [location.pathname];
              navigate(createPageUrl('Home'));
            }
          }}
          className={`sidebar-nav-item ${location.pathname === '/Home' || location.pathname === '/' ? 'active' : ''}`}
          style={{ marginBottom: '2px' }}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ width: 22, height: 22 }}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span>Home</span>
        </button>

        {/* Management group */}
        <div className="mt-1 mb-1 px-2">
          <div className="h-px bg-white/10" />
          <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-2 mb-1 px-1">Management</p>
        </div>

        <button 
          onClick={() => {
            if (!location.pathname.includes('/DepartmentChecks')) {
              navigationHistory.current['DepartmentChecks'] = [location.pathname];
              navigate(createPageUrl('DepartmentChecks'));
            }
          }}
          className={`sidebar-nav-item ${pathLower.includes('/departmentchecks') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7l-3 3-1.5-1.5" />
          </svg>
          <span>Department Checks</span>
        </button>

        {/* DepartmentChecks sub-nav */}
        {expandedSection === 'DepartmentChecks' && (() => {
          const urlParams = new URLSearchParams(location.search);
          const activeTab = urlParams.get('tab') || 'checks';
          const tabs = [
            { id: 'checks', label: 'Station Checks' },
            { id: 'gear', label: 'Personal Gear' },
            { id: 'narcotic-checks', label: 'Narcotics Checks' },
            { id: 'maintenance', label: 'Maintenance' },
            { id: 'admin', label: 'Admin Setup' },
          ];
          return tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => navigate(`/DepartmentChecks?tab=${tab.id}`)}
              className={`sidebar-nav-item ${
                activeTab === tab.id && pathLower.includes('/departmentchecks')
                  ? 'text-sky-200 font-semibold'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              style={{
                padding: '6px 8px 6px 28px',
                fontSize: '11px',
                background: activeTab === tab.id && pathLower.includes('/departmentchecks') ? 'rgba(14,165,233,0.18)' : '',
                borderLeft: activeTab === tab.id && pathLower.includes('/departmentchecks') ? '2px solid #38bdf8' : '2px solid transparent',
              }}
            >
              <span>{tab.label}</span>
            </button>
          ));
        })()}
        <button 
          onClick={() => {
            if (!location.pathname.includes('/EmployeeScheduler')) {
              navigationHistory.current['EmployeeScheduler'] = [location.pathname];
              navigate(createPageUrl('EmployeeScheduler'));
            }
          }}
          className={`sidebar-nav-item ${pathLower.includes('/employeescheduler') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span>Schedule</span>
        </button>

        {/* Scheduler sub-nav */}
        {expandedSection === 'EmployeeScheduler' && (() => {
          const urlParams = new URLSearchParams(location.search);
          const activeTab = urlParams.get('tab') || 'dashboard';
          const tabs = [
            { id: 'dashboard', label: 'My Dashboard' },
            { id: 'calendar', label: 'Calendar' },
            { id: 'requests', label: 'Requests' },
            { id: 'callbacks', label: 'Callbacks' },
          ];
          return tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => navigate(`/EmployeeScheduler?tab=${tab.id}`)}
              className={`sidebar-nav-item ${
                activeTab === tab.id && pathLower.includes('/employeescheduler')
                  ? 'text-indigo-200 font-semibold'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              style={{
                padding: '6px 8px 6px 28px',
                fontSize: '11px',
                background: activeTab === tab.id && pathLower.includes('/employeescheduler') ? 'rgba(99,102,241,0.18)' : '',
                borderLeft: activeTab === tab.id && pathLower.includes('/employeescheduler') ? '2px solid #818cf8' : '2px solid transparent',
              }}
            >
              <span>{tab.label}</span>
            </button>
          ));
        })()}

        <button
          onClick={() => navigate(createPageUrl('CADPortal'))}
          className={`sidebar-nav-item ${pathLower.includes('/cadportal') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2 3 H22 V17 H2 Z M8 21 H16 M12 17 V21" />
          </svg>
          <span>CAD Portal</span>
        </button>

        {/* CAD Portal sub-nav */}
        {expandedSection === 'CADPortal' && (() => {
          const urlParams = new URLSearchParams(location.search);
          const activeTab = urlParams.get('tab') || 'board';
          const tabs = [
            { id: 'board', label: 'CAD Board' },
            { id: 'analytics', label: 'Analytics' },
          ];
          return tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => navigate(`/CADPortal?tab=${tab.id}`)}
              className={`sidebar-nav-item ${
                activeTab === tab.id && pathLower.includes('/cadportal')
                  ? 'text-red-200 font-semibold'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              style={{
                padding: '6px 8px 6px 28px',
                fontSize: '11px',
                background: activeTab === tab.id && pathLower.includes('/cadportal') ? 'rgba(239,68,68,0.18)' : '',
                borderLeft: activeTab === tab.id && pathLower.includes('/cadportal') ? '2px solid #f87171' : '2px solid transparent',
              }}
            >
              <span>{tab.label}</span>
            </button>
          ));
        })()}

        <button
          onClick={() => navigate(createPageUrl('Directory'))}
          className={`sidebar-nav-item ${pathLower.includes('/directory') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 100-8 4 4 0 000 8zm6-4a3 3 0 11-6 0 3 3 0 016 0zM3 8a3 3 0 106 0 3 3 0 00-6 0z" />
          </svg>
          <span>Directory</span>
        </button>

        <div className="mt-2 mb-1 px-2">
          <div className="h-px bg-white/10" />
          <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-2 mb-1 px-1">Learning</p>
        </div>

        <button
          onClick={() => navigate(createPageUrl('EMSProtocols'))}
          className={`sidebar-nav-item ${pathLower.includes('/emsprotocols') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
          <span>EMS</span>
        </button>

        <button
          onClick={() => navigate(createPageUrl('FireSOGs'))}
          className={`sidebar-nav-item ${pathLower.includes('/firesogs') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
          </svg>
          <span>Fire</span>
        </button>

        <button
          onClick={() => {
            if (!location.pathname.includes('/Training')) {
              navigate(createPageUrl('Training'));
            }
          }}
          className={`sidebar-nav-item ${pathLower.includes('/training') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
          </svg>
          <span>Training</span>
        </button>

        {/* Training sub-nav */}
        {expandedSection === 'Training' && (() => {
          const urlParams = new URLSearchParams(location.search);
          const activeTab = urlParams.get('tab') || 'dashboard';
          const tabs = [
            { id: 'dashboard', label: 'Analytics' },
            { id: 'calendar', label: 'Calendar' },
            { id: 'ceu', label: 'My Training' },
            { id: 'resources', label: 'Resources' },
            ...(currentUser?.role === 'admin' || currentUser?.role === 'training_officer' ? [{ id: 'admin', label: 'CEU Admin' }] : []),
          ];
          return tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => navigate(`/Training?tab=${tab.id}`)}
              className={`sidebar-nav-item ${
                activeTab === tab.id && pathLower.includes('/training')
                  ? 'text-emerald-200 font-semibold'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              style={{
                padding: '6px 8px 6px 28px',
                fontSize: '11px',
                background: activeTab === tab.id && pathLower.includes('/training') ? 'rgba(16,185,129,0.18)' : '',
                borderLeft: activeTab === tab.id && pathLower.includes('/training') ? '2px solid #34d399' : '2px solid transparent',
              }}
            >
              <span>{tab.label}</span>
            </button>
          ));
        })()}

        <div className="mt-auto pt-2">
          <div className="h-px bg-white/10 mb-2" />
          <button
            onClick={() => navigate(createPageUrl('Profile'))}
            className={`sidebar-nav-item ${pathLower.includes('/profile') || pathLower.includes('/settings') ? 'active' : ''}`}
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span>My Profile</span>
          </button>
        </div>
      </nav>

      <div className="main-content-with-sidebar overflow-hidden">
        {children}
      </div>
      
      {/* Bottom Navigation for Mobile */}
      <nav className="bottom-nav">
        <button 
          onClick={() => {
            const tabKey = 'DepartmentChecks';
            const history = navigationHistory.current[tabKey];
            if (location.pathname.startsWith('/DepartmentChecks')) {
              if (history.length > 1) {
                history.pop();
                navigate(history[history.length - 1]);
              } else {
                navigate(createPageUrl('DepartmentChecks'));
              }
            } else {
              navigationHistory.current[tabKey] = [location.pathname];
              navigate(createPageUrl('DepartmentChecks'));
            }
          }}
          className={`bottom-nav-item ${pathLower.includes('/departmentchecks') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          <span>Checks</span>
        </button>
        <button 
          onClick={() => {
            const tabKey = 'Home';
            const history = navigationHistory.current[tabKey];
            if (location.pathname === '/Home' || location.pathname === '/') {
              if (history.length > 1) {
                history.pop();
                navigate(history[history.length - 1]);
              }
            } else {
              navigationHistory.current[tabKey] = [location.pathname];
              navigate(createPageUrl('Home'));
            }
          }}
          className={`bottom-nav-item ${location.pathname === '/Home' || location.pathname === '/' ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span>Home</span>
        </button>
        <button 
          onClick={() => {
            const tabKey = 'EmployeeScheduler';
            const history = navigationHistory.current[tabKey];
            if (location.pathname.startsWith('/EmployeeScheduler')) {
              if (history.length > 1) {
                history.pop();
                navigate(history[history.length - 1]);
              } else {
                navigate(createPageUrl('EmployeeScheduler'));
              }
            } else {
              navigationHistory.current[tabKey] = [location.pathname];
              navigate(createPageUrl('EmployeeScheduler'));
            }
          }}
          className={`bottom-nav-item ${pathLower.includes('/employeescheduler') ? 'active' : ''}`}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span>Schedule</span>
        </button>
      </nav>
    </div>
  );
}