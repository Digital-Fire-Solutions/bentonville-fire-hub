import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings as SettingsIcon, MapPin, Thermometer, Flame, Save, Loader2, Bell, Home as HomeIcon, Palette, Clock, RefreshCw, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

export default function Settings() {
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  const { data: preferences, isLoading } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const [formData, setFormData] = useState({
    location: 'Bentonville, Arkansas',
    temperature_unit: 'fahrenheit',
    speed_unit: 'mph',
    burn_threshold: 10,
    default_page: 'Home',
    theme: 'dark',
    weather_alerts_enabled: true,
    bulletin_notifications_enabled: true,
    training_notifications_enabled: true,
    protocol_update_notifications_enabled: true,
    event_notifications_enabled: true,
    ems_notifications_enabled: true,
    fire_notifications_enabled: true,
    alert_expiration_hours: 12,
    display_density: 'comfortable',
    auto_refresh_interval: 10,
    shift: '',
    chat_display_name: ''
  });

  useEffect(() => {
    if (preferences) {
      setFormData({
        location: preferences.location || 'Bentonville, Arkansas',
        temperature_unit: preferences.temperature_unit || 'fahrenheit',
        speed_unit: preferences.speed_unit || 'mph',
        burn_threshold: preferences.burn_threshold || 10,
        default_page: preferences.default_page || 'Home',
        theme: preferences.theme || 'dark',
        weather_alerts_enabled: preferences.weather_alerts_enabled ?? true,
        bulletin_notifications_enabled: preferences.bulletin_notifications_enabled ?? true,
        training_notifications_enabled: preferences.training_notifications_enabled ?? true,
        protocol_update_notifications_enabled: preferences.protocol_update_notifications_enabled ?? true,
        event_notifications_enabled: preferences.event_notifications_enabled ?? true,
        ems_notifications_enabled: preferences.ems_notifications_enabled ?? true,
        fire_notifications_enabled: preferences.fire_notifications_enabled ?? true,
        alert_expiration_hours: preferences.alert_expiration_hours || 12,
        display_density: preferences.display_density || 'comfortable',
        auto_refresh_interval: preferences.auto_refresh_interval || 10,
        shift: preferences.shift || '',
        chat_display_name: preferences.chat_display_name || ''
      });
    }
  }, [preferences]);

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      // First update/create preferences
      let result;
      if (preferences?.id) {
        result = await base44.entities.UserPreferences.update(preferences.id, data);
      } else {
        result = await base44.entities.UserPreferences.create(data);
      }

      // Then update User entity if shift assignment changed
      if (data.shift && currentUser.assigned_shift !== data.shift) {
        await base44.auth.updateMe({
          assigned_shift: data.shift,
          assigned_station: currentUser.assigned_station || '',
          assigned_role: currentUser.assigned_role || 'firefighter'
        });

        // Auto-generate shifts for this user if they have station and role
        if (currentUser.assigned_station && currentUser.assigned_role) {
          await base44.functions.invoke('autoGenerateShifts', {
            userEmail: currentUser.email,
            shift: data.shift,
            station: currentUser.assigned_station,
            role: currentUser.assigned_role
          });
        }
      }

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['user-preferences']);
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Preferences saved and shifts auto-generated!');
    }
  });

  const handleSave = () => {
    saveMutation.mutate(formData);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        subtitle="Customize your preferences"
        icon={SettingsIcon}
        iconColor="bg-gradient-to-br from-slate-500 to-slate-700"
        iconGlow="bg-slate-500/40"
      />

      <ContentContainer maxWidth="2xl">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Shift Assignment */}
            <GlassCard className="border-blue-500/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
                  <Users className="w-5 h-5 text-blue-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Shift Assignment</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Your Shift</Label>
                <Select
                  value={formData.shift}
                  onValueChange={(value) => setFormData({ ...formData, shift: value })}
                >
                  <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-32">
                    <SelectValue placeholder="Select shift" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="A">A-Shift</SelectItem>
                    <SelectItem value="B">B-Shift</SelectItem>
                    <SelectItem value="C">C-Shift</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-slate-500 text-sm">Select your shift to access shift-specific chat groups</p>
              </div>
              <div className="space-y-2 mt-4 pt-4 border-t border-white/5">
                <Label className="text-slate-300">Chat Display Name</Label>
                <Input
                  value={formData.chat_display_name}
                  onChange={(e) => setFormData({ ...formData, chat_display_name: e.target.value })}
                  placeholder={currentUser?.full_name || "Your name"}
                  className="bg-slate-800/50 border-white/10 text-white focus:border-blue-500/50"
                />
                <p className="text-slate-500 text-sm">Name shown when you send messages (defaults to your account name)</p>
              </div>
            </GlassCard>

            {/* Location */}
            <GlassCard>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-500/30 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-sky-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Location</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Weather Location</Label>
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="City, State"
                  className="bg-slate-800/50 border-white/10 text-white focus:border-sky-500/50"
                />
                <p className="text-slate-500 text-sm">Enter your city and state for weather data</p>
              </div>
            </GlassCard>

            {/* Units */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Thermometer className="w-5 h-5 text-orange-400" />
                <h2 className="text-lg font-semibold text-white">Units of Measurement</h2>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-300">Temperature</Label>
                  <Select
                    value={formData.temperature_unit}
                    onValueChange={(value) => setFormData({ ...formData, temperature_unit: value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fahrenheit">Fahrenheit (°F)</SelectItem>
                      <SelectItem value="celsius">Celsius (°C)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Wind Speed</Label>
                  <Select
                    value={formData.speed_unit}
                    onValueChange={(value) => setFormData({ ...formData, speed_unit: value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mph">Miles per hour (mph)</SelectItem>
                      <SelectItem value="kph">Kilometers per hour (kph)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Burn Threshold */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Flame className="w-5 h-5 text-red-400" />
                <h2 className="text-lg font-semibold text-white">Burn Status Threshold</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Maximum Wind Speed for Burning ({formData.speed_unit})</Label>
                <Input
                  type="number"
                  value={formData.burn_threshold}
                  onChange={(e) => setFormData({ ...formData, burn_threshold: Number(e.target.value) })}
                  className="bg-slate-700 border-slate-600 text-white w-32"
                  min={1}
                  max={50}
                />
                <p className="text-slate-500 text-sm">
                  Burn status will show "No" if wind or gusts exceed this threshold
                </p>
              </div>
            </div>

            {/* Default Page */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <HomeIcon className="w-5 h-5 text-emerald-400" />
                <h2 className="text-lg font-semibold text-white">Default Home Page</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Landing Page</Label>
                <Select
                  value={formData.default_page}
                  onValueChange={(value) => setFormData({ ...formData, default_page: value })}
                >
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Home">Home</SelectItem>
                    <SelectItem value="EMSProtocols">EMS Protocols</SelectItem>
                    <SelectItem value="FireSOGs">Fire SOGs</SelectItem>
                    <SelectItem value="Training">Training</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-slate-500 text-sm">Choose which page to see when you open the app</p>
              </div>
            </div>

            {/* Theme */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Palette className="w-5 h-5 text-purple-400" />
                <h2 className="text-lg font-semibold text-white">Appearance</h2>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-300">Theme</Label>
                  <Select
                    value={formData.theme}
                    onValueChange={(value) => setFormData({ ...formData, theme: value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="light">Light</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Display Density</Label>
                  <Select
                    value={formData.display_density}
                    onValueChange={(value) => setFormData({ ...formData, display_density: value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="comfortable">Comfortable</SelectItem>
                      <SelectItem value="compact">Compact</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Notifications */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Bell className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-white">Notification Subscriptions</h2>
              </div>
              <p className="text-slate-400 text-sm mb-4">Choose which notifications you want to receive</p>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-slate-300">Weather Alerts</Label>
                    <p className="text-slate-500 text-sm">Severe weather warnings and updates</p>
                  </div>
                  <Switch
                    checked={formData.weather_alerts_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, weather_alerts_enabled: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-slate-300">Bulletins</Label>
                    <p className="text-slate-500 text-sm">Department announcements</p>
                  </div>
                  <Switch
                    checked={formData.bulletin_notifications_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, bulletin_notifications_enabled: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-slate-300">Training Materials</Label>
                    <p className="text-slate-500 text-sm">New training resources and updates</p>
                  </div>
                  <Switch
                    checked={formData.training_notifications_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, training_notifications_enabled: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-slate-300">Protocol Updates</Label>
                    <p className="text-slate-500 text-sm">Changes to EMS or Fire protocols</p>
                  </div>
                  <Switch
                    checked={formData.protocol_update_notifications_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, protocol_update_notifications_enabled: checked })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-slate-300">Events</Label>
                    <p className="text-slate-500 text-sm">Upcoming events and schedule changes</p>
                  </div>
                  <Switch
                    checked={formData.event_notifications_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, event_notifications_enabled: checked })}
                  />
                </div>
                
                <div className="border-t border-slate-700 pt-4 mt-4">
                  <p className="text-slate-400 text-sm mb-3">Filter by incident type</p>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-slate-300">EMS Notifications</Label>
                        <p className="text-slate-500 text-sm">EMS-specific updates</p>
                      </div>
                      <Switch
                        checked={formData.ems_notifications_enabled}
                        onCheckedChange={(checked) => setFormData({ ...formData, ems_notifications_enabled: checked })}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label className="text-slate-300">Fire Notifications</Label>
                        <p className="text-slate-500 text-sm">Fire-specific updates</p>
                      </div>
                      <Switch
                        checked={formData.fire_notifications_enabled}
                        onCheckedChange={(checked) => setFormData({ ...formData, fire_notifications_enabled: checked })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Auto Refresh */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <RefreshCw className="w-5 h-5 text-cyan-400" />
                <h2 className="text-lg font-semibold text-white">Auto Refresh</h2>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Weather Update Interval</Label>
                <Select
                  value={String(formData.auto_refresh_interval)}
                  onValueChange={(value) => setFormData({ ...formData, auto_refresh_interval: Number(value) })}
                >
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">Every 5 minutes</SelectItem>
                    <SelectItem value="10">Every 10 minutes</SelectItem>
                    <SelectItem value="15">Every 15 minutes</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-slate-500 text-sm">How often weather data automatically refreshes</p>
              </div>
            </div>

            {/* Admin Only - Alert Expiration */}
            {isAdmin && (
              <div className="bg-slate-800/50 rounded-xl border border-amber-700/50 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Clock className="w-5 h-5 text-amber-400" />
                  <h2 className="text-lg font-semibold text-white">Admin Settings</h2>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Alert Expiration Time (hours)</Label>
                  <Input
                    type="number"
                    value={formData.alert_expiration_hours}
                    onChange={(e) => setFormData({ ...formData, alert_expiration_hours: Number(e.target.value) })}
                    className="bg-slate-700 border-slate-600 text-white w-32"
                    min={1}
                    max={72}
                  />
                  <p className="text-slate-500 text-sm">How long weather alerts stay active before expiring</p>
                </div>
              </div>
            )}

            {/* Save Button */}
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
              <Button
                onClick={handleSave}
                disabled={saveMutation.isPending}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-lg shadow-emerald-500/25"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Save Preferences
              </Button>
            </motion.div>
          </div>
        )}
      </ContentContainer>
    </PageContainer>
  );
}