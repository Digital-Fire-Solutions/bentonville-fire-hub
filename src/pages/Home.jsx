import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Activity, Flame, BookOpen, Cloud, Calendar, Loader2, Settings, Hospital, Trash2, Plus } from 'lucide-react';
import { isPast } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { useSwipeable } from 'react-swipeable';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import NotificationBell from '../components/notifications/NotificationBell.jsx';
import QuickLinksMenu from '../components/home/QuickLinksMenu';
import NewsTicker from '../components/home/NewsTicker';
import GridWidget from '../components/home/GridWidget';
import AddWidgetModal from '../components/dashboard/AddWidgetModal';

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
  { id: 'bulletin', name: 'Bulletin Board', width: 4, height: 2, x: 0, y: 0 },
  { id: 'ems', name: 'EMS Protocols', width: 2, height: 2, x: 0, y: 2 },
  { id: 'fire', name: 'Fire SOGs', width: 2, height: 2, x: 2, y: 2 },
  { id: 'training', name: 'Training', width: 4, height: 2, x: 0, y: 4 },
];

export default function Home() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [sortedWidgets, setSortedWidgets] = useState([]);
  const [showAddWidget, setShowAddWidget] = useState(false);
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

  const { data: preferences, isLoading: prefsLoading } = useQuery({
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
    return (preferences?.dashboard_widgets || DEFAULT_WIDGETS).filter(w => {
      // Apply feature toggles
      const getToggle = (name) => {
        const toggle = featureToggles.find(t => t.feature_name === name && t.feature_category === 'general');
        return toggle !== undefined ? toggle.is_enabled : true;
      };
      
      const toggleMap = {
        'ems': 'EMS Protocols Button',
        'fire': 'Fire SOGs Button',
        'training': 'Training Button',
        'bulletin': 'Bulletin Board'
      };
      
      return getToggle(toggleMap[w.id] || w.id);
    });
  }, [preferences?.dashboard_widgets, featureToggles]);

  // Update sortedWidgets when widgets change
  useEffect(() => {
    setSortedWidgets(widgets);
  }, [widgets]);

  // Mutation to save widget layout
  const saveWidgetLayout = useMutation({
    mutationFn: async (widgets) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, { 
          dashboard_widgets: widgets 
        });
      } else if (currentUser?.email) {
        return base44.entities.UserPreferences.create({ 
          dashboard_widgets: widgets 
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['user-preferences', currentUser?.email]);
    }
  });

  const handleDragEnd = (result) => {
    const { source, destination } = result;
    if (!destination) return;

    const newWidgets = Array.from(sortedWidgets);
    const [movedWidget] = newWidgets.splice(source.index, 1);
    newWidgets.splice(destination.index, 0, movedWidget);

    setSortedWidgets(newWidgets);
    saveWidgetLayout.mutate(newWidgets);
  };

  const handleAddWidget = (widget) => {
    const newWidget = {
      id: widget.id,
      name: widget.name,
      width: 2,
      height: 2,
      x: 0,
      y: 0
    };
    const updated = [...sortedWidgets, newWidget];
    setSortedWidgets(updated);
    saveWidgetLayout.mutate(updated);
    setShowAddWidget(false);
  };

  const handleDeleteWidget = (widgetId) => {
    const updated = sortedWidgets.filter(w => w.id !== widgetId);
    setSortedWidgets(updated);
    saveWidgetLayout.mutate(updated);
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
  const hospitalDebounceTimer = useRef(null);
  
  useEffect(() => {
    const fetchHospitals = async () => {
      try {
        const data = await base44.entities.Hospital.filter({ is_active: true }, 'order', 50);
        setHospitals(data);
      } catch (error) {
        console.error('Failed to fetch hospitals:', error);
      }
    };
    
    fetchHospitals();

    const unsubscribe = base44.entities.Hospital.subscribe((event) => {
      if (event.type === 'update' || event.type === 'delete' || event.type === 'create') {
        // Debounce the fetch to prevent rate limiting
        if (hospitalDebounceTimer.current) {
          clearTimeout(hospitalDebounceTimer.current);
        }
        hospitalDebounceTimer.current = setTimeout(() => {
          fetchHospitals();
        }, 500);
      }
    });

    return () => {
      unsubscribe();
      if (hospitalDebounceTimer.current) {
        clearTimeout(hospitalDebounceTimer.current);
      }
    };
  }, []);

  const hasDivert = hospitals.some(h => h.status === 'divert');
  const hasDelay = hospitals.some(h => h.status === 'delay');

  const headerText = appCustomization?.header_text || 'Bentonville Fire Hub';
  const headerSubtitle = appCustomization?.header_subtitle || 'Fire & EMS Operations Center';
  const logoUrl = appCustomization?.logo_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/155d70d43_CroptheBentonville.png';
  const backgroundUrl = appCustomization?.background_url || 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/0e38aa6fb_BFDStation.jpg';
  const showDateWidget = appCustomization?.show_date_widget !== false;

  return (
    <PageContainer {...swipeHandlers} className="bg-slate-950 bg-cover bg-center bg-no-repeat bg-fixed relative" style={{ backgroundImage: `url('${backgroundUrl}')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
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


      <ChatBubble />
    </PageContainer>
  );
}