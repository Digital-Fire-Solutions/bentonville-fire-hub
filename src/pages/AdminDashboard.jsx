import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import {
  Shield, Calendar, Users,
  Building2, Database, Layers, Monitor, Zap
} from 'lucide-react';
import AdminTabs from '../components/admin/AdminTabs';
import UserProfileSystem from '../components/admin/UserProfileSystem';
import DepartmentSetup from '../components/admin/department/DepartmentSetup';
import ScheduleReports from '../components/admin/ScheduleReports';
import SectionManager from '../components/admin/SectionManager';
import PdfIndexManager from '../components/admin/PdfIndexManager';
import FeatureToggleManager from '../components/admin/FeatureToggleManager';
import QuickLinksManager from '../components/admin/QuickLinksManager';

import { motion } from 'framer-motion';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

function SectionPanel({ icon: Icon, title, color, children }) {
  return (
    <GlassCard padding="p-0" className="overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10 bg-white/[0.02]">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center bg-gradient-to-br ${color} shadow-lg`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <h4 className="text-white font-semibold text-sm tracking-wide">{title}</h4>
      </div>
      <div className="p-5">{children}</div>
    </GlassCard>
  );
}

export default function AdminDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'department';
  const setActiveTab = (tab) => navigate(`/AdminDashboard?tab=${tab}`, { replace: true });

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
      setIsAdmin(user?.role === 'admin');
    };
    fetchUser();
  }, []);

  if (!isAdmin) {
    return (
      <PageContainer className="flex items-center justify-center">
        <GlassCard className="text-center max-w-md mx-4">
          <Shield className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Admin Access Required</h1>
          <p className="text-slate-400 mb-4">You need admin privileges to view this page.</p>
          <Link to={createPageUrl('Home')}>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="px-6 py-2.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl shadow-lg shadow-blue-500/25"
            >
              Return Home
            </motion.button>
          </Link>
        </GlassCard>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Admin Dashboard"
        subtitle="System management and configuration"
        icon={Shield}
        iconColor="bg-gradient-to-br from-purple-500 to-indigo-600"
        iconGlow="bg-purple-500/40"
      />

      <ContentContainer>
        <AdminTabs activeTab={activeTab} onChange={setActiveTab} />

        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-5"
        >
          {activeTab === 'department' && (
            <SectionPanel icon={Building2} title="Stations, Apparatus & Ranks" color="from-cyan-500 to-blue-600">
              <DepartmentSetup />
            </SectionPanel>
          )}

          {activeTab === 'general' && (
            <div className="space-y-5">
              <SectionPanel icon={Database} title="PDF Indexing" color="from-blue-500 to-cyan-600">
                <PdfIndexManager />
              </SectionPanel>
              <SectionPanel icon={Layers} title="Protocol Sections" color="from-purple-500 to-indigo-600">
                <div className="grid md:grid-cols-2 gap-5">
                  <SectionManager type="EMS" />
                  <SectionManager type="Fire" />
                </div>
              </SectionPanel>
            </div>
          )}

          {activeTab === 'site' && (
            <div className="space-y-5">
              <SectionPanel icon={Zap} title="Quick Links" color="from-cyan-500 to-blue-600">
                <QuickLinksManager />
              </SectionPanel>
              <SectionPanel icon={Monitor} title="Feature Toggles" color="from-teal-500 to-emerald-600">
                <FeatureToggleManager />
              </SectionPanel>
            </div>
          )}

          {activeTab === 'scheduler' && (
            <SectionPanel icon={Calendar} title="Schedule Reports" color="from-orange-500 to-amber-600">
              <ScheduleReports />
            </SectionPanel>
          )}

          {activeTab === 'users' && (
            <SectionPanel icon={Users} title="User Profiles & Roles" color="from-purple-500 to-fuchsia-600">
              <UserProfileSystem currentUserEmail={currentUser?.email} />
            </SectionPanel>
          )}
        </motion.div>
      </ContentContainer>
    </PageContainer>
  );
}