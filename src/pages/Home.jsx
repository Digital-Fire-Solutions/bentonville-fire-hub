import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Activity, Flame, BookOpen, Cloud, Calendar, Loader2, Settings, Hospital, Trash2 } from 'lucide-react';
import { isPast } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { useSwipeable } from 'react-swipeable';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import NotificationBell from '../components/notifications/NotificationBell.jsx';
import QuickLinksMenu from '../components/home/QuickLinksMenu';
import NewsTicker from '../components/home/NewsTicker';
import WidgetRenderer from '../components/home/WidgetRenderer';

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

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } }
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
  const [isEditMode, setIsEditMode] = useState(false);
  const [sortedWidgets, setSortedWidgets] = useState([]);
  const longPressTimer = useRef(null);
  const { themeId, decorations, isHoliday } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const swipeHandlers = useSwipeable({
    onSwipedRight: () => navigate(createPageUrl('DepartmentChecks')),
    onSwipedLeft: () => navigate(createPageUrl('EmployeeScheduler')),
    preventScrollOnSwipe: true,
    trackMouse: false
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
    refetchInterval: 15 * 60 * 1000,
    staleTime: 10 * 60 * 1000,
    cacheTime: 60 * 60 * 1000,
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
    cacheTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2
  });

  const { data: featureToggles = [] } = useQuery({
    queryKey: ['feature-toggles'],
    queryFn: () => base44.entities.FeatureToggle.list(),
    staleTime: 0, // Always consider stale - check for updates immediately
    refetchOnWindowFocus: true,
    refetchInterval: 2000, // Poll every 2 seconds
    initialData: []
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
    retry: 2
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

  // Update sortedWidgets when widgets change
  useEffect(() => {
    setSortedWidgets(widgets);
  }, [widgets]);

  // Mutation to save widget order
  const saveWidgetOrder = useMutation({
    mutationFn: async (newOrder) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, { 
          dashboard_widgets: newOrder 
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['user-preferences']);
    }
  });

  const handleDragEnd = (result) => {
    const { source, destination } = result;
    if (!destination) return;

    const newWidgets = Array.from(sortedWidgets);
    const [movedWidget] = newWidgets.splice(source.index, 1);
    newWidgets.splice(destination.index, 0, movedWidget);

    const reorderedWidgets = newWidgets.map((w, idx) => ({ ...w, order: idx }));
    setSortedWidgets(reorderedWidgets);
    saveWidgetOrder.mutate(reorderedWidgets);
  };

  const handleLongPress = useCallback(() => {
    setIsEditMode(true);
  }, []);

  const handleMouseDown = useCallback(() => {
    longPressTimer.current = setTimeout(handleLongPress, 500);
  }, [handleLongPress]);

  const handleMouseUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }
  }, []);

  const handleTouchStart = useCallback(() => {
    longPressTimer.current = setTimeout(handleLongPress, 500);
  }, [handleLongPress]);

  const handleTouchEnd = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }
  }, []);

  const getWidget = (id) => widgets.find(w => w.id === id) || DEFAULT_WIDGETS.find(w => w.id === id);

  // Query hourly weather data for burn status
  const { data: hourlyWeather } = useQuery({
    queryKey: ['hourly-weather'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getHourlyWeather');
      return response.data;
    },
    staleTime: 6 * 60 * 60 * 1000,
    refetchInterval: 6 * 60 * 60 * 1000
  });

  const burnStatus = React.useMemo(() => {
    if (!hourlyWeather?.forecast) return { canBurn: null, loading: !hourlyWeather };
    
    const hasHighWinds = hourlyWeather.forecast.some(hour => 
      hour.wind_speed > burnThreshold || hour.wind_gust_speed > burnThreshold
    );
    
    return { canBurn: !hasHighWinds, loading: false };
  }, [hourlyWeather, burnThreshold]);

  const hasActiveAlert = alerts.some(a => !isPast(new Date(a.expires_at)));

  // Hospital data for logo color
  const [hospitals, setHospitals] = useState([]);
  
  useEffect(() => {
    const fetchHospitals = async () => {
      const data = await base44.entities.Hospital.filter({ is_active: true }, 'order', 50);
      setHospitals(data);
    };
    fetchHospitals();

    const unsubscribe = base44.entities.Hospital.subscribe((event) => {
      if (event.type === 'update' || event.type === 'delete' || event.type === 'create') {
        fetchHospitals();
      }
    });

    return unsubscribe;
  }, []);

  const hasDivert = hospitals.some(h => h.status === 'divert');
  const hasDelay = hospitals.some(h => h.status === 'delay');

  const headerText = appCustomization?.header_text || 'Bentonville Fire Hub';
  const headerSubtitle = appCustomization?.header_subtitle || 'Fire & EMS Operations Center';
  const logoUrl = appCustomization?.logo_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/155d70d43_CroptheBentonville.png';
  const backgroundUrl = appCustomization?.background_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/0e38aa6fb_BFDStation.jpg';
  const showDateWidget = appCustomization?.show_date_widget !== false;

  return (
    <PageContainer {...swipeHandlers} className="bg-cover bg-center bg-no-repeat bg-fixed relative" style={{ backgroundImage: `url('${backgroundUrl}')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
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
            <div className="flex items-center gap-1 sm:gap-2 justify-end flex-shrink-0">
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
        className="relative max-w-7xl mx-auto px-4 md:px-6 pt-4 pb-8 mb-8"
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Edit Mode Indicator */}
        {isEditMode && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 px-4 py-2 bg-emerald-500/20 border border-emerald-500/50 rounded-lg text-emerald-300 text-sm font-medium text-center"
          >
            Long-press widgets to reorder. Tap buttons to delete.
          </motion.div>
        )}

        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId="widgets">
            {(provided, snapshot) => (
              <motion.div 
                ref={provided.innerRef}
                {...provided.droppableProps}
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="flex flex-col gap-4 md:gap-6 max-w-5xl mx-auto w-full"
              >
                {sortedWidgets.filter(w => w.enabled).map((widget, index) => (
                  <Draggable key={widget.id} draggableId={widget.id} index={index} isDragDisabled={!isEditMode}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...(isEditMode ? provided.dragHandleProps : {})}
                        className={`relative ${snapshot.isDragging ? 'opacity-50' : ''}`}
                      >
                        {isEditMode && (
                          <motion.button
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              const updated = sortedWidgets.filter(w => w.id !== widget.id);
                              setSortedWidgets(updated);
                              saveWidgetOrder.mutate(updated);
                            }}
                            className="absolute -top-2 -right-2 z-20 p-1.5 bg-red-500/80 hover:bg-red-600 rounded-full shadow-lg"
                          >
                            <Trash2 className="w-4 h-4 text-white" />
                          </motion.button>
                        )}
                        <WidgetRenderer widget={widget} isHoliday={isHoliday} decorations={decorations} />
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </motion.div>
            )}
          </Droppable>
        </DragDropContext>
      </div>

      {/* Old render fallback - keeping widget render logic separate */}
      <div className="hidden">
        {sortedWidgets.filter(w => w.enabled).map((widget) => {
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

            if (widget.id === 'bulletin') return null;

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
      <ChatBubble />
    </PageContainer>
  );
}