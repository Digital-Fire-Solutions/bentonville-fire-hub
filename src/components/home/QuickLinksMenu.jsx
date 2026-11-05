import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Link2, Zap, Eye, EyeOff, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';

const DEFAULT_QUICK_LINKS = [
  { name: 'ESO', url: 'https://www.esosuite.net/login/?ReturnUrl=%2Fehr%2F#/search?template=1', color: 'from-blue-400 to-blue-600', iconBg: 'bg-blue-500/20', enabled: true },
  { name: 'PS Trax', url: 'https://app1.pstrax.com/', color: 'from-emerald-400 to-emerald-600', iconBg: 'bg-emerald-500/20', enabled: true },
  { name: 'Vector', url: 'https://www.crewsense.com/Application/login/', color: 'from-purple-400 to-purple-600', iconBg: 'bg-purple-500/20', enabled: true },
  { name: 'I Drive', url: 'https://www.idrivearkansas.com/', color: 'from-orange-400 to-orange-600', iconBg: 'bg-orange-500/20', enabled: true },
  { name: 'Executime', url: 'https://executimetemp.bentonvillear.com:7120/ExecuTime/Login_mobile.action?bmark=Index_mobile_employee.action', color: 'from-indigo-400 to-indigo-600', iconBg: 'bg-indigo-500/20', enabled: true },
  { name: 'Munis', url: 'https://selfservice.bentonvillear.com/ess/login.aspx', color: 'from-rose-400 to-rose-600', iconBg: 'bg-rose-500/20', enabled: true }
];

export default function QuickLinksMenu({ compact = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const buttonRef = React.useRef(null);
  const [anchor, setAnchor] = useState(null);
  const queryClient = useQueryClient();

  // Place the panel directly under the button, right edges aligned, so it reads as
  // something that dropped out of the button rather than a centered dialog.
  const measure = useCallback(() => {
    const el = buttonRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setAnchor({
      top: rect.bottom + 10,
      right: Math.max(12, window.innerWidth - rect.right),
      width: Math.min(256, window.innerWidth - 24),
      caretRight: Math.max(14, rect.width / 2 - 6),
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, measure]);

  const toggleOpen = () => {
    if (!isOpen) measure();
    setIsOpen((open) => !open);
  };

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (error) {
        console.error('Failed to fetch user:', error);
      }
    };
    fetchUser();
  }, []);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email,
    staleTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: appCustomization } = useQuery({
    queryKey: ['app-customization'],
    queryFn: async () => {
      const configs = await base44.entities.AppCustomization.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const updateMutation = useMutation({
    mutationFn: async (quickLinks) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, { quick_links: quickLinks });
      } else {
        return base44.entities.UserPreferences.create({ quick_links: quickLinks });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['user-preferences', currentUser?.email] })
  });

  const quickLinks = useMemo(() => {
    const globalLinks = appCustomization?.quick_links?.length ? appCustomization.quick_links : DEFAULT_QUICK_LINKS;
    return globalLinks.map(defaultLink => {
      const userPreference = preferences?.quick_links?.find(pref => pref.name === defaultLink.name);
      return {
        ...defaultLink,
        enabled: userPreference ? userPreference.enabled : (defaultLink.enabled !== false),
      };
    });
  }, [preferences?.quick_links, appCustomization?.quick_links]);

  const visibleLinks = useMemo(() => quickLinks.filter(link => link.enabled), [quickLinks]);

  const toggleLink = useCallback((index) => {
    const updated = [...quickLinks];
    updated[index].enabled = !updated[index].enabled;
    updateMutation.mutate(updated);
  }, [quickLinks, updateMutation]);

  return (
    <>
      <motion.button
        ref={buttonRef}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={toggleOpen}
        className="relative bg-cyan-500/20 hover:bg-cyan-500/30 rounded-xl transition-all duration-200 border border-cyan-500/30 hover:border-cyan-400/50 shadow-lg group px-3 py-2 flex items-center gap-2"
      >
        <Zap className="w-4 h-4 text-cyan-400 group-hover:text-cyan-300 transition-colors" />
        <span className="text-cyan-300 text-xs font-semibold hidden sm:inline">Quick Links</span>
      </motion.button>

      <AnimatePresence>
        {isOpen && createPortal(
          <>
            {/* Click-away layer — undimmed, this is a popover, not a dialog */}
            <div className="fixed inset-0 z-[99998]" onClick={() => setIsOpen(false)} />

            {/* Panel anchored to the button, dropping down from it */}
            {anchor && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -6 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  top: anchor.top,
                  right: anchor.right,
                  width: anchor.width,
                  transformOrigin: `calc(100% - ${anchor.caretRight + 6}px) top`,
                }}
                className="fixed z-[99999]"
              >
                {/* Caret pointing up at the button */}
                <div
                  className="absolute -top-[6px] h-3 w-3 rotate-45 bg-slate-900 border-l border-t border-white/10"
                  style={{ right: anchor.caretRight }}
                />

                <div className="relative max-h-[70vh] bg-slate-900 border border-white/10 rounded-2xl shadow-2xl shadow-black/70 overflow-hidden">
              {/* Header */}
              <div className="px-3 py-2 sm:px-4 sm:py-3 border-b border-white/5 bg-gradient-to-r from-cyan-500/10 to-transparent flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-3 h-3 sm:w-4 sm:h-4 text-cyan-400" />
                  <p className="text-xs sm:text-sm font-semibold text-white">Quick Links</p>
                </div>
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              
              {/* Links or Settings */}
              {!showSettings ? (
                <div className="p-2 sm:p-2 max-h-96 overflow-y-auto">
                  {visibleLinks.length > 0 ? (
                    visibleLinks.map((link, index) => (
                      <motion.a
                        key={link.name}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setIsOpen(false)}
                        className="flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 sm:py-3 hover:bg-white/5 rounded-lg sm:rounded-xl transition-all duration-200 group"
                      >
                        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${link.iconBg} flex items-center justify-center flex-shrink-0`}>
                          <div className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-gradient-to-br ${link.color}`} />
                        </div>
                        <span className="text-white text-xs sm:text-sm font-medium flex-1 truncate">{link.name}</span>
                        <ExternalLink className="w-3 h-3 sm:w-4 sm:h-4 text-slate-600 group-hover:text-slate-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 flex-shrink-0" />
                      </motion.a>
                    ))
                  ) : (
                    <div className="text-center py-4 text-slate-400 text-xs sm:text-sm">
                      No links enabled. Configure in settings.
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-2 sm:p-3 space-y-1 sm:space-y-2 max-h-96 overflow-y-auto">
                  <p className="text-xs text-slate-400 mb-2 px-1">Show/Hide Links</p>
                  {quickLinks.map((link, index) => (
                    <div key={link.name} className="flex items-center justify-between px-2 sm:px-3 py-2 hover:bg-white/5 rounded-lg">
                      <span className="text-xs sm:text-sm text-white">{link.name}</span>
                      <Switch
                        checked={link.enabled}
                        onCheckedChange={() => toggleLink(index)}
                      />
                    </div>
                  ))}
                </div>
              )}
                </div>
              </motion.div>
            )}
          </>,
          document.body
        )}
      </AnimatePresence>
    </>
  );
}