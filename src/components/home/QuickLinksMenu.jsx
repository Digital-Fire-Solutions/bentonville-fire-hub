import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ExternalLink, Zap, Settings } from 'lucide-react';
import { motion } from 'framer-motion';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  const queryClient = useQueryClient();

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
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) setShowSettings(false);
      }}
    >
      <PopoverTrigger asChild>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="relative bg-cyan-500/20 hover:bg-cyan-500/30 rounded-xl transition-all duration-200 border border-cyan-500/30 hover:border-cyan-400/50 shadow-lg group px-3 py-2 flex items-center gap-2"
        >
          <Zap className="w-4 h-4 text-cyan-400 group-hover:text-cyan-300 transition-colors" />
          <span className="text-cyan-300 text-xs font-semibold hidden sm:inline">Quick Links</span>
        </motion.button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={10}
        collisionPadding={12}
        className="w-64 p-0 bg-transparent border-0 shadow-none z-[10001]"
      >
        {/* Caret pointing back up at the button */}
        <div className="absolute -top-[6px] right-5 h-3 w-3 rotate-45 bg-slate-900 border-l border-t border-white/10" />

        <div className="relative max-h-[70vh] bg-slate-900 border border-white/10 rounded-2xl shadow-2xl shadow-black/70 overflow-hidden">
          {/* Header */}
          <div className="px-3 py-2 border-b border-white/5 bg-gradient-to-r from-cyan-500/10 to-transparent flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-400" />
              <p className="text-sm font-semibold text-white">
                {showSettings ? 'Show / Hide Links' : 'Quick Links'}
              </p>
            </div>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Configure quick links"
            >
              <Settings className={`w-4 h-4 transition-colors ${showSettings ? 'text-cyan-400' : 'text-slate-400'}`} />
            </button>
          </div>

          {/* Links or Settings */}
          {!showSettings ? (
            <div className="p-2 max-h-96 overflow-y-auto">
              {visibleLinks.length > 0 ? (
                visibleLinks.map((link, index) => (
                  <a
                    key={link.name}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 hover:bg-white/5 rounded-xl transition-all duration-200 group"
                  >
                    <div className={`w-8 h-8 rounded-lg ${link.iconBg} flex items-center justify-center flex-shrink-0`}>
                      <div className={`w-2.5 h-2.5 rounded-full bg-gradient-to-br ${link.color}`} />
                    </div>
                    <span className="text-white text-sm font-medium flex-1 truncate">{link.name}</span>
                    <ExternalLink className="w-4 h-4 text-slate-600 group-hover:text-slate-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 flex-shrink-0" />
                  </a>
                ))
              ) : (
                <div className="text-center py-4 text-slate-400 text-sm">
                  No links enabled. Configure in settings.
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 space-y-2 max-h-96 overflow-y-auto">
              <p className="text-xs text-slate-400 px-1">Show/Hide Links</p>
              {quickLinks.map((link, index) => (
                <div key={link.name} className="flex items-center justify-between px-3 py-2 hover:bg-white/5 rounded-lg">
                  <span className="text-sm text-white">{link.name}</span>
                  <Switch
                    checked={link.enabled}
                    onCheckedChange={() => toggleLink(index)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}