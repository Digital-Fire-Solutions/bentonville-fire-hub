import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Activity, Flame, BookOpen, Cloud, Calendar, AlertTriangle, Loader2, Settings, Shield, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { motion } from 'framer-motion';
import { useSwipeable } from 'react-swipeable';
import BulletinBoard from '../components/bulletin/BulletinBoard';
import NotificationBell from '../components/notifications/NotificationBell.jsx';
import QuickLinksMenu from '../components/home/QuickLinksMenu';
import { useTheme } from '../components/theme/ThemeDecorations';

const DEFAULT_WIDGETS = [
  { id: 'bulletin', name: 'Bulletin Board', enabled: true, size: 'full', order: 0, design: 'default' },
  { id: 'ems', name: 'EMS Protocols', enabled: true, size: 'medium', order: 1, design: 'default' },
  { id: 'fire', name: 'Fire SOGs', enabled: true, size: 'medium', order: 2, design: 'default' },
  { id: 'training', name: 'Training', enabled: true, size: 'full', order: 3, design: 'default' },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } }
};

export default function Home() {
  const [burnStatus, setBurnStatus] = useState({ canBurn: null, loading: true });
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const { themeId, decorations, isHoliday } = useTheme();
  const navigate = useNavigate();

  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => navigate(createPageUrl('EmployeeScheduler')),
    onSwipedRight: () => navigate(createPageUrl('DepartmentChecks')),
    trackMouse: false,
    preventScrollOnSwipe: false,
    delta: 50
  });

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

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email,
    staleTime: 60 * 60 * 1000,
    cacheTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2
  });

  const location = preferences?.location || 'Bentonville, Arkansas';
  const burnThreshold = preferences?.burn_threshold || 10;
  const bulletinNotificationsEnabled = preferences?.bulletin_notifications_enabled !== false;

  // Redirect to default page if set
  useEffect(() => {
    if (preferences?.default_page && preferences.default_page !== 'Home') {
      window.location.href = createPageUrl(preferences.default_page);
    }
  }, [preferences?.default_page]);

  const { data: alerts = [] } = useQuery({
    queryKey: ['weather-alerts'],
    queryFn: () => base44.entities.WeatherAlert.filter({ is_active: true }),
    refetchInterval: 15 * 60 * 1000,
    staleTime: 10 * 60 * 1000,
    cacheTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
    enabled: !!currentUser
  });

  const { data: layoutConfig } = useQuery({
    queryKey: ['home-layout-config'],
    queryFn: async () => {
      const configs = await base44.entities.HomeLayoutConfig.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 60 * 60 * 1000,
    cacheTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2,
    enabled: !!currentUser
  });

  const { data: appCustomization } = useQuery({
    queryKey: ['app-customization'],
    queryFn: async () => {
      const configs = await base44.entities.AppCustomization.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 60 * 60 * 1000,
    cacheTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2,
    enabled: !!currentUser
  });

  const widgets = useMemo(() => {
    if (!layoutConfig) return DEFAULT_WIDGETS;
    const config = layoutConfig.widgets || DEFAULT_WIDGETS;
    return config.sort((a, b) => a.order - b.order);
  }, [layoutConfig]);

  const getWidget = (id) => widgets.find(w => w.id === id) || DEFAULT_WIDGETS.find(w => w.id === id);

  const fetchBurnStatus = useCallback(async () => {
    try {
      // Check if we have today's data in localStorage
      const storedData = localStorage.getItem('burnStatus');
      if (storedData) {
        const { date, canBurn } = JSON.parse(storedData);
        const today = format(new Date(), 'yyyy-MM-dd');
        if (date === today) {
          // Use cached data from today
          setBurnStatus({ canBurn, loading: false });
          return;
        }
      }

      // Fetch new data
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Get the wind forecast for ${location} from AccuWeather.

What is the MAXIMUM wind speed and MAXIMUM wind gust speed forecasted for the ENTIRE day today (from now until midnight)?

Look at the hourly forecast and find the highest sustained wind speed and highest gust speed expected at any point today.

Use ONLY AccuWeather data.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            max_wind_speed: { type: "number", description: "Highest forecasted sustained wind speed in mph for today" },
            max_gust_speed: { type: "number", description: "Highest forecasted wind gust in mph for today, 0 if no gusts expected" }
          }
        }
      });
      const maxWind = Math.max(result.max_wind_speed || 0, result.max_gust_speed || 0);
      const canBurn = maxWind < burnThreshold;
      
      // Store result with today's date
      localStorage.setItem('burnStatus', JSON.stringify({
        date: format(new Date(), 'yyyy-MM-dd'),
        canBurn
      }));
      
      setBurnStatus({ canBurn, loading: false });
    } catch (error) {
      setBurnStatus({ canBurn: null, loading: false });
    }
  }, [location, burnThreshold]);

  useEffect(() => {
    if (location) {
      fetchBurnStatus();
    }
  }, [location, fetchBurnStatus]);

  const hasActiveAlert = alerts.some(a => !isPast(new Date(a.expires_at)));

  const headerText = appCustomization?.header_text || 'Bentonville Fire Hub';
  const headerSubtitle = appCustomization?.header_subtitle || 'Fire & EMS Operations Center';
  const logoUrl = appCustomization?.logo_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/155d70d43_CroptheBentonville.png';
  const backgroundUrl = appCustomization?.background_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/0e38aa6fb_BFDStation.jpg';
  const showDateWidget = appCustomization?.show_date_widget !== false;

  return (
    <div {...swipeHandlers} className="min-h-screen md:overflow-auto overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 bg-cover bg-center bg-no-repeat bg-fixed relative" style={{ backgroundImage: `url('${backgroundUrl}')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      {/* Overlay gradient for better readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-900/70 to-slate-950/90 pointer-events-none" />
      
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`relative z-10 backdrop-blur-xl border-b border-white/10 shadow-2xl shadow-black/20 ${isHoliday ? decorations.headerOverlay : ''} bg-gradient-to-r ${decorations.headerBg || 'from-slate-950/60 to-slate-900/60'}`}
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
              
              {[
                { to: 'Events', icon: Calendar, color: 'text-amber-400', hoverBg: 'hover:bg-amber-500/10 hover:border-amber-500/30' },
                { to: 'Weather', icon: Cloud, color: 'text-sky-400', hoverBg: 'hover:bg-sky-500/10 hover:border-sky-500/30', alert: hasActiveAlert },
              ].map(({ to, icon: Icon, color, hoverBg, alert }) => (
                <Link key={to} to={createPageUrl(to)}>
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`relative p-2 sm:p-2.5 bg-slate-800/50 ${hoverBg} rounded-xl transition-all duration-300 border border-white/10 shadow-lg`}
                  >
                    <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${color}`} />
                    {alert && (
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                      </span>
                    )}
                  </motion.button>
                </Link>
              ))}
              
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

      {/* Date - Mobile Only (under header) */}
      {showDateWidget && (
        <div className="relative md:hidden bg-slate-900/40 backdrop-blur-lg border-b border-white/5 py-3 px-4 flex items-center justify-between" style={{ zIndex: 100 }}>
          <div>
            <p className="text-slate-400 text-xs font-medium uppercase tracking-wider">{format(new Date(), 'EEEE')}</p>
            <h2 className="text-lg font-bold text-white tracking-wide">
              {format(new Date(), 'MMMM d, yyyy')}
            </h2>
          </div>
          <QuickLinksMenu />
        </div>
      )}

      {/* Main Content */}
      <div className="relative max-w-7xl mx-auto px-4 md:px-6 pt-16 md:pt-6 pb-4 flex-1 flex flex-col justify-center overflow-hidden">
        {/* Navigation Buttons */}
        <Link to={createPageUrl('DepartmentChecks')}>
          <motion.button
            whileHover={{ scale: 1.1, x: -2 }}
            whileTap={{ scale: 0.95 }}
            className="fixed left-2 sm:left-4 top-1/2 -translate-y-1/2 z-50 p-2 sm:p-3 bg-slate-800/80 hover:bg-slate-700/90 backdrop-blur-xl border border-white/20 rounded-full shadow-2xl shadow-black/30 transition-all"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </motion.button>
        </Link>
        <Link to={createPageUrl('EmployeeScheduler')}>
          <motion.button
            whileHover={{ scale: 1.1, x: 2 }}
            whileTap={{ scale: 0.95 }}
            className="fixed right-2 sm:right-4 top-1/2 -translate-y-1/2 z-50 p-2 sm:p-3 bg-slate-800/80 hover:bg-slate-700/90 backdrop-blur-xl border border-white/20 rounded-full shadow-2xl shadow-black/30 transition-all"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </motion.button>
        </Link>
        {/* Date - Desktop Only */}
        {showDateWidget && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="hidden md:block text-center mb-4 md:mb-10"
          >
            <div className="inline-flex items-center gap-6 px-8 py-4 rounded-2xl bg-slate-900/40 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/20" style={{ position: 'relative', zIndex: 100 }}>
              <div className="text-left">
                <p className="text-slate-400 text-sm font-medium uppercase tracking-widest mb-1">{format(new Date(), 'EEEE')}</p>
                <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent tracking-tight">
                  {format(new Date(), 'MMMM d, yyyy')}
                </h2>
              </div>
              <div className="w-px h-12 bg-gradient-to-b from-transparent via-white/20 to-transparent" />
              <div style={{ position: 'relative', zIndex: 9999 }}>
                <QuickLinksMenu />
              </div>
            </div>
          </motion.div>
        )}

        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-4 md:gap-6 max-w-5xl mx-auto w-full"
        >
          {widgets.filter(w => w.enabled).map((widget) => {
            const sizeClasses = {
              small: 'col-span-1',
              medium: 'col-span-1',
              large: 'col-span-2',
              full: 'col-span-2'
            };
            
            const designClasses = {
              default: '',
              minimal: 'opacity-90',
              compact: 'scale-95',
              expanded: ''
            };

            const heightClasses = {
              small: 'min-h-[100px] md:min-h-[160px]',
              medium: 'min-h-[140px] md:min-h-[220px]',
              large: 'min-h-[160px] md:min-h-[260px]',
              full: ''
            };

            if (widget.id === 'bulletin') {
              return (
                <motion.div key={widget.id} variants={itemVariants} className={designClasses[widget.design]}>
                  <BulletinBoard isAdmin={isAdmin} notificationsEnabled={bulletinNotificationsEnabled} compact={widget.design === 'compact' || widget.design === 'minimal'} />
                </motion.div>
              );
            }

            if (widget.id === 'ems') {
              const emsWidget = getWidget('ems');
              const fireWidget = getWidget('fire');
              const showInRow = emsWidget.size === 'medium' && fireWidget.size === 'medium' && fireWidget.enabled;
              
              if (!showInRow) {
                return (
                  <motion.div key={widget.id} variants={itemVariants} className={designClasses[widget.design]}>
                    <Link to={createPageUrl('EMSProtocols')} className="block h-full">
                      <motion.div 
                        whileHover={{ scale: 1.02, y: -4 }}
                        whileTap={{ scale: 0.98 }}
                        className={`group relative overflow-hidden rounded-2xl h-full ${heightClasses[widget.size]}`}
                      >
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-400 via-blue-500 to-indigo-600 opacity-80 group-hover:opacity-100 transition-opacity duration-500" />
                        <div className="absolute inset-[2px] bg-slate-900/95 backdrop-blur-xl rounded-2xl" />
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                          <div className="absolute inset-0 bg-blue-500/20 blur-xl" />
                        </div>
                        <div className={`relative p-5 md:p-10 h-full flex items-center justify-center ${heightClasses[widget.size]}`}>
                          <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-blue-500/10 via-transparent to-transparent rounded-2xl" />
                          <div className="relative z-10 flex flex-col items-center text-center">
                            <div className={`relative ${widget.size === 'small' ? 'w-12 h-12 md:w-14 md:h-14' : 'w-16 h-16 md:w-20 md:h-20'} mb-4 md:mb-5`}>
                              <div className="absolute inset-0 bg-blue-500/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />
                              <div className="relative w-full h-full rounded-2xl bg-gradient-to-br from-blue-500/30 to-blue-600/20 border border-blue-400/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                                <Activity className={`${widget.size === 'small' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-8 h-8 md:w-10 md:h-10'} text-blue-400`} />
                              </div>
                            </div>
                            <h3 className={`${widget.size === 'small' ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-bold text-white mb-1 tracking-tight`}>EMS</h3>
                            <p className="text-blue-300/70 text-sm md:text-base font-medium">Protocols</p>
                          </div>
                        </div>
                      </motion.div>
                    </Link>
                  </motion.div>
                );
              }
              
              // Render EMS and Fire together in a row
              return (
                <div key="ems-fire-row" className="grid grid-cols-2 gap-4 md:gap-6">
                  <motion.div variants={itemVariants} className={designClasses[emsWidget.design]}>
                    <Link to={createPageUrl('EMSProtocols')} className="block h-full">
                      <motion.div 
                        whileHover={{ scale: 1.02, y: -4 }}
                        whileTap={{ scale: 0.98 }}
                        className={`group relative overflow-hidden rounded-2xl h-full ${heightClasses[emsWidget.size]}`}
                      >
                        <div className={`absolute inset-0 bg-gradient-to-br ${isHoliday ? decorations.primaryColor : 'from-blue-400 via-blue-500 to-indigo-600'} opacity-80 group-hover:opacity-100 transition-opacity duration-500`} />
                        <div className={`absolute inset-[2px] backdrop-blur-xl rounded-2xl ${isHoliday ? `bg-gradient-to-br ${decorations.cardBg}` : 'bg-slate-900/95'}`} />
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                          <div className={`absolute inset-0 bg-${decorations.glowColor || 'blue-500'}/20 blur-xl`} />
                        </div>
                        {isHoliday && <span className="absolute top-3 right-3 text-xl opacity-70 z-20">{decorations.particles?.[0]}</span>}
                        <div className={`relative p-5 md:p-10 h-full flex items-center justify-center ${heightClasses[emsWidget.size]}`}>
                          <div className={`absolute top-0 left-0 w-full h-full bg-gradient-to-br ${isHoliday ? 'from-white/5' : 'from-blue-500/10'} via-transparent to-transparent rounded-2xl`} />
                          <div className="relative z-10 flex flex-col items-center text-center">
                            <div className={`relative ${emsWidget.size === 'small' ? 'w-12 h-12 md:w-14 md:h-14' : 'w-16 h-16 md:w-20 md:h-20'} mb-4 md:mb-5`}>
                              <div className={`absolute inset-0 bg-${decorations.glowColor || 'blue-500'}/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500`} />
                              <div className={`relative w-full h-full rounded-2xl bg-gradient-to-br ${isHoliday ? decorations.primaryColor : 'from-blue-500/30 to-blue-600/20'} border border-white/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 ${decorations.buttonGlow || ''}`}>
                                <Activity className={`${emsWidget.size === 'small' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-8 h-8 md:w-10 md:h-10'} ${isHoliday ? 'text-white' : 'text-blue-400'}`} />
                              </div>
                            </div>
                            <h3 className={`${emsWidget.size === 'small' ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-bold text-white mb-1 tracking-tight`}>EMS</h3>
                            <p className={`${isHoliday ? 'text-white/70' : 'text-blue-300/70'} text-sm md:text-base font-medium`}>Protocols</p>
                          </div>
                        </div>
                      </motion.div>
                    </Link>
                  </motion.div>

                  <motion.div variants={itemVariants} className={designClasses[fireWidget.design]}>
                    <Link to={createPageUrl('FireSOGs')} className="block h-full">
                      <motion.div 
                        whileHover={{ scale: 1.02, y: -4 }}
                        whileTap={{ scale: 0.98 }}
                        className={`group relative overflow-hidden rounded-2xl h-full ${heightClasses[fireWidget.size]}`}
                      >
                        <div className={`absolute inset-0 bg-gradient-to-br ${isHoliday ? decorations.secondaryColor : 'from-orange-400 via-orange-500 to-red-600'} opacity-80 group-hover:opacity-100 transition-opacity duration-500`} />
                        <div className={`absolute inset-[2px] backdrop-blur-xl rounded-2xl ${isHoliday ? `bg-gradient-to-br ${decorations.cardBg}` : 'bg-slate-900/95'}`} />
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                          <div className={`absolute inset-0 bg-${decorations.glowColor || 'orange-500'}/20 blur-xl`} />
                        </div>
                        {isHoliday && <span className="absolute top-3 right-3 text-xl opacity-70 z-20">{decorations.particles?.[1]}</span>}
                        <div className={`relative p-5 md:p-10 h-full flex items-center justify-center ${heightClasses[fireWidget.size]}`}>
                          <div className={`absolute top-0 left-0 w-full h-full bg-gradient-to-br ${isHoliday ? 'from-white/5' : 'from-orange-500/10'} via-transparent to-transparent rounded-2xl`} />
                          <div className="relative z-10 flex flex-col items-center text-center">
                            <div className={`relative ${fireWidget.size === 'small' ? 'w-12 h-12 md:w-14 md:h-14' : 'w-16 h-16 md:w-20 md:h-20'} mb-4 md:mb-5`}>
                              <div className={`absolute inset-0 bg-${decorations.glowColor || 'orange-500'}/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500`} />
                              <div className={`relative w-full h-full rounded-2xl bg-gradient-to-br ${isHoliday ? decorations.secondaryColor : 'from-orange-500/30 to-red-600/20'} border border-white/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 ${decorations.buttonGlow || ''}`}>
                                <Flame className={`${fireWidget.size === 'small' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-8 h-8 md:w-10 md:h-10'} ${isHoliday ? 'text-white' : 'text-orange-400'}`} />
                              </div>
                            </div>
                            <h3 className={`${fireWidget.size === 'small' ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-bold text-white mb-1 tracking-tight`}>Fire</h3>
                            <p className={`${isHoliday ? 'text-white/70' : 'text-orange-300/70'} text-sm md:text-base font-medium`}>SOGs</p>
                          </div>
                        </div>
                      </motion.div>
                    </Link>
                  </motion.div>
                </div>
              );
            }

            // Skip fire if it was already rendered with EMS
            if (widget.id === 'fire') {
              const emsWidget = getWidget('ems');
              if (emsWidget.size === 'medium' && widget.size === 'medium' && emsWidget.enabled) {
                return null;
              }
              return (
                <motion.div key={widget.id} variants={itemVariants} className={designClasses[widget.design]}>
                  <Link to={createPageUrl('FireSOGs')} className="block h-full">
                    <motion.div 
                      whileHover={{ scale: 1.02, y: -4 }}
                      whileTap={{ scale: 0.98 }}
                      className={`group relative overflow-hidden rounded-2xl h-full ${heightClasses[widget.size]}`}
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-orange-400 via-orange-500 to-red-600 opacity-80 group-hover:opacity-100 transition-opacity duration-500" />
                      <div className="absolute inset-[2px] bg-slate-900/95 backdrop-blur-xl rounded-2xl" />
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                        <div className="absolute inset-0 bg-orange-500/20 blur-xl" />
                      </div>
                      <div className={`relative p-5 md:p-10 h-full flex items-center justify-center ${heightClasses[widget.size]}`}>
                        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-orange-500/10 via-transparent to-transparent rounded-2xl" />
                        <div className="relative z-10 flex flex-col items-center text-center">
                          <div className={`relative ${widget.size === 'small' ? 'w-12 h-12 md:w-14 md:h-14' : 'w-16 h-16 md:w-20 md:h-20'} mb-4 md:mb-5`}>
                            <div className="absolute inset-0 bg-orange-500/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />
                            <div className="relative w-full h-full rounded-2xl bg-gradient-to-br from-orange-500/30 to-red-600/20 border border-orange-400/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                              <Flame className={`${widget.size === 'small' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-8 h-8 md:w-10 md:h-10'} text-orange-400`} />
                            </div>
                          </div>
                          <h3 className={`${widget.size === 'small' ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-bold text-white mb-1 tracking-tight`}>Fire</h3>
                          <p className="text-orange-300/70 text-sm md:text-base font-medium">SOGs</p>
                        </div>
                      </div>
                    </motion.div>
                  </Link>
                </motion.div>
              );
            }

            if (widget.id === 'training') {
              return (
                <motion.div key={widget.id} variants={itemVariants} className={designClasses[widget.design]}>
                  <Link to={createPageUrl('Training')} className="block">
                    <motion.div 
                      whileHover={{ scale: 1.01, y: -2 }}
                      whileTap={{ scale: 0.99 }}
                      className="group relative overflow-hidden rounded-2xl"
                    >
                      <div className={`absolute inset-0 bg-gradient-to-r ${isHoliday ? decorations.accentColor : 'from-emerald-400 via-emerald-500 to-teal-600'} opacity-80 group-hover:opacity-100 transition-opacity duration-500`} />
                      <div className={`absolute inset-[2px] backdrop-blur-xl rounded-2xl ${isHoliday ? `bg-gradient-to-br ${decorations.cardBg}` : 'bg-slate-900/95'}`} />
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                        <div className={`absolute inset-0 bg-${decorations.glowColor || 'emerald-500'}/20 blur-xl`} />
                      </div>
                      {isHoliday && <span className="absolute top-3 right-3 text-xl opacity-70 z-20">{decorations.particles?.[2]}</span>}
                      <div className={`relative ${widget.size === 'small' ? 'p-3 md:p-4' : 'p-5 md:p-6'}`}>
                        <div className={`absolute top-0 left-0 w-full h-full bg-gradient-to-br ${isHoliday ? 'from-white/5' : 'from-emerald-500/10'} via-transparent to-transparent rounded-2xl`} />
                        <div className="relative z-10 flex items-center justify-center gap-4">
                          <div className={`relative ${widget.size === 'small' ? 'w-10 h-10 md:w-12 md:h-12' : 'w-12 h-12 md:w-14 md:h-14'}`}>
                            <div className={`absolute inset-0 bg-${decorations.glowColor || 'emerald-500'}/30 rounded-xl blur-lg group-hover:blur-xl transition-all duration-500`} />
                            <div className={`relative w-full h-full rounded-xl bg-gradient-to-br ${isHoliday ? decorations.accentColor : 'from-emerald-500/30 to-teal-600/20'} border border-white/30 flex items-center justify-center group-hover:scale-110 transition-transform duration-500 ${decorations.buttonGlow || ''}`}>
                              <BookOpen className={`${widget.size === 'small' ? 'w-5 h-5 md:w-6 md:h-6' : 'w-6 h-6 md:w-7 md:h-7'} ${isHoliday ? 'text-white' : 'text-emerald-400'}`} />
                            </div>
                          </div>
                          <div>
                            <h3 className={`${widget.size === 'small' ? 'text-lg md:text-xl' : 'text-xl md:text-2xl'} font-bold text-white tracking-tight`}>Training</h3>
                            <p className={`${isHoliday ? 'text-white/70' : 'text-emerald-300/70'} text-sm font-medium`}>Resources & Schedule</p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </Link>
                </motion.div>
              );
            }

            return null;
          })}
        </motion.div>
      </div>
    </div>
  );
}