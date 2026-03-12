import React, { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, CloudSnow, Wind, Droplets, Thermometer, Loader2, AlertTriangle, X, Plus, ExternalLink, Radar, Eye, RefreshCw, Clock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { addHours, isPast, format } from 'date-fns';
import { motion } from 'framer-motion';
import NotificationService from '../notifications/NotificationService';

export default function WeatherWidget({ isAdmin = false }) {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [burnOverride, setBurnOverride] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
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
    enabled: !!currentUser?.email
  });

  const location = preferences?.location || 'Bentonville, Arkansas';
  const tempUnit = preferences?.temperature_unit || 'fahrenheit';
  const speedUnit = preferences?.speed_unit || 'mph';
  const alertsEnabled = preferences?.weather_alerts_enabled ?? true;
  const refreshInterval = (preferences?.auto_refresh_interval || 10) * 60 * 1000;

  const { data: alerts = [] } = useQuery({
    queryKey: ['weather-alerts'],
    queryFn: () => base44.entities.WeatherAlert.filter({ is_active: true })
  });

  const { data: hourlyWeather } = useQuery({
    queryKey: ['hourly-weather'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getHourlyWeather');
      return response.data;
    },
    staleTime: 6 * 60 * 60 * 1000,
    refetchInterval: 6 * 60 * 60 * 1000
  });

  const { data: burnStatusData } = useQuery({
    queryKey: ['burn-status'],
    queryFn: async () => {
      const statuses = await base44.entities.BurnStatus.list();
      return statuses[0] || null;
    }
  });

  useEffect(() => {
    if (burnStatusData?.override_status !== undefined) {
      setBurnOverride(burnStatusData.override_status);
    }
  }, [burnStatusData]);

  const updateBurnOverrideMutation = useMutation({
    mutationFn: async (newStatus) => {
      const user = await base44.auth.me();
      if (burnStatusData?.id) {
        if (newStatus === null) {
          await base44.entities.BurnStatus.delete(burnStatusData.id);
        } else {
          await base44.entities.BurnStatus.update(burnStatusData.id, {
            override_status: newStatus,
            set_by: user.email,
            set_by_name: user.full_name
          });
        }
      } else {
        await base44.entities.BurnStatus.create({
          override_status: newStatus,
          set_by: user.email,
          set_by_name: user.full_name
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['burn-status']);
    }
  });

  // Filter out expired alerts
  const activeAlerts = alerts.filter(a => !isPast(new Date(a.expires_at)));

  const createAlertMutation = useMutation({
    mutationFn: (data) => base44.entities.WeatherAlert.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['weather-alerts']);
      setAlertMessage('');
      setShowAlertForm(false);
    }
  });

  const removeAlertMutation = useMutation({
    mutationFn: (id) => base44.entities.WeatherAlert.update(id, { is_active: false }),
    onSuccess: () => queryClient.invalidateQueries(['weather-alerts'])
  });

  const alertExpirationHours = preferences?.alert_expiration_hours || 12;

  const handleCreateAlert = async () => {
    if (!alertMessage.trim()) return;
    await createAlertMutation.mutateAsync({
      message: alertMessage,
      expires_at: addHours(new Date(), alertExpirationHours).toISOString(),
      is_active: true
    });
    // Send notification to subscribed users
    await NotificationService.sendWeatherAlert(
      'Weather Alert',
      alertMessage,
      'high'
    );
  };

  const fetchWeather = async () => {
    setLoading(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Get the current weather data from this specific AccuWeather page: https://www.accuweather.com/en/us/bentonville/72712/weather-forecast/331850

Extract the EXACT values shown on that page for Bentonville, AR 72712:
- Current temperature (the big temperature number shown)
- RealFeel temperature
- Current conditions/weather description
- Humidity %
- Wind speed in mph (exactly as shown, e.g. "SSW 12 mph" means 12 mph from SSW)
- Wind gusts in mph (if shown, otherwise 0)
- Wind direction
- Visibility
- Today's High temperature
- Today's Low temperature
- Today's forecast description

Return the EXACT numbers from AccuWeather, do not estimate or average.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            temperature: { type: "number", description: "Current temperature in Fahrenheit" },
            feels_like: { type: "number", description: "RealFeel temperature in Fahrenheit" },
            conditions: { type: "string", description: "Current weather conditions" },
            humidity: { type: "number", description: "Humidity percentage" },
            wind_speed: { type: "number", description: "Wind speed in mph" },
            wind_gust: { type: "number", description: "Wind gust in mph, 0 if not shown" },
            wind_direction: { type: "string", description: "Wind direction (N, NE, E, SE, S, SW, W, NW, etc.)" },
            visibility: { type: "number", description: "Visibility in miles" },
            high: { type: "number", description: "Today's high in Fahrenheit" },
            low: { type: "number", description: "Today's low in Fahrenheit" },
            forecast: { type: "string", description: "Today's forecast description" }
          }
        }
      });
      setWeather(result);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Failed to fetch weather:', error);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (location) {
      fetchWeather();
      const interval = setInterval(fetchWeather, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [location, refreshInterval]);

  const getWeatherIcon = (conditions, size = 'large') => {
    const c = conditions?.toLowerCase() || '';
    const sizeClass = size === 'large' ? 'w-20 h-20' : 'w-16 h-16';
    if (c.includes('rain') || c.includes('shower')) return <CloudRain className={`${sizeClass} text-blue-400 drop-shadow-lg`} />;
    if (c.includes('snow')) return <CloudSnow className={`${sizeClass} text-slate-200 drop-shadow-lg`} />;
    if (c.includes('cloud') || c.includes('overcast')) return <Cloud className={`${sizeClass} text-slate-400 drop-shadow-lg`} />;
    return <Sun className={`${sizeClass} text-yellow-400 drop-shadow-lg`} />;
  };

  const radarUrl = "https://www.accuweather.com/en/us/bentonville/72712/weather-radar/331850";

  // Calculate burn status based on hourly forecast
  const burnStatus = React.useMemo(() => {
    // If admin has set an override, use that
    if (burnOverride !== null) return burnOverride;
    
    if (!hourlyWeather?.forecast) return null;
    
    const threshold = preferences?.burn_threshold || 10;
    
    console.log('Burn Status Check:', {
      threshold,
      forecast: hourlyWeather.forecast.map(h => ({
        time: h.time,
        wind_speed: h.wind_speed,
        wind_gust_speed: h.wind_gust_speed
      }))
    });
    
    const hasHighWinds = hourlyWeather.forecast.some(hour => 
      hour.wind_speed > threshold || hour.wind_gust_speed > threshold
    );
    
    console.log('Has High Winds:', hasHighWinds, 'Burn Status:', !hasHighWinds);
    
    return !hasHighWinds;
  }, [hourlyWeather, preferences?.burn_threshold, burnOverride]);

  if (loading && !weather) {
    return (
      <div className="bg-gradient-to-br from-slate-900/80 via-slate-800/60 to-slate-900/80 backdrop-blur-xl rounded-2xl border border-white/10 p-12 flex flex-col items-center justify-center shadow-2xl">
        <div className="relative">
          <div className="absolute inset-0 bg-sky-500/20 rounded-full blur-xl animate-pulse" />
          <Loader2 className="w-12 h-12 text-sky-400 animate-spin relative" />
        </div>
        <p className="text-slate-400 mt-4 text-sm">Loading weather data...</p>
      </div>
    );
  }

  if (!weather) {
    return (
      <div className="bg-gradient-to-br from-slate-900/80 via-slate-800/60 to-slate-900/80 backdrop-blur-xl rounded-2xl border border-white/10 p-12 text-center shadow-2xl">
        <Cloud className="w-20 h-20 text-slate-600 mx-auto mb-4" />
        <p className="text-slate-400 text-lg">Unable to load weather data</p>
        <button onClick={fetchWeather} className="mt-4 text-sky-400 hover:text-sky-300 text-sm flex items-center gap-2 mx-auto">
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-slate-900/80 via-slate-800/60 to-slate-900/80 backdrop-blur-xl rounded-2xl border border-white/10 overflow-hidden shadow-2xl shadow-black/20"
    >
      {/* Active Alerts */}
      {alertsEnabled && activeAlerts.length > 0 && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-gradient-to-r from-red-600/20 via-red-500/15 to-red-600/20 border-b border-red-500/30 p-4"
        >
          {activeAlerts.map((alert) => (
            <div key={alert.id} className="flex items-start gap-3">
              <div className="relative">
                <div className="absolute inset-0 bg-red-500/30 rounded-full blur-md animate-pulse" />
                <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5 relative" />
              </div>
              <div className="flex-1">
                <p className="text-red-200 font-semibold">Weather Alert</p>
                <p className="text-red-100/90">{alert.message}</p>
              </div>
              {isAdmin && (
                <button onClick={() => removeAlertMutation.mutate(alert.id)} className="text-red-400 hover:text-red-300 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          ))}
        </motion.div>
      )}

      {/* Admin Alert Creation */}
      {isAdmin && (
        <div className="p-4 border-b border-white/5">
          {showAlertForm ? (
            <div className="space-y-3">
              <Textarea
                placeholder="Enter weather alert message..."
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                className="bg-slate-800/50 border-slate-600/50 text-white placeholder:text-slate-500 rounded-xl"
              />
              <div className="flex gap-2">
                <Button onClick={handleCreateAlert} className="bg-red-600 hover:bg-red-700 rounded-xl" disabled={createAlertMutation.isPending}>
                  <AlertTriangle className="w-4 h-4 mr-2" /> Send Alert
                </Button>
                <Button variant="outline" onClick={() => setShowAlertForm(false)} className="border-slate-600 rounded-xl">
                  Cancel
                </Button>
              </div>
              <p className="text-xs text-slate-500">Alert will expire in 12 hours</p>
            </div>
          ) : (
            <Button onClick={() => setShowAlertForm(true)} variant="outline" className="border-red-500/30 text-red-400 hover:bg-red-600/20 rounded-xl">
              <Plus className="w-4 h-4 mr-2" /> Create Weather Alert
            </Button>
          )}
        </div>
      )}

      {/* Main Weather Display */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-sky-500/20 via-blue-600/10 to-indigo-700/20" />
        <div className="absolute top-0 right-0 w-64 h-64 bg-sky-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-600/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />
        
        <div className="relative p-6 md:p-8">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight">{location}</h2>
              <p className="text-sky-300/80 font-medium mt-1">{weather.conditions}</p>
            </div>
            <motion.div
              animate={{ rotate: [0, 5, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              {getWeatherIcon(weather.conditions)}
            </motion.div>
          </div>
          
          <div className="flex items-end gap-4">
            <span className="text-7xl md:text-8xl font-bold bg-gradient-to-b from-white to-slate-300 bg-clip-text text-transparent tracking-tighter">
              {tempUnit === 'celsius' ? Math.round((weather.temperature - 32) * 5/9) : Math.round(weather.temperature)}°
            </span>
            <div className="text-slate-300/80 mb-3 space-y-1">
              <p className="flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-sky-400" />
                Feels like {tempUnit === 'celsius' ? Math.round((weather.feels_like - 32) * 5/9) : Math.round(weather.feels_like)}°{tempUnit === 'celsius' ? 'C' : 'F'}
              </p>
              <p className="text-sm">
                <span className="text-red-400">H: {tempUnit === 'celsius' ? Math.round((weather.high - 32) * 5/9) : Math.round(weather.high)}°</span>
                <span className="mx-2 text-slate-500">|</span>
                <span className="text-blue-400">L: {tempUnit === 'celsius' ? Math.round((weather.low - 32) * 5/9) : Math.round(weather.low)}°</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Weather Details Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-6">
        <motion.div 
          whileHover={{ scale: 1.02, y: -2 }}
          className="bg-gradient-to-br from-slate-800/60 to-slate-800/30 backdrop-blur-sm rounded-xl p-4 border border-white/5 shadow-lg"
        >
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <Wind className="w-4 h-4 text-sky-400" />
            <span className="text-sm font-medium">Wind</span>
          </div>
          <p className="text-2xl font-bold text-white">
            {speedUnit === 'kph' ? Math.round(weather.wind_speed * 1.60934) : weather.wind_speed}
            <span className="text-sm font-normal text-slate-400 ml-1">{speedUnit}</span>
          </p>
          <p className="text-sm text-slate-400 mt-1">{weather.wind_direction}</p>
        </motion.div>

        <motion.div 
          whileHover={{ scale: 1.02, y: -2 }}
          className="bg-gradient-to-br from-slate-800/60 to-slate-800/30 backdrop-blur-sm rounded-xl p-4 border border-white/5 shadow-lg"
        >
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <Wind className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-medium">Gusts</span>
          </div>
          <p className="text-2xl font-bold text-white">
            {weather.wind_gust > 0 ? (speedUnit === 'kph' ? Math.round(weather.wind_gust * 1.60934) : weather.wind_gust) : 0}
            <span className="text-sm font-normal text-slate-400 ml-1">{speedUnit}</span>
          </p>
        </motion.div>

        <motion.div 
          whileHover={{ scale: 1.02, y: -2 }}
          className="bg-gradient-to-br from-slate-800/60 to-slate-800/30 backdrop-blur-sm rounded-xl p-4 border border-white/5 shadow-lg"
        >
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <Droplets className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-medium">Humidity</span>
          </div>
          <p className="text-2xl font-bold text-white">
            {weather.humidity}
            <span className="text-sm font-normal text-slate-400 ml-1">%</span>
          </p>
        </motion.div>

        <motion.div 
          whileHover={{ scale: 1.02, y: -2 }}
          className="bg-gradient-to-br from-slate-800/60 to-slate-800/30 backdrop-blur-sm rounded-xl p-4 border border-white/5 shadow-lg"
        >
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <Eye className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-medium">Visibility</span>
          </div>
          <p className="text-2xl font-bold text-white">
            {weather.visibility || 10}
            <span className="text-sm font-normal text-slate-400 ml-1">mi</span>
          </p>
        </motion.div>
      </div>

      {/* Forecast */}
      <div className="px-6 pb-4">
        <div className="bg-gradient-to-br from-slate-800/60 to-slate-800/30 backdrop-blur-sm rounded-xl p-4 border border-white/5">
          <h3 className="text-sm font-medium text-slate-400 mb-2 flex items-center gap-2">
            <Cloud className="w-4 h-4 text-sky-400" />
            Today's Forecast
          </h3>
          <p className="text-white/90 leading-relaxed">{weather.forecast}</p>
        </div>
      </div>

      {/* Hourly Forecast */}
      {hourlyWeather?.forecast && (
        <div className="px-6 pb-4">
          <div className="bg-gradient-to-br from-slate-800/60 to-slate-800/30 backdrop-blur-sm rounded-xl p-4 border border-white/5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-slate-400 flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-400" />
                Hourly Forecast
              </h3>
              {burnStatus !== null && (
                <div className="flex items-center gap-2">
                  <div className={`px-3 py-1 rounded-lg font-semibold text-sm ${
                    burnStatus 
                      ? 'bg-green-600/20 text-green-400 border border-green-500/30' 
                      : 'bg-red-600/20 text-red-400 border border-red-500/30'
                  }`}>
                    Burn: {burnStatus ? 'YES' : 'NO'}
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1.5 bg-slate-700/50 px-2 py-1 rounded-lg border border-slate-600/50">
                      <button
                        onClick={() => {
                          const newStatus = burnOverride === true ? null : true;
                          setBurnOverride(newStatus);
                          updateBurnOverrideMutation.mutate(newStatus);
                        }}
                        className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                          burnOverride === true 
                            ? 'bg-green-600 text-white' 
                            : 'bg-slate-600/50 text-slate-400 hover:bg-slate-600'
                        }`}
                      >
                        YES
                      </button>
                      <button
                        onClick={() => {
                          const newStatus = burnOverride === false ? null : false;
                          setBurnOverride(newStatus);
                          updateBurnOverrideMutation.mutate(newStatus);
                        }}
                        className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                          burnOverride === false 
                            ? 'bg-red-600 text-white' 
                            : 'bg-slate-600/50 text-slate-400 hover:bg-slate-600'
                        }`}
                      >
                        NO
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <div className="flex gap-3 pb-2">
                {hourlyWeather.forecast.map((hour, idx) => {
                  const hourTime = new Date(hour.time);
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex-shrink-0 bg-slate-700/30 rounded-lg p-3 border border-white/5 min-w-[100px]"
                    >
                      <p className="text-xs text-slate-400 text-center mb-2">
                        {format(hourTime, 'ha')}
                      </p>
                      <p className="text-2xl font-bold text-white text-center mb-2">
                        {tempUnit === 'celsius' ? Math.round((hour.temperature - 32) * 5/9) : hour.temperature}°
                      </p>
                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 text-blue-400">
                            <Droplets className="w-3 h-3" />
                            <span>{hour.rain_probability}%</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 text-slate-300">
                            <Wind className="w-3 h-3" />
                            <span>{speedUnit === 'kph' ? Math.round(hour.wind_speed * 1.60934) : hour.wind_speed}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 text-amber-400">
                            <Wind className="w-3 h-3" />
                            <span>{speedUnit === 'kph' ? Math.round(hour.wind_gust_speed * 1.60934) : hour.wind_gust_speed}</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Radar Link */}
      <div className="px-6 pb-4">
        <motion.a
          href={radarUrl}
          target="_blank"
          rel="noopener noreferrer"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          className="flex items-center justify-between bg-gradient-to-r from-emerald-600/20 via-teal-600/15 to-cyan-600/20 hover:from-emerald-600/30 hover:via-teal-600/25 hover:to-cyan-600/30 border border-emerald-500/30 hover:border-emerald-500/50 rounded-xl p-4 transition-all duration-300 group"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-emerald-500/30 rounded-lg blur-md group-hover:blur-lg transition-all" />
              <div className="relative w-10 h-10 bg-gradient-to-br from-emerald-500/30 to-teal-600/20 border border-emerald-400/30 rounded-lg flex items-center justify-center">
                <Radar className="w-5 h-5 text-emerald-400" />
              </div>
            </div>
            <div>
              <p className="text-white font-semibold">Live Radar</p>
              <p className="text-emerald-300/70 text-sm">AccuWeather Radar - Bentonville</p>
            </div>
          </div>
          <ExternalLink className="w-5 h-5 text-emerald-400 group-hover:translate-x-1 transition-transform" />
        </motion.a>
      </div>

      {/* Last Updated */}
      <div className="px-6 pb-5 flex items-center justify-between border-t border-white/5 pt-4 mt-2">
        <p className="text-xs text-slate-500">
          Last updated: {lastUpdated ? lastUpdated.toLocaleTimeString() : 'N/A'}
        </p>
        <button 
          onClick={fetchWeather} 
          disabled={loading}
          className="flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Updating...' : 'Refresh'}
        </button>
      </div>
    </motion.div>
  );
}