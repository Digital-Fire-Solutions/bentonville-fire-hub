import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Activity, Flame, BookOpen, Cloud, Calendar, AlertTriangle, Loader2, Settings, Shield } from 'lucide-react';
import { format, isPast } from 'date-fns';
import { motion } from 'framer-motion';
import BulletinBoard from '../components/bulletin/BulletinBoard';
import NotificationBell from '../components/notifications/NotificationBell.jsx';

export default function Home() {
  const [burnStatus, setBurnStatus] = useState({ canBurn: null, loading: true });
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const checkAdmin = async () => {
      const user = await base44.auth.me();
      setIsAdmin(user?.role === 'admin');
      setCurrentUser(user);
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
    enabled: !!currentUser?.email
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
    refetchInterval: 60000
  });

  useEffect(() => {
    const fetchBurnStatus = async () => {
      try {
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
        setBurnStatus({ canBurn: maxWind < burnThreshold, loading: false });
      } catch (error) {
        setBurnStatus({ canBurn: null, loading: false });
      }
    };
    if (location) {
      fetchBurnStatus();
    }
  }, [location, burnThreshold]);

  const hasActiveAlert = alerts.some(a => !isPast(new Date(a.expires_at)));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 md:bg-cover md:bg-center md:bg-no-repeat" style={{ backgroundImage: window.innerWidth >= 768 ? `url('https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/0e38aa6fb_BFDStation.jpg')` : `url('https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/1934e0186_BFDStation1unedited.jpg')`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      {/* Header */}
      <div className="bg-slate-950/70 backdrop-blur-sm border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center gap-1">
                <img 
                                      src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/691e6615851305b0a2ce7c54/1934e0186_BFDStation1unedited.jpg" 
                                      alt="BFD Logo"
                                      className="w-12 h-12 rounded-lg object-cover"
                                    />
                {isAdmin && (
                  <Link to={createPageUrl('AdminDashboard')}>
                    <button className="px-2 py-1 bg-purple-600/20 hover:bg-purple-600/30 rounded text-xs text-purple-400 border border-purple-600/50 transition-colors">
                      Admin
                    </button>
                  </Link>
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Bentonville Fire Hub</h1>
                <p className="text-slate-400 text-sm">Fire & EMS</p>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              {/* Burn Status Box */}
              <a 
                href="https://gis.bentonvillear.com/portal/apps/webappviewer/index.html?id=4089e936c5ad4e93a9c1af0f46adfc28"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-3 bg-slate-800/70 hover:bg-slate-700/70 rounded-lg border border-slate-600/50 transition-colors cursor-pointer"
              >
                <span className="text-slate-400 text-xs sm:text-sm font-medium">Burn</span>
                {burnStatus.loading ? (
                  <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
                ) : burnStatus.canBurn === null ? (
                  <span className="text-slate-400 text-xs sm:text-sm font-bold">--</span>
                ) : burnStatus.canBurn ? (
                  <span className="text-green-400 text-xs sm:text-sm font-bold">Yes</span>
                ) : (
                  <span className="text-red-400 text-xs sm:text-sm font-bold">No</span>
                )}
              </a>
              <Link to={createPageUrl('Events')}>
                <button className="p-2 sm:px-4 sm:py-3 bg-slate-800/70 hover:bg-slate-700/70 rounded-lg transition-colors border border-slate-600/50">
                  <Calendar className="w-5 h-5 text-amber-400" />
                </button>
              </Link>
              <Link to={createPageUrl('Weather')}>
                <button className="p-2 sm:px-4 sm:py-3 bg-slate-800/70 hover:bg-slate-700/70 rounded-lg transition-colors border border-slate-600/50 relative">
                  <Cloud className="w-5 h-5 text-sky-400" />
                  {hasActiveAlert && (
                    <AlertTriangle className="w-4 h-4 text-red-500 absolute -top-1 -right-1 animate-pulse" />
                  )}
                </button>
              </Link>
              {currentUser && (
                <NotificationBell userEmail={currentUser.email} />
              )}

              <Link to={createPageUrl('Profile')}>
                <button className="p-2 sm:px-4 sm:py-3 bg-slate-800/70 hover:bg-slate-700/70 rounded-lg transition-colors border border-slate-600/50">
                  <Settings className="w-5 h-5 text-slate-400" />
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Date - Mobile Only (under header) */}
      <div className="md:hidden bg-slate-900/60 backdrop-blur-sm border-b border-slate-700/50 py-2 text-center">
        <h2 className="text-lg font-bold text-white tracking-wide">
          {format(new Date(), 'EEEE, MMMM d, yyyy')}
        </h2>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 pt-4 md:pt-10 pb-4 min-h-[calc(100vh-88px)] flex flex-col justify-center">
                {/* Date - Desktop Only */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="hidden md:block text-center mb-2 md:mb-12"
                >
                  <div className="inline-block px-6 py-3 rounded-xl bg-slate-900/60 backdrop-blur-sm border border-slate-700/50">
                    <h2 className="text-2xl md:text-4xl font-bold text-white tracking-wide">
                      {format(new Date(), 'EEEE, MMMM d, yyyy')}
                    </h2>
                  </div>
                </motion.div>

        <div className="flex flex-col gap-3 md:gap-8 max-w-5xl mx-auto w-full">
          {/* Bulletin Board */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <BulletinBoard isAdmin={isAdmin} notificationsEnabled={bulletinNotificationsEnabled} />
          </motion.div>

          {/* EMS & Fire Row */}
          <div className="grid grid-cols-2 gap-4 md:gap-8">
            {/* EMS Button */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <Link to={createPageUrl('EMSProtocols')} className="block h-full">
                <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 p-[2px] hover:shadow-2xl hover:shadow-blue-500/25 transition-all duration-300 h-full active:scale-[0.98]">
                  <div className="relative bg-slate-900/80 backdrop-blur-sm rounded-2xl p-4 md:p-12 h-full flex items-center justify-center min-h-[120px] md:min-h-[240px]">
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent rounded-2xl"></div>
                    <div className="relative z-10 flex flex-col items-center text-center">
                      <div className="w-14 h-14 md:w-24 md:h-24 mb-4 md:mb-6 rounded-2xl bg-blue-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <Activity className="w-7 h-7 md:w-12 md:h-12 text-blue-400" />
                      </div>
                      <h3 className="text-2xl md:text-4xl font-bold text-white mb-1">EMS</h3>
                      <p className="text-slate-400 text-sm md:text-lg">Protocols</p>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>

            {/* Fire Button */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
            >
              <Link to={createPageUrl('FireSOGs')} className="block h-full">
                <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 p-[2px] hover:shadow-2xl hover:shadow-orange-500/25 transition-all duration-300 h-full active:scale-[0.98]">
                  <div className="relative bg-slate-900/80 backdrop-blur-sm rounded-2xl p-4 md:p-12 h-full flex items-center justify-center min-h-[120px] md:min-h-[240px]">
                    <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 to-transparent rounded-2xl"></div>
                    <div className="relative z-10 flex flex-col items-center text-center">
                      <div className="w-14 h-14 md:w-24 md:h-24 mb-4 md:mb-6 rounded-2xl bg-orange-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                        <Flame className="w-7 h-7 md:w-12 md:h-12 text-orange-400" />
                      </div>
                      <h3 className="text-2xl md:text-4xl font-bold text-white mb-1">Fire</h3>
                      <p className="text-slate-400 text-sm md:text-lg">SOGs</p>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          </div>

          {/* Training Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <Link to={createPageUrl('Training')} className="block">
              <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-[2px] hover:shadow-2xl hover:shadow-emerald-500/25 transition-all duration-300 active:scale-[0.99]">
                <div className="relative bg-slate-900/80 backdrop-blur-sm rounded-2xl p-5 md:p-6">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent rounded-2xl"></div>
                  <div className="relative z-10 flex items-center justify-center gap-4">
                    <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl bg-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <BookOpen className="w-6 h-6 md:w-7 md:h-7 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="text-xl md:text-2xl font-bold text-white">Training</h3>
                      <p className="text-slate-400 text-sm">Resources & Schedule</p>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>

        </div>
      </div>
    </div>
  );
}