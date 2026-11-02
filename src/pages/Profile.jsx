import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User, Bell, Users, Star, Save, Loader2, Mail, Calendar, ChevronRight, Settings, Smartphone, Camera, Cloud, MessageSquare, BookOpen, FileText, CalendarDays, Activity, Flame, LogOut, Trash2, AlertCircle, Sliders, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import NotificationVectorManager from '../components/notifications/NotificationVectorManager';

import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

export default function Profile() {
  const [currentUser, setCurrentUser] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const navigate = useNavigate();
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

  const { data: departmentRanks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order')
  });

  const { data: emsLevels = [] } = useQuery({
    queryKey: ['ems-levels'],
    queryFn: () => base44.entities.EMSLevel.list('order')
  });

  const [formData, setFormData] = useState({
    shift: '',
    specialty_team: '',
    profile_picture: '',
    phone_number: '',
    sms_notifications_enabled: false,
    email_notifications_enabled: true,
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
        shift: preferences.shift || '',
        specialty_team: preferences.specialty_team || '',
        profile_picture: preferences.profile_picture || '',
        phone_number: preferences.phone_number || '',
        sms_notifications_enabled: preferences.sms_notifications_enabled || false,
        email_notifications_enabled: preferences.email_notifications_enabled ?? true,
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

  useEffect(() => {
    setFirstName(currentUser?.first_name || '');
    setLastName(currentUser?.last_name || '');
  }, [currentUser]);

  const saveNameMutation = useMutation({
    mutationFn: async () => {
      await base44.auth.updateMe({
        first_name: firstName.trim(),
        last_name: lastName.trim()
      });
      const displayName = `${firstName.trim()} ${lastName.trim()}`.replace(/\s+/g, ' ').trim();
      if (preferences?.id && displayName) {
        await base44.entities.UserPreferences.update(preferences.id, { chat_display_name: displayName });
      }
      return base44.auth.me();
    },
    onSuccess: (user) => {
      setCurrentUser(user);
      queryClient.invalidateQueries(['user-preferences']);
      toast.success('Name updated');
    }
  });

  const handleSave = () => {
    saveMutation.mutate(formData);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmation !== 'DELETE') {
      toast.error('Please type DELETE to confirm');
      return;
    }

    try {
      // Delete user data (preferences, notifications, etc.)
      if (preferences?.id) {
        await base44.entities.UserPreferences.delete(preferences.id);
      }
      
      // Log out and redirect
      toast.success('Account data deleted. Logging out...');
      setTimeout(() => {
        base44.auth.logout(createPageUrl('Home'));
      }, 1500);
    } catch (error) {
      toast.error('Failed to delete account data');
    }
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
              <Button className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 shadow-lg shadow-blue-500/25 text-white text-sm px-3 py-2 h-auto">
                <Settings className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">All Settings</span>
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
                {preferences?.shift && (
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-400" />
                      <span className="text-blue-400 text-sm font-medium">{preferences.shift}-Shift</span>
                    </div>
                  )}
                  {currentUser.department_rank_id && (
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-orange-400" />
                      <span className="text-orange-400 text-sm font-medium">{departmentRanks.find(r => r.id === currentUser.department_rank_id)?.abbreviation || departmentRanks.find(r => r.id === currentUser.department_rank_id)?.name}</span>
                    </div>
                  )}
                  {currentUser.ems_level && currentUser.ems_level !== 'None' && (
                    <div className="flex items-center gap-2">
                      <Stethoscope className="w-4 h-4 text-blue-400" />
                      <span className="text-blue-400 text-sm font-medium">{currentUser.ems_level}</span>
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
             <TabsTrigger value="dashboard" className="data-[state=active]:bg-white/10 data-[state=active]:text-white">Dashboard</TabsTrigger>
           </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <GlassCard>
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-blue-400" />
                Personal Information
              </h3>
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-slate-300">First Name</Label>
                    <Input
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First name"
                      className="bg-slate-800/50 border-white/10 text-white selectable"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-300">Last Name</Label>
                    <Input
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Last name"
                      className="bg-slate-800/50 border-white/10 text-white selectable"
                    />
                  </div>
                </div>
                <p className="text-slate-500 text-sm">This name appears on the schedule, checks, payroll, and messages across the app.</p>
                <Button
                  onClick={() => saveNameMutation.mutate()}
                  disabled={saveNameMutation.isPending || (!firstName.trim() && !lastName.trim())}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {saveNameMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Save Name
                </Button>
              </div>
            </GlassCard>

            <GlassCard className="border-blue-500/20">
               <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                 <Users className="w-5 h-5 text-blue-400" />
                 Shift & Team Assignment
               </h3>
               <div className="space-y-4">
                 <div className="space-y-2">
                   <Label className="text-slate-300">Your Shift</Label>
                   <Select
                     value={formData.shift}
                     onValueChange={(value) => setFormData({ ...formData, shift: value })}
                   >
                     <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-40">
                       <SelectValue placeholder="Select shift" />
                     </SelectTrigger>
                     <SelectContent className="bg-slate-800 border-slate-700 text-white">
                       <SelectItem value="A" className="text-white">A-Shift</SelectItem>
                       <SelectItem value="B" className="text-white">B-Shift</SelectItem>
                       <SelectItem value="C" className="text-white">C-Shift</SelectItem>
                     </SelectContent>
                   </Select>
                   <p className="text-slate-500 text-sm">Required for accessing shift chat groups</p>
                 </div>
                 <div className="space-y-2">
                   <Label className="text-slate-300">Specialty Team (Optional)</Label>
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
                   <p className="text-slate-500 text-sm">Access to specialty team events and resources</p>
                 </div>
               </div>
             </GlassCard>

             <GlassCard className="border-orange-500/20">
               <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                 <Flame className="w-5 h-5 text-orange-400" />
                 Department Rank & EMS Level
               </h3>
               <p className="text-slate-400 text-sm mb-4">Your rank and certification level (managed by administrators)</p>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div className="space-y-2 bg-slate-800/30 border border-white/10 rounded-lg p-3">
                   <Label className="text-slate-300 flex items-center gap-1"><Flame className="w-3 h-3 text-orange-400" /> Department Rank</Label>
                   <div className="text-white">
                     {currentUser.department_rank_id 
                       ? departmentRanks.find(r => r.id === currentUser.department_rank_id)?.name || 'Not set'
                       : 'Not set'}
                   </div>
                 </div>
                 <div className="space-y-2 bg-slate-800/30 border border-white/10 rounded-lg p-3">
                   <Label className="text-slate-300 flex items-center gap-1"><Stethoscope className="w-3 h-3 text-blue-400" /> EMS Level</Label>
                   <div className="text-white">
                     {currentUser.ems_level && currentUser.ems_level !== 'None' ? currentUser.ems_level : 'Not set'}
                   </div>
                 </div>
               </div>
             </GlassCard>

            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
              <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 shadow-lg shadow-blue-500/25">
                {saveMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Save Changes
              </Button>
            </motion.div>

            <GlassCard className="border-red-500/20 bg-red-500/5">
              <h3 className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
                <LogOut className="w-5 h-5 text-red-400" />
                Account Management
              </h3>
              <p className="text-slate-400 text-sm mb-4">Sign out or delete your account</p>
              <div className="space-y-3">
                <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                  <Button 
                    onClick={() => base44.auth.logout()} 
                    variant="outline" 
                    className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Log Out
                  </Button>
                </motion.div>
                <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                  <Button 
                    onClick={() => setShowDeleteDialog(true)} 
                    variant="outline" 
                    className="w-full border-red-600/50 text-red-500 hover:bg-red-600/20 hover:border-red-600/70"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Account
                  </Button>
                </motion.div>
              </div>
            </GlassCard>
          </TabsContent>

          {/* Notifications Tab */}
          <TabsContent value="notifications" className="space-y-6">
            {/* Notification Vectors */}
            <GlassCard>
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-blue-400" />
                Notification Methods
              </h3>
              <NotificationVectorManager 
                userEmail={currentUser.email} 
                preferences={preferences}
                onUpdate={(data) => saveMutation.mutate(data)}
              />
            </GlassCard>

            <GlassCard>
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-400" />
                Notification Preferences
              </h3>
              <p className="text-slate-400 text-sm mb-6">Choose which notifications you want to receive</p>
              
              <div className="grid gap-4">
                {[
                  { 
                    key: 'weather_alerts_enabled', 
                    label: 'Weather Alerts', 
                    desc: 'Get notified about severe weather warnings and conditions',
                    icon: Cloud,
                    color: 'text-sky-400',
                    bgColor: 'bg-sky-500/10',
                    borderColor: 'border-sky-500/20'
                  },
                  { 
                    key: 'bulletin_notifications_enabled', 
                    label: 'Bulletin Board', 
                    desc: 'Important department announcements and updates',
                    icon: MessageSquare,
                    color: 'text-amber-400',
                    bgColor: 'bg-amber-500/10',
                    borderColor: 'border-amber-500/20'
                  },
                  { 
                    key: 'training_notifications_enabled', 
                    label: 'Training Resources', 
                    desc: 'New training materials and upcoming training sessions',
                    icon: BookOpen,
                    color: 'text-emerald-400',
                    bgColor: 'bg-emerald-500/10',
                    borderColor: 'border-emerald-500/20'
                  },
                  { 
                    key: 'protocol_update_notifications_enabled', 
                    label: 'Protocol Updates', 
                    desc: 'Changes and updates to EMS protocols and Fire SOGs',
                    icon: FileText,
                    color: 'text-blue-400',
                    bgColor: 'bg-blue-500/10',
                    borderColor: 'border-blue-500/20'
                  },
                  { 
                    key: 'event_notifications_enabled', 
                    label: 'Events', 
                    desc: 'Upcoming events, meetings, and important dates',
                    icon: CalendarDays,
                    color: 'text-purple-400',
                    bgColor: 'bg-purple-500/10',
                    borderColor: 'border-purple-500/20'
                  }
                ].map(item => {
                  const IconComponent = item.icon;
                  return (
                    <motion.div 
                      key={item.key}
                      whileHover={{ scale: 1.01 }}
                      className={`flex items-start gap-4 p-4 rounded-xl border ${item.borderColor} ${item.bgColor} transition-all`}
                    >
                      <div className={`w-10 h-10 rounded-lg ${item.bgColor} border ${item.borderColor} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                        <IconComponent className={`w-5 h-5 ${item.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Label className="text-white font-medium">{item.label}</Label>
                        <p className="text-slate-400 text-sm mt-1 leading-relaxed">{item.desc}</p>
                      </div>
                      <Switch
                        checked={formData[item.key]}
                        onCheckedChange={(checked) => setFormData({ ...formData, [item.key]: checked })}
                        className="flex-shrink-0"
                      />
                    </motion.div>
                  );
                })}
              </div>

              <div className="border-t border-white/10 mt-6 pt-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-1 h-5 bg-gradient-to-b from-blue-500 to-orange-500 rounded-full" />
                  <h4 className="text-white font-medium">Department-Specific Notifications</h4>
                </div>
                <p className="text-slate-400 text-sm mb-4">Filter notifications by department</p>
                <div className="grid gap-4">
                  <motion.div 
                    whileHover={{ scale: 1.01 }}
                    className="flex items-start gap-4 p-4 rounded-xl border border-blue-500/20 bg-blue-500/10 transition-all"
                  >
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Activity className="w-5 h-5 text-blue-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <Label className="text-white font-medium">EMS Notifications</Label>
                      <p className="text-slate-400 text-sm mt-1">Receive EMS-related protocols and updates</p>
                    </div>
                    <Switch
                      checked={formData.ems_notifications_enabled}
                      onCheckedChange={(checked) => setFormData({ ...formData, ems_notifications_enabled: checked })}
                      className="flex-shrink-0"
                    />
                  </motion.div>
                  <motion.div 
                    whileHover={{ scale: 1.01 }}
                    className="flex items-start gap-4 p-4 rounded-xl border border-orange-500/20 bg-orange-500/10 transition-all"
                  >
                    <div className="w-10 h-10 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Flame className="w-5 h-5 text-orange-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <Label className="text-white font-medium">Fire Notifications</Label>
                      <p className="text-slate-400 text-sm mt-1">Receive Fire-related SOGs and updates</p>
                    </div>
                    <Switch
                      checked={formData.fire_notifications_enabled}
                      onCheckedChange={(checked) => setFormData({ ...formData, fire_notifications_enabled: checked })}
                      className="flex-shrink-0"
                    />
                  </motion.div>
                </div>
              </div>
            </GlassCard>

            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
              <Button onClick={handleSave} disabled={saveMutation.isPending} className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 shadow-lg shadow-blue-500/25">
                {saveMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Save Notification Preferences
              </Button>
            </motion.div>
          </TabsContent>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            <GlassCard>
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-purple-400" />
                Customize Dashboard Widgets
              </h3>
              <p className="text-slate-400 text-sm mb-6">Add or remove widgets from your home dashboard</p>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate(createPageUrl('Home') + '?editDashboard=true')}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-600/20 to-indigo-600/20 hover:from-purple-600/30 hover:to-indigo-600/30 rounded-xl transition-all duration-200 border border-purple-500/30 hover:border-purple-400/50 shadow-lg text-purple-300 font-semibold"
              >
                <Sliders className="w-4 h-4" />
                <span>Edit Dashboard</span>
              </motion.button>
            </GlassCard>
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



      {/* Delete Account Dialog */}
       <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="bg-slate-900 border-red-500/50 text-white w-[95vw] max-w-md shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-400">
              <AlertCircle className="w-6 h-6" />
              Delete Account
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
              <p className="text-sm text-red-300">
                <strong>Warning:</strong> This will permanently delete your profile data, preferences, and notifications. 
                This action cannot be undone.
              </p>
            </div>
            <div>
              <Label className="text-slate-300 mb-2 block">
                Type <span className="font-bold text-red-400">DELETE</span> to confirm
              </Label>
              <Input
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder="DELETE"
                className="bg-slate-800/50 border-slate-700/50 text-white selectable"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setShowDeleteDialog(false);
                  setDeleteConfirmation('');
                }}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmation !== 'DELETE'}
                className="flex-1 bg-red-600 hover:bg-red-700 font-bold disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Account
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}