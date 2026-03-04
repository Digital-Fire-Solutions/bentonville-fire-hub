import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Cloud, Calendar, Loader2, Settings } from 'lucide-react';
import { motion } from 'framer-motion';
import NotificationBell from '../components/notifications/NotificationBell.jsx';
import NewsTicker from '../components/home/NewsTicker';
import WidgetCatalog from '../components/dashboard/WidgetCatalog';
import WidgetRenderer from '../components/dashboard/WidgetRenderer';

import { useTheme } from '../components/theme/ThemeDecorations';
import PageContainer from '../components/layout/PageContainer';
import ChatBubble from '../components/chat/ChatBubble';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
  }
};

const DEFAULT_WIDGETS = [
  { id: 'bulletin', name: 'Bulletin Board', enabled: true, size: 'full', order: 0, design: 'default' },
  { id: 'ems', name: 'EMS Protocols', enabled: true, size: 'medium', order: 1, design: 'default' },
  { id: 'fire', name: 'Fire SOGs', enabled: true, size: 'medium', order: 2, design: 'default' },
  { id: 'training', name: 'Training', enabled: true, size: 'full', order: 3, design: 'default' },
];

export default function Home() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showCatalog, setShowCatalog] = useState(false);
  const [dragOverZone, setDragOverZone] = useState(false);
  const { themeId, decorations, isHoliday } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();


  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const user = await base44.auth.me();
        setIsAdmin(user?.role === 'admin');
        setCurrentUser(user);
      } catch (error) {
        console.error('Failed to fetch user:', error);
      }
    };
    checkAdmin();
  }, []);

  useEffect(() => {
    if (searchParams.get('editDashboard') === 'true') {
      setShowCatalog(true);
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email,
    staleTime: 60 * 60 * 1000,
    gcTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1
  });

  const bulletinNotificationsEnabled = preferences?.bulletin_notifications_enabled !== false;
  const burnThreshold = preferences?.burn_threshold || 10;

  // Redirect to default page if set
  useEffect(() => {
    if (preferences?.default_page && preferences.default_page !== 'Home') {
      window.location.href = createPageUrl(preferences.default_page);
    }
  }, [preferences?.default_page]);

  const { data: alerts = [] } = useQuery({
    queryKey: ['weather-alerts'],
    queryFn: () => base44.entities.WeatherAlert.filter({ is_active: true }),
    refetchInterval: 20 * 60 * 1000,
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1
  });

  const { data: layoutConfig } = useQuery({
    queryKey: ['home-layout-config'],
    queryFn: async () => {
      const configs = await base44.entities.HomeLayoutConfig.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 60 * 60 * 1000,
    gcTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1
  });

  const { data: featureToggles = [] } = useQuery({
    queryKey: ['feature-toggles'],
    queryFn: () => base44.entities.FeatureToggle.list(),
    staleTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    initialData: []
  });

  const { data: appCustomization } = useQuery({
    queryKey: ['app-customization'],
    queryFn: async () => {
      const configs = await base44.entities.AppCustomization.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 60 * 60 * 1000,
    gcTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1
  });

  const widgets = useMemo(() => {
    if (!layoutConfig) return DEFAULT_WIDGETS;
    const config = layoutConfig.widgets || DEFAULT_WIDGETS;
    
    // Apply feature toggle overrides
    const getToggle = (name) => {
      const toggle = featureToggles.find(t => t.feature_name === name && t.feature_category === 'general');
      // If toggle exists, use its value; if not, default to enabled (true)
      return toggle !== undefined ? toggle.is_enabled : true;
    };
    
    return config.map(w => {
      if (w.id === 'ems') {
        return { ...w, enabled: getToggle('EMS Protocols Button') };
      }
      if (w.id === 'fire') {
        return { ...w, enabled: getToggle('Fire SOGs Button') };
      }
      if (w.id === 'training') {
        return { ...w, enabled: getToggle('Training Button') };
      }
      if (w.id === 'bulletin') {
        return { ...w, enabled: getToggle('Bulletin Board') };
      }
      return w;
    }).sort((a, b) => a.order - b.order);
  }, [layoutConfig, featureToggles]);

  const getWidget = (id) => widgets.find(w => w.id === id) || DEFAULT_WIDGETS.find(w => w.id === id);

  // Query hourly weather data for burn status
  const { data: hourlyWeather } = useQuery({
    queryKey: ['hourly-weather'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getHourlyWeather');
      return response.data;
    },
    staleTime: 12 * 60 * 60 * 1000,
    refetchInterval: 12 * 60 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const burnStatus = React.useMemo(() => {
    if (!hourlyWeather?.forecast) return { canBurn: null, loading: !hourlyWeather };
    
    const hasHighWinds = hourlyWeather.forecast.some(hour => 
      hour.wind_speed > burnThreshold || hour.wind_gust_speed > burnThreshold
    );
    
    return { canBurn: !hasHighWinds, loading: false };
  }, [hourlyWeather, burnThreshold]);

  const hasActiveAlert = alerts.some(a => new Date(a.expires_at) > new Date());

  // Hospital data for logo color
  const { data: hospitals = [] } = useQuery({
    queryKey: ['hospitals-status'],
    queryFn: () => base44.entities.Hospital.filter({ is_active: true }, 'order', 50),
    staleTime: 30 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const hasDivert = hospitals.some(h => h.status === 'divert');
  const hasDelay = hospitals.some(h => h.status === 'delay');

  const headerText = appCustomization?.header_text || 'Bentonville Fire Hub';
  const headerSubtitle = appCustomization?.header_subtitle || 'Fire & EMS Operations Center';
  const logoUrl = appCustomization?.logo_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/155d70d43_CroptheBentonville.png';
  const backgroundUrl = appCustomization?.background_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/0e38aa6fb_BFDStation.jpg';
  const showDateWidget = appCustomization?.show_date_widget !== false;



  const handleAddWidget = useCallback((widget) => {
    const currentWidgets = layoutConfig?.widgets || DEFAULT_WIDGETS;
    const widgetExists = currentWidgets.some(w => w.id === widget.id);
    if (widgetExists) return;
    
    const newOrder = Math.max(...currentWidgets.map(w => w.order), -1) + 1;
    const newWidget = { ...widget, order: newOrder, enabled: true };
    const updatedWidgets = [...currentWidgets, newWidget];
    
    base44.entities.HomeLayoutConfig.update(layoutConfig.id, { widgets: updatedWidgets })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ['home-layout-config'] });
      });
    
    setShowCatalog(false);
  }, [layoutConfig, queryClient]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragOverZone(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverZone(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOverZone(false);
    
    try {
      const widget = JSON.parse(e.dataTransfer.getData('application/json'));
      handleAddWidget(widget);
    } catch (error) {
      console.error('Failed to parse dropped widget:', error);
    }
  }, [handleAddWidget]);

  return (
    <PageContainer className="bg-cover bg-center bg-no-repeat bg-fixed relative" style={{ backgroundImage: `url('${backgroundUrl}')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      {/* Overlay gradient for better readability */}
      <div className="fixed inset-0 bg-gradient-to-b from-slate-950/85 via-slate-900/75 to-slate-950/95 pointer-events-none" />
      
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`sticky top-0 z-[10000] backdrop-blur-xl border-b border-white/10 shadow-2xl shadow-black/20 ${isHoliday ? decorations.headerOverlay : ''} bg-gradient-to-r ${decorations.headerBg || 'from-slate-950/60 to-slate-900/60'}`}
      >
        <div className="max-w-7xl mx-auto px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-center gap-1.5">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-500/30 to-orange-500/30 rounded-xl blur-lg" />
                  <img 
                    src={logoUrl}
                    alt="Logo"
                    loading="eager"
                    className="relative w-14 h-14 rounded-xl object-contain border border-white/10 shadow-lg"
                  />
                </div>
                {isAdmin && (
                  <Link to={createPageUrl('AdminDashboard')}>
                    <motion.button 
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="px-2.5 py-1 bg-gradient-to-r from-purple-600/30 to-indigo-600/30 hover:from-purple-600/40 hover:to-indigo-600/40 rounded-md text-xs font-medium text-purple-300 border border-purple-500/30 transition-all duration-300 shadow-lg shadow-purple-500/10"
                    >
                      Admin
                    </motion.button>
                  </Link>
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">{headerText}</h1>
                <p className="text-slate-400 text-sm font-medium">{headerSubtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-2 flex-wrap justify-end">
              {/* Burn Status Box */}
              <motion.a 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                href="https://gis.bentonvillear.com/portal/apps/webappviewer/index.html?id=4089e936c5ad4e93a9c1af0f46adfc28"
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-1 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl border transition-all duration-300 cursor-pointer shadow-lg ${
                  burnStatus.canBurn === null ? 'bg-slate-800/60 border-slate-600/50' :
                  burnStatus.canBurn ? 'bg-emerald-500/10 border-emerald-500/30 shadow-emerald-500/10' :
                  'bg-red-500/10 border-red-500/30 shadow-red-500/10'
                }`}
              >
                <Flame className={`w-4 h-4 ${burnStatus.canBurn ? 'text-emerald-400' : burnStatus.canBurn === false ? 'text-red-400' : 'text-slate-400'}`} />
                <span className="hidden sm:inline text-slate-300 text-xs sm:text-sm font-medium">Burn</span>
                {burnStatus.loading ? (
                  <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
                ) : burnStatus.canBurn === null ? (
                  <span className="text-slate-400 text-xs sm:text-sm font-bold">--</span>
                ) : burnStatus.canBurn ? (
                  <span className="text-emerald-400 text-xs sm:text-sm font-bold">Yes</span>
                ) : (
                  <span className="text-red-400 text-xs sm:text-sm font-bold">No</span>
                )}
              </motion.a>
              
              <Link to={createPageUrl('Events')}>
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative p-2 sm:p-2.5 bg-slate-800/50 hover:bg-amber-500/10 hover:border-amber-500/30 rounded-xl transition-all duration-300 border border-white/10 shadow-lg"
                >
                  <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                </motion.button>
              </Link>
              
              <Link to={createPageUrl('Weather')}>
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative p-2 sm:p-2.5 bg-slate-800/50 hover:bg-sky-500/10 hover:border-sky-500/30 rounded-xl transition-all duration-300 border border-white/10 shadow-lg"
                >
                  <Cloud className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
                  {hasActiveAlert && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                    </span>
                  )}
                </motion.button>
              </Link>
              
              {currentUser && (
                <NotificationBell userEmail={currentUser.email} />
              )}

              <Link to={createPageUrl('Profile')}>
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="p-2 sm:p-2.5 bg-slate-800/50 hover:bg-slate-700/50 rounded-xl transition-all duration-300 border border-white/10 shadow-lg"
                >
                  <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                </motion.button>
              </Link>
            </div>
          </div>
        </div>
      </motion.div>

      {/* News Ticker */}
      <NewsTicker />



      {/* Main Content */}
      <div 
        className={`relative max-w-7xl mx-auto px-4 md:px-6 pt-4 pb-8 mb-8 transition-all duration-200 ${dragOverZone ? 'ring-2 ring-emerald-500/50 bg-emerald-500/5 rounded-2xl' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >

        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-4 md:gap-6 max-w-5xl mx-auto w-full"
        >
          {widgets.filter(w => w.enabled && w.id !== 'bulletin').map((widget) => (
            <WidgetRenderer 
              key={widget.id} 
              widget={widget} 
              widgets={widgets}
              isHoliday={isHoliday}
              decorations={decorations}
            />
          ))}
        </motion.div>
      </div>

      {/* Widget Catalog Modal */}
      <WidgetCatalog
        isOpen={showCatalog}
        onClose={() => setShowCatalog(false)}
        onAddWidget={handleAddWidget}
        addedWidgetIds={preferences?.dashboard_widgets?.map(w => w.id) || DEFAULT_WIDGETS.map(w => w.id)}
      />

      {/* Drag hint */}
      {dragOverZone && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-50">
          <div className="bg-emerald-500/90 text-white px-6 py-3 rounded-xl font-semibold shadow-2xl">
            Release to add widget
          </div>
        </div>
      )}

      <ChatBubble />
    </PageContainer>
  );
}