import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User, Bell, Users, Star, Save, Loader2, Mail, Calendar, Shield, ChevronRight, Settings, Smartphone, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import PushNotificationManager from '../components/notifications/PushNotificationManager';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

export default function Profile() {
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: preferences, isLoading } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const { data: protocols = [] } = useQuery({
    queryKey: ['all-protocols'],
    queryFn: () => base44.entities.Protocol.list()
  });

  const [formData, setFormData] = useState({
    chat_display_name: '',
    shift: '',
    profile_picture: '',
    weather_alerts_enabled: true,
    bulletin_notifications_enabled: true,
    training_notifications_enabled: true,
    protocol_update_notifications_enabled: true,
    event_notifications_enabled: true,
    ems_notifications_enabled: true,
    fire_notifications_enabled: true
  });
  const [uploadingPicture, setUploadingPicture] = useState(false);

  useEffect(() => {
    if (preferences) {
      setFormData({
        chat_display_name: preferences.chat_display_name || '',
        shift: preferences.shift || '',
        profile_picture: preferences.profile_picture || '',
        weather_alerts_enabled: preferences.weather_alerts_enabled ?? true,
        bulletin_notifications_enabled: preferences.bulletin_notifications_enabled ?? true,
        training_notifications_enabled: preferences.training_notifications_enabled ?? true,
        protocol_update_notifications_enabled: preferences.protocol_update_notifications_enabled ?? true,
        event_notifications_enabled: preferences.event_notifications_enabled ?? true,
        ems_notifications_enabled: preferences.ems_notifications_enabled ?? true,
        fire_notifications_enabled: preferences.fire_notifications_enabled ?? true
      });
    }
  }, [preferences]);

  const handlePictureUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploadingPicture(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData({ ...formData, profile_picture: file_url });
      toast.success('Picture uploaded! Click Save to apply.');
    } catch (error) {
      toast.error('Failed to upload picture');
    } finally {
      setUploadingPicture(false);
    }
  };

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
      toast.success('Profile updated');
    }
  });

  const handleSave = () => {
    saveMutation.mutate(formData);
  };

  const favoriteProtocols = preferences?.favorite_protocols || [];
  const favoriteSections = preferences?.favorite_sections || [];
  const favoriteSubcategories = preferences?.favorite_subcategories || [];

  const favoriteProtocolItems = protocols.filter(p => favoriteProtocols.includes(p.id));

  if (isLoading || !currentUser) {
    return (
      <PageContainer className="flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="My Profile"
        subtitle={currentUser.email}
        icon={User}
        iconColor="bg-gradient-to-br from-blue-500 to-indigo-600"
        iconGlow="bg-blue-500/40"
        rightContent={
          <Link to={createPageUrl('Settings')}>
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button variant="outline" className="border-white/10 text-slate-300 hover:bg-white/5 hover:border-white/20">
                <Settings className="w-4 h-4 mr-2" />
                All Settings
              </Button>
            </motion.div>
          </Link>
        }
      />

      <ContentContainer maxWidth="4xl">
        {/* User Info Card */}
        <GlassCard className="mb-6">
          <div className="flex items-start gap-4">
            <div className="relative group">
              <div className="absolute inset-0 bg-blue-500/30 rounded-full blur-lg" />
              {formData.profile_picture ? (
                <img 
                  src={formData.profile_picture} 
                  alt="Profile" 
                  className="relative w-20 h-20 rounded-full object-cover border-2 border-white/20 shadow-xl"
                />
              ) : (
                <div className="relative w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-3xl font-bold text-white border border-white/20 shadow-xl">
                  {(currentUser.full_name || currentUser.email)[0].toUpperCase()}
                </div>
              )}
              <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                {uploadingPicture ? (
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                ) : (
                  <Camera className="w-6 h-6 text-white" />
                )}
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handlePictureUpload}
                  className="hidden"
                  disabled={uploadingPicture}
                />
              </label>
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold text-white">{currentUser.full_name || 'User'}</h2>
              <div className="flex items-center gap-2 mt-1">
                <Mail className="w-4 h-4 text-slate-400" />
                <span className="text-slate-400 text-sm">{currentUser.email}</span>
              </div>
              <div className="flex items-center gap-4 mt-2">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-slate-400" />
                  <span className="text-slate-400 text-sm capitalize">{currentUser.role || 'User'}</span>
                </div>
                {preferences?.shift && (
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-400" />
                    <span className="text-blue-400 text-sm font-medium">{preferences.shift}-Shift</span>
                  </div>
                )}
              </div>
              {currentUser.created_date && (
                <div className="flex items-center gap-2 mt-2">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  <span className="text-slate-500 text-sm">Member since {format(new Date(currentUser.created_date), 'MMMM yyyy')}</span>
                </div>
              )}
            </div>
          </div>
        </GlassCard>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1">
            <TabsTrigger value="profile" className="data-[state=active]:bg-white/10 data-[state=active]:text-white">Profile</TabsTrigger>
            <TabsTrigger value="notifications" className="data-[state=active]:bg-white/10 data-[state=active]:text-white">Notifications</TabsTrigger>
            <TabsTrigger value="favorites" className="data-[state=active]:bg-white/10 data-[state=active]:text-white">Favorites</TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <GlassCard>
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-400" />
                Personal Information
              </h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-slate-300">Display Name (Chat)</Label>
                  <Input
                    value={formData.chat_display_name}
                    onChange={(e) => setFormData({ ...formData, chat_display_name: e.target.value })}
                    placeholder={currentUser.full_name || "Your name"}
                    className="bg-slate-800/50 border-white/10 text-white focus:border-blue-500/50"
                  />
                  <p className="text-slate-500 text-sm">This name appears when you send messages</p>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="border-blue-500/20">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-400" />
                Shift Assignment
              </h3>
              <div className="space-y-2">
                <Label className="text-slate-300">Your Shift</Label>
                <Select
                  value={formData.shift}
                  onValueChange={(value) => setFormData({ ...formData, shift: value })}
                >
                  <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-40">
                    <SelectValue placeholder="Select shift" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="A">A-Shift</SelectItem>
                    <SelectItem value="B">B-Shift</SelectItem>
                    <SelectItem value="C">C-Shift</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-slate-500 text-sm">Required for accessing shift chat groups</p>
              </div>
            </GlassCard>

            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
              <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 shadow-lg shadow-blue-500/25">
                {saveMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Save Changes
              </Button>
            </motion.div>
          </TabsContent>

          {/* Notifications Tab */}
          <TabsContent value="notifications" className="space-y-6">
            {/* Push Notifications */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-blue-400" />
                Device Notifications
              </h3>
              <PushNotificationManager userEmail={currentUser.email} />
            </div>

            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-400" />
                Notification Preferences
              </h3>
              <div className="space-y-4">
                {[
                  { key: 'weather_alerts_enabled', label: 'Weather Alerts', desc: 'Severe weather warnings' },
                  { key: 'bulletin_notifications_enabled', label: 'Bulletins', desc: 'Department announcements' },
                  { key: 'training_notifications_enabled', label: 'Training', desc: 'New training resources' },
                  { key: 'protocol_update_notifications_enabled', label: 'Protocol Updates', desc: 'Changes to protocols' },
                  { key: 'event_notifications_enabled', label: 'Events', desc: 'Upcoming events' }
                ].map(item => (
                  <div key={item.key} className="flex items-center justify-between py-2">
                    <div>
                      <Label className="text-slate-300">{item.label}</Label>
                      <p className="text-slate-500 text-sm">{item.desc}</p>
                    </div>
                    <Switch
                      checked={formData[item.key]}
                      onCheckedChange={(checked) => setFormData({ ...formData, [item.key]: checked })}
                    />
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-700 mt-4 pt-4">
                <p className="text-slate-400 text-sm mb-3">Filter by type</p>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-slate-300">EMS Notifications</Label>
                    </div>
                    <Switch
                      checked={formData.ems_notifications_enabled}
                      onCheckedChange={(checked) => setFormData({ ...formData, ems_notifications_enabled: checked })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-slate-300">Fire Notifications</Label>
                    </div>
                    <Switch
                      checked={formData.fire_notifications_enabled}
                      onCheckedChange={(checked) => setFormData({ ...formData, fire_notifications_enabled: checked })}
                    />
                  </div>
                </div>
              </div>
            </div>

            <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full bg-blue-600 hover:bg-blue-700">
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Changes
            </Button>
          </TabsContent>

          {/* Favorites Tab */}
          <TabsContent value="favorites" className="space-y-6">
            {/* Favorite Protocols */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                Favorite Protocols ({favoriteProtocolItems.length})
              </h3>
              {favoriteProtocolItems.length === 0 ? (
                <p className="text-slate-400 text-sm">No favorite protocols yet. Star protocols to add them here.</p>
              ) : (
                <div className="space-y-2">
                  {favoriteProtocolItems.map(protocol => (
                    <Link
                      key={protocol.id}
                      to={`${createPageUrl('ProtocolSection')}?type=${protocol.type}&section=${encodeURIComponent(protocol.section)}&subcategory=${encodeURIComponent(protocol.subcategory || '')}`}
                    >
                      <div className="flex items-center justify-between p-3 bg-slate-700/50 rounded-lg hover:bg-slate-700 transition-colors">
                        <div>
                          <p className="text-white font-medium">{protocol.title}</p>
                          <p className="text-slate-400 text-sm">{protocol.type} • {protocol.section}</p>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-500" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Favorite Sections */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Star className="w-5 h-5 text-blue-400 fill-blue-400" />
                Favorite Sections ({favoriteSections.length})
              </h3>
              {favoriteSections.length === 0 ? (
                <p className="text-slate-400 text-sm">No favorite sections yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {favoriteSections.map(sectionId => {
                    const [type, ...nameParts] = sectionId.split('-');
                    const name = nameParts.join('-');
                    return (
                      <Link
                        key={sectionId}
                        to={`${createPageUrl('SectionSubcategories')}?type=${type}&section=${encodeURIComponent(name)}`}
                      >
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-white transition-colors">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {name}
                          <span className="text-slate-400 text-xs">({type})</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Favorite Subcategories */}
            <div className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Star className="w-5 h-5 text-emerald-400 fill-emerald-400" />
                Favorite Subcategories ({favoriteSubcategories.length})
              </h3>
              {favoriteSubcategories.length === 0 ? (
                <p className="text-slate-400 text-sm">No favorite subcategories yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {favoriteSubcategories.map(subId => {
                    const parts = subId.split('-');
                    const type = parts[0];
                    const section = parts[1];
                    const subcategory = parts.slice(2).join('-');
                    return (
                      <Link
                        key={subId}
                        to={`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory)}`}
                      >
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-white transition-colors">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {subcategory}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </ContentContainer>
    </PageContainer>
  );
}