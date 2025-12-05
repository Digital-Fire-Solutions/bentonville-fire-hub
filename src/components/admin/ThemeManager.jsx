import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Palette, Check, ChevronDown, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

const THEMES = [
  { 
    id: 'original', 
    name: 'Original', 
    description: 'Default fire department theme',
    preview: 'bg-gradient-to-br from-slate-800 to-slate-900',
    accent: 'border-slate-600',
    icon: '🔥'
  },
  { 
    id: 'christmas', 
    name: 'Christmas', 
    description: 'Festive holiday decorations',
    preview: 'bg-gradient-to-br from-red-900 to-green-900',
    accent: 'border-red-500',
    icon: '🎄'
  },
  { 
    id: 'newyear', 
    name: 'New Year', 
    description: 'Celebrate the new year',
    preview: 'bg-gradient-to-br from-yellow-900 to-purple-900',
    accent: 'border-yellow-500',
    icon: '🎆'
  },
  { 
    id: 'valentines', 
    name: "Valentine's Day", 
    description: 'Hearts and love theme',
    preview: 'bg-gradient-to-br from-pink-900 to-red-900',
    accent: 'border-pink-500',
    icon: '💕'
  },
  { 
    id: 'stpatricks', 
    name: "St. Patrick's Day", 
    description: 'Lucky Irish celebration',
    preview: 'bg-gradient-to-br from-green-900 to-emerald-900',
    accent: 'border-green-500',
    icon: '☘️'
  },
  { 
    id: 'easter', 
    name: 'Easter', 
    description: 'Spring celebration theme',
    preview: 'bg-gradient-to-br from-purple-900 to-pink-900',
    accent: 'border-purple-400',
    icon: '🐰'
  },
  { 
    id: 'independence', 
    name: 'Independence Day', 
    description: 'Patriotic 4th of July',
    preview: 'bg-gradient-to-br from-blue-900 to-red-900',
    accent: 'border-blue-500',
    icon: '🇺🇸'
  },
  { 
    id: 'halloween', 
    name: 'Halloween', 
    description: 'Spooky decorations',
    preview: 'bg-gradient-to-br from-orange-900 to-purple-950',
    accent: 'border-orange-500',
    icon: '🎃'
  },
  { 
    id: 'thanksgiving', 
    name: 'Thanksgiving', 
    description: 'Autumn harvest theme',
    preview: 'bg-gradient-to-br from-orange-900 to-amber-900',
    accent: 'border-amber-600',
    icon: '🦃'
  }
];

export default function ThemeManager({ defaultCollapsed = true }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const queryClient = useQueryClient();

  const { data: themeConfig, isLoading } = useQuery({
    queryKey: ['app-theme'],
    queryFn: async () => {
      const configs = await base44.entities.AppTheme.filter({ is_active: true });
      return configs[0] || null;
    }
  });

  const currentTheme = themeConfig?.active_theme || 'original';

  const saveMutation = useMutation({
    mutationFn: async (themeId) => {
      if (themeConfig) {
        return base44.entities.AppTheme.update(themeConfig.id, { active_theme: themeId });
      } else {
        return base44.entities.AppTheme.create({ active_theme: themeId, is_active: true });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['app-theme']);
      toast.success('Theme updated! Refresh pages to see changes.');
    }
  });

  const handleThemeSelect = (themeId) => {
    saveMutation.mutate(themeId);
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full p-5 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-violet-500 to-fuchsia-600 rounded-lg flex items-center justify-center">
            <Palette className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-white font-semibold">Themes</h3>
            <p className="text-slate-400 text-sm">
              Current: {THEMES.find(t => t.id === currentTheme)?.name || 'Original'}
            </p>
          </div>
        </div>
        {collapsed ? <ChevronRight className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      <AnimatePresence>
        {!collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-5 pt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {THEMES.map((theme) => (
                    <motion.button
                      key={theme.id}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleThemeSelect(theme.id)}
                      disabled={saveMutation.isPending}
                      className={`relative p-4 rounded-xl border-2 transition-all text-left ${
                        currentTheme === theme.id
                          ? `${theme.accent} bg-white/5`
                          : 'border-slate-700 hover:border-slate-600'
                      }`}
                    >
                      {currentTheme === theme.id && (
                        <div className="absolute top-2 right-2">
                          <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                            <Check className="w-4 h-4 text-white" />
                          </div>
                        </div>
                      )}
                      
                      <div className={`w-full h-12 rounded-lg mb-3 ${theme.preview} flex items-center justify-center`}>
                        <span className="text-2xl">{theme.icon}</span>
                      </div>
                      
                      <h4 className="text-white font-medium">{theme.name}</h4>
                      <p className="text-slate-500 text-xs mt-0.5">{theme.description}</p>
                    </motion.button>
                  ))}
                </div>
              )}
              
              <p className="text-xs text-slate-500 mt-4 flex items-center gap-2">
                <Sparkles className="w-3 h-3" />
                Theme decorations will appear throughout the app
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}