import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings as SettingsIcon, Thermometer, Save, Loader2, Bell, Home as HomeIcon, Clock, Users, Shield } from 'lucide-react';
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
    temperature_unit: 'fahrenheit',
    speed_unit: 'mph',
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
    shift: '',
    specialty_team: '',
    chat_display_name: ''
  });

  useEffect(() => {
    if (preferences) {
      setFormData({
        temperature_unit: preferences.temperature_unit || 'fahrenheit',
        speed_unit: preferences.speed_unit || 'mph',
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
        shift: preferences.shift || '',
        specialty_team: preferences.specialty_team || '',
        chat_display_name: preferences.chat_display_name || ''
      });
    }
  }, [preferences]);

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, data);
      } else {
        return base44.entities.UserPreferences.create(data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['user-preferences']);
      toast.success('Preferences saved');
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
            {/* Assignments */}
            <GlassCard className="border-blue-500/20">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
                  <Users className="w-5 h-5 text-blue-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Shift & Team Assignments</h2>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-slate-300">Your Shift</Label>
                  <Select
                    value={formData.shift}
                    onValueChange={(value) => setFormData({ ...formData, shift: value })}
                  >
                    <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-32">
                      <SelectValue placeholder="Select shift" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="A" className="text-white">A-Shift</SelectItem>
                      <SelectItem value="B" className="text-white">B-Shift</SelectItem>
                      <SelectItem value="C" className="text-white">C-Shift</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-slate-500 text-sm">Select your shift to access shift-specific chat groups</p>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400" />
                    Specialty Team
                  </Label>
                  <Select
                    value={formData.specialty_team}
                    onValueChange={(value) => setFormData({ ...formData, specialty_team: value })}
                  >
                    <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-40">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value={null} className="text-white">None</SelectItem>
                      <SelectItem value="TRT" className="text-white">TRT</SelectItem>
                      <SelectItem value="Hazmat" className="text-white">Hazmat</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-slate-500 text-sm">Access team-specific events and chat groups</p>
                </div>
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

            {/* Units & Preferences */}
            <GlassCard>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-orange-500/20 border border-orange-500/30 flex items-center justify-center">
                  <Thermometer className="w-5 h-5 text-orange-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Display Preferences</h2>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-slate-300">Temperature</Label>
                  <Select
                    value={formData.temperature_unit}
                    onValueChange={(value) => setFormData({ ...formData, temperature_unit: value })}
                  >
                    <SelectTrigger className="bg-slate-800/50 border-white/10 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="fahrenheit" className="text-white">°F</SelectItem>
                      <SelectItem value="celsius" className="text-white">°C</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Wind Speed</Label>
                  <Select
                    value={formData.speed_unit}
                    onValueChange={(value) => setFormData({ ...formData, speed_unit: value })}
                  >
                    <SelectTrigger className="bg-slate-800/50 border-white/10 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="mph" className="text-white">mph</SelectItem>
                      <SelectItem value="kph" className="text-white">kph</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">Theme</Label>
                  <Select
                    value={formData.theme}
                    onValueChange={(value) => setFormData({ ...formData, theme: value })}
                  >
                    <SelectTrigger className="bg-slate-800/50 border-white/10 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value="dark" className="text-white">Dark</SelectItem>
                      <SelectItem value="light" className="text-white">Light</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </GlassCard>

            {/* Default Page */}
            <GlassCard>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                  <HomeIcon className="w-5 h-5 text-emerald-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Default Landing Page</h2>
              </div>
              <div className="space-y-2">
                <Select
                  value={formData.default_page}
                  onValueChange={(value) => setFormData({ ...formData, default_page: value })}
                >
                  <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="Home" className="text-white">Home</SelectItem>
                    <SelectItem value="EMSProtocols" className="text-white">EMS Protocols</SelectItem>
                    <SelectItem value="FireSOGs" className="text-white">Fire SOGs</SelectItem>
                    <SelectItem value="Training" className="text-white">Training</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-slate-500 text-sm">Page you'll see when opening the app</p>
              </div>
            </GlassCard>

            {/* Notifications */}
            <GlassCard>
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
            </GlassCard>

            {/* Admin Only - Alert Expiration */}
            {isAdmin && (
              <GlassCard className="border-amber-500/20">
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
              </GlassCard>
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