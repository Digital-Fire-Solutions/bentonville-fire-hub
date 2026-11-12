import React from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { User, Star, Settings, Loader2, Flame, Stethoscope, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { motion } from 'framer-motion';
import { createPageUrl } from '@/utils';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import ProfileSummaryCard from '../components/profile/ProfileSummaryCard';
import ProfileIdentityCard from '../components/profile/ProfileIdentityCard';
import ProfileAssignmentCard from '../components/profile/ProfileAssignmentCard';
import ProfileFavorites from '../components/profile/ProfileFavorites';
import ProfileAccountCard from '../components/profile/ProfileAccountCard';
import { useMyPreferences } from '@/hooks/useUserPreferences';

export default function Profile() {
  const { data: currentUser, isLoading: userLoading } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });

  const { data: preferences, isLoading: prefsLoading } = useMyPreferences(currentUser?.email);

  const { data: protocols = [] } = useQuery({
    queryKey: ['all-protocols'],
    queryFn: () => base44.entities.Protocol.list(),
  });

  const { data: departmentRanks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
  });

  if (userLoading || prefsLoading || !currentUser) {
    return (
      <PageContainer className="flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
      </PageContainer>
    );
  }

  const rank = departmentRanks.find((r) => r.id === currentUser.department_rank_id);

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
                <span className="hidden sm:inline">Display & Notifications</span>
              </Button>
            </motion.div>
          </Link>
        }
      />

      <ContentContainer maxWidth="4xl">
        <ProfileSummaryCard currentUser={currentUser} preferences={preferences} />

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1">
            <TabsTrigger value="profile" className="data-[state=active]:bg-white/10 data-[state=active]:text-white">
              <User className="w-3.5 h-3.5 mr-1.5" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="favorites" className="data-[state=active]:bg-white/10 data-[state=active]:text-white">
              <Star className="w-3.5 h-3.5 mr-1.5" />
              Favorites
            </TabsTrigger>
            <TabsTrigger value="account" className="data-[state=active]:bg-white/10 data-[state=active]:text-white">
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Account
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            <ProfileIdentityCard currentUser={currentUser} preferences={preferences} />
            <ProfileAssignmentCard currentUser={currentUser} preferences={preferences} />

            <GlassCard className="border-orange-500/20">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-400" />
                Department Rank & EMS Level
              </h3>
              <p className="text-slate-400 text-sm mb-4">Managed by administrators</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2 bg-slate-800/30 border border-white/10 rounded-lg p-3">
                  <span className="text-slate-300 text-sm flex items-center gap-1">
                    <Flame className="w-3 h-3 text-orange-400" /> Department Rank
                  </span>
                  <div className="text-white">{rank?.name || 'Not set'}</div>
                </div>
                <div className="space-y-2 bg-slate-800/30 border border-white/10 rounded-lg p-3">
                  <span className="text-slate-300 text-sm flex items-center gap-1">
                    <Stethoscope className="w-3 h-3 text-blue-400" /> EMS Level
                  </span>
                  <div className="text-white">
                    {currentUser.ems_level && currentUser.ems_level !== 'None' ? currentUser.ems_level : 'Not set'}
                  </div>
                </div>
              </div>
            </GlassCard>
          </TabsContent>

          <TabsContent value="favorites">
            <ProfileFavorites preferences={preferences} protocols={protocols} />
          </TabsContent>

          <TabsContent value="account">
            <ProfileAccountCard currentUser={currentUser} preferences={preferences} />
          </TabsContent>
        </Tabs>
      </ContentContainer>
    </PageContainer>
  );
}