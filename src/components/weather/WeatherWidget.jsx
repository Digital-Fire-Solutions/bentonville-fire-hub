import React, { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, CloudSnow, Wind, Droplets, Thermometer, Loader2, AlertTriangle, X, Plus, ExternalLink, Radar, Eye, RefreshCw } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { addHours, isPast } from 'date-fns';
import { motion } from 'framer-motion';
import NotificationService from '../notifications/NotificationService';

export default function WeatherWidget({ isAdmin = false }) {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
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
        prompt: `Get current weather for ${location} from AccuWeather.

IMPORTANT: You MUST retrieve and provide the WIND GUST speed. AccuWeather always reports wind gusts - look for "Wind Gusts" or "Gusts" in the weather data. Do NOT return 0 for wind gusts unless AccuWeather explicitly shows no gusts.

Provide:
- Current temperature (Fahrenheit)
- Feels like temperature (Fahrenheit)  
- Current conditions (one word: Sunny, Cloudy, Partly Cloudy, Rainy, Snowy, Clear, Overcast, Foggy)
- Humidity percentage
- Wind speed in mph (sustained wind)
- Wind gusts in mph (REQUIRED - AccuWeather always shows this, look for "Gusts" value)
- Wind direction (N, NE, NW, S, SE, SW, E, W)
- Visibility in miles
- Today's high temperature
- Today's low temperature
- Brief forecast for today

Use ONLY AccuWeather data. Make sure to get the actual wind gust value from AccuWeather.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            temperature: { type: "number", description: "Current temperature in Fahrenheit" },
            feels_like: { type: "number", description: "Feels like temperature in Fahrenheit" },
            conditions: { type: "string", description: "Current conditions in one word" },
            humidity: { type: "number", description: "Humidity percentage" },
            wind_speed: { type: "number", description: "Current wind speed in mph" },
            wind_gust: { type: "number", description: "Wind gust speed in mph, 0 if none" },
            wind_direction: { type: "string", description: "Wind direction abbreviation" },
            visibility: { type: "number", description: "Visibility in miles" },
            high: { type: "number", description: "Today's high temperature" },
            low: { type: "number", description: "Today's low temperature" },
            forecast: { type: "string", description: "Brief forecast" }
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

  const radarUrl = "https://radar.weather.gov/?settings=v1_eyJhZ2VuZGEiOnsiaWQiOiJsb2NhbCIsImNlbnRlciI6Wy05NC4yMDksNjMuNDAyXSwibG9jYXRpb24iOlstOTQuMjA5LDM2LjM3M10sInpvb20iOjgsImxheWVyIjoiYnJlZl9xY2QifSwiYW5pbWF0aW5nIjpmYWxzZSwiYmFzZSI6InN0YW5kYXJkIiwiYXJ0Y2MiOmZhbHNlLCJjb3VudHkiOmZhbHNlLCJjd2EiOmZhbHNlLCJyZmMiOmZhbHNlLCJzdGF0ZSI6ZmFsc2UsIm1lbnUiOnRydWUsInNob3J0RnVzZWRPbmx5IjpmYWxzZSwib3BhY2l0eSI6eyJhbGVydHMiOjAuOCwibG9jYWwiOjAuNiwibG9jYWxTdGF0aW9ucyI6MC44LCJuYXRpb25hbCI6MC42fX0%3D";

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
    <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 overflow-hidden">
      {/* Active Alerts */}
      {alertsEnabled && activeAlerts.length > 0 && (
        <div className="bg-red-600/20 border-b border-red-500/50 p-4">
          {activeAlerts.map((alert) => (
            <div key={alert.id} className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-red-200 font-medium">Weather Alert</p>
                <p className="text-red-100">{alert.message}</p>
              </div>
              {isAdmin && (
                <button onClick={() => removeAlertMutation.mutate(alert.id)} className="text-red-400 hover:text-red-300">
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Admin Alert Creation */}
      {isAdmin && (
        <div className="p-4 border-b border-slate-700/50">
          {showAlertForm ? (
            <div className="space-y-3">
              <Textarea
                placeholder="Enter weather alert message..."
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                className="bg-slate-700 border-slate-600 text-white"
              />
              <div className="flex gap-2">
                <Button onClick={handleCreateAlert} className="bg-red-600 hover:bg-red-700" disabled={createAlertMutation.isPending}>
                  <AlertTriangle className="w-4 h-4 mr-2" /> Send Alert
                </Button>
                <Button variant="outline" onClick={() => setShowAlertForm(false)} className="border-slate-600">
                  Cancel
                </Button>
              </div>
              <p className="text-xs text-slate-400">Alert will expire in 12 hours</p>
            </div>
          ) : (
            <Button onClick={() => setShowAlertForm(true)} variant="outline" className="border-red-600/50 text-red-400 hover:bg-red-600/20">
              <Plus className="w-4 h-4 mr-2" /> Create Weather Alert
            </Button>
          )}
        </div>
      )}

      {/* Main Weather Display */}
      <div className="bg-gradient-to-br from-sky-600/20 to-blue-700/20 p-6 md:p-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-white">{location}</h2>
            <p className="text-slate-400">{weather.conditions}</p>
          </div>
          {getWeatherIcon(weather.conditions)}
        </div>
        
        <div className="flex items-end gap-4">
          <span className="text-6xl md:text-7xl font-bold text-white">
            {tempUnit === 'celsius' ? Math.round((weather.temperature - 32) * 5/9) : Math.round(weather.temperature)}°
          </span>
          <div className="text-slate-400 mb-2">
            <p>Feels like {tempUnit === 'celsius' ? Math.round((weather.feels_like - 32) * 5/9) : Math.round(weather.feels_like)}°{tempUnit === 'celsius' ? 'C' : 'F'}</p>
            <p>H: {tempUnit === 'celsius' ? Math.round((weather.high - 32) * 5/9) : Math.round(weather.high)}° L: {tempUnit === 'celsius' ? Math.round((weather.low - 32) * 5/9) : Math.round(weather.low)}°</p>
          </div>
        </div>
      </div>

      {/* Weather Details Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6">
        <div className="bg-slate-700/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-1">
            <Wind className="w-4 h-4" />
            <span className="text-sm">Wind</span>
          </div>
          <p className="text-xl font-bold text-white">
            {speedUnit === 'kph' ? Math.round(weather.wind_speed * 1.60934) : weather.wind_speed} {speedUnit}
          </p>
          <p className="text-sm text-slate-400">{weather.wind_direction}</p>
        </div>

        <div className="bg-slate-700/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-1">
            <Wind className="w-4 h-4" />
            <span className="text-sm">Wind Gusts</span>
          </div>
          <p className="text-xl font-bold text-white">
            {weather.wind_gust > 0 ? (speedUnit === 'kph' ? Math.round(weather.wind_gust * 1.60934) : weather.wind_gust) : 0} {speedUnit}
          </p>
        </div>

        <div className="bg-slate-700/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-1">
            <Droplets className="w-4 h-4" />
            <span className="text-sm">Humidity</span>
          </div>
          <p className="text-xl font-bold text-white">{weather.humidity}%</p>
        </div>

        <div className="bg-slate-700/30 rounded-lg p-4">
          <div className="flex items-center gap-2 text-slate-400 mb-1">
            <Thermometer className="w-4 h-4" />
            <span className="text-sm">Feels Like</span>
          </div>
          <p className="text-xl font-bold text-white">
            {tempUnit === 'celsius' ? Math.round((weather.feels_like - 32) * 5/9) : Math.round(weather.feels_like)}°{tempUnit === 'celsius' ? 'C' : 'F'}
          </p>
        </div>
      </div>

      {/* Forecast */}
      <div className="px-6 pb-6">
        <div className="bg-slate-700/30 rounded-lg p-4">
          <h3 className="text-sm font-medium text-slate-400 mb-2">Today's Forecast</h3>
          <p className="text-white">{weather.forecast}</p>
        </div>
      </div>

      {/* Last Updated */}
      <div className="px-6 pb-4 flex items-center justify-between">
        <p className="text-xs text-slate-500">
          Last updated: {lastUpdated ? lastUpdated.toLocaleTimeString() : 'N/A'}
        </p>
        <button 
          onClick={fetchWeather} 
          disabled={loading}
          className="text-xs text-sky-400 hover:text-sky-300 disabled:opacity-50"
        >
          {loading ? 'Updating...' : 'Refresh'}
        </button>
      </div>
    </div>
  );
}