import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { User, Flame, Stethoscope, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import ProfileTabs, { PROFILE_TABS } from '../components/profile/ProfileTabs';
import ProfileSummaryCard from '../components/profile/ProfileSummaryCard';
import ProfileIdentityCard from '../components/profile/ProfileIdentityCard';
import ProfileAssignmentCard from '../components/profile/ProfileAssignmentCard';
import ProfileFavorites from '../components/profile/ProfileFavorites';
import ProfileDisplaySettings from '../components/profile/ProfileDisplaySettings';
import ProfileAccountCard from '../components/profile/ProfileAccountCard';
import CalendarSyncCard from '../components/profile/CalendarSyncCard';
import CalendarSubscriptionCard from '../components/profile/CalendarSubscriptionCard';
import { useMyPreferences } from '@/hooks/useUserPreferences';

export default function Profile() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab') || 'profile';
  const activeTab = PROFILE_TABS.some((t) => t.id === requestedTab) ? requestedTab : 'profile';

  const setActiveTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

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
      />

      <ContentContainer maxWidth="4xl">
        <ProfileTabs activeTab={activeTab} onChange={setActiveTab} />

        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <ProfileSummaryCard currentUser={currentUser} preferences={preferences} />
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
            </div>
          )}

          {activeTab === 'calendar' && (
            <div className="space-y-6">
              <CalendarSyncCard currentUser={currentUser} />
              <CalendarSubscriptionCard currentUser={currentUser} />
            </div>
          )}

          {activeTab === 'favorites' && (
            <ProfileFavorites preferences={preferences} protocols={protocols} />
          )}

          {activeTab === 'display' && (
            <ProfileDisplaySettings currentUser={currentUser} preferences={preferences} />
          )}

          {activeTab === 'account' && (
            <ProfileAccountCard currentUser={currentUser} preferences={preferences} />
          )}
        </motion.div>
      </ContentContainer>
    </PageContainer>
  );
}