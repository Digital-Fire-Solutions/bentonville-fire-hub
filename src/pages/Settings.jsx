import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Settings as SettingsIcon, Thermometer, Save, Loader2, Bell, Home as HomeIcon, User, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import NotificationVectorManager from '../components/notifications/NotificationVectorManager';
import { useMyPreferences } from '@/hooks/useUserPreferences';
import useSavePreferences from '@/hooks/useSavePreferences';

export default function Settings() {
  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });

  const { data: preferences, isLoading } = useMyPreferences(currentUser?.email);
  const savePreferences = useSavePreferences(preferences, currentUser?.email);

  const [formData, setFormData] = useState({
    temperature_unit: 'fahrenheit',
    speed_unit: 'mph',
    default_page: 'Home',
    theme: 'dark',
    weather_alerts_enabled: true,
    bulletin_notifications_enabled: true,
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
      });
    }
  }, [preferences]);

  const handleSave = () => {
    savePreferences.mutate(formData, { onSuccess: () => toast.success('Preferences saved') });
  };

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        subtitle="Display and notification preferences"
        icon={SettingsIcon}
        iconColor="bg-gradient-to-br from-slate-500 to-slate-700"
        iconGlow="bg-slate-500/40"
        rightContent={
          <Link to={createPageUrl('Profile')}>
            <Button className="bg-slate-700 hover:bg-slate-600 text-white text-sm px-3 py-2 h-auto">
              <User className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">My Profile</span>
            </Button>
          </Link>
        }
      />

      <ContentContainer maxWidth="2xl">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Display Preferences */}
            <GlassCard>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-orange-500/20 border border-orange-500/30 flex items-center justify-center">
                  <Thermometer className="w-5 h-5 text-orange-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Display</h2>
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

            {/* Default Landing Page */}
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
                <p className="text-slate-500 text-sm">Page you'll see when you open the hub</p>
              </div>
            </GlassCard>

            {/* Notification Method */}
            <GlassCard>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
                  <Smartphone className="w-5 h-5 text-blue-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Text Message Alerts</h2>
              </div>
              <NotificationVectorManager
                userEmail={currentUser?.email}
                preferences={preferences}
                onUpdate={(data) => savePreferences.mutate(data)}
                onFileNumber={currentUser?.phone_number || ''}
              />
            </GlassCard>

            {/* Notification Subscriptions */}
            <GlassCard>
              <div className="flex items-center gap-3 mb-4">
                <Bell className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-white">Email Subscriptions</h2>
              </div>
              <p className="text-slate-400 text-sm mb-4">
                Choose which department emails you want to receive. They go to {currentUser?.email}.
              </p>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label className="text-slate-300">Weather Alerts</Label>
                    <p className="text-slate-500 text-sm">Severe weather warnings and updates</p>
                  </div>
                  <Switch
                    checked={formData.weather_alerts_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, weather_alerts_enabled: checked })}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label className="text-slate-300">Bulletins</Label>
                    <p className="text-slate-500 text-sm">Department announcements</p>
                  </div>
                  <Switch
                    checked={formData.bulletin_notifications_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, bulletin_notifications_enabled: checked })}
                  />
                </div>
              </div>
            </GlassCard>

            {/* Save Button */}
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
              <Button
                onClick={handleSave}
                disabled={savePreferences.isPending}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-lg shadow-emerald-500/25"
              >
                {savePreferences.isPending ? (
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