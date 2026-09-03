import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import {
  Shield, Settings, CheckSquare, Calendar, Users,
  Building2, Database, Layers
} from 'lucide-react';
import UserProfileSystem from '../components/admin/UserProfileSystem';
import DepartmentSetup from '../components/admin/department/DepartmentSetup';
import ScheduleReports from '../components/admin/ScheduleReports';
import ChecklistManager from '../components/admin/ChecklistManager';
import ChecklistAlertManager from '../components/admin/ChecklistAlertManager';
import HomeLayoutEditor from '../components/admin/HomeLayoutEditor';
import SectionManager from '../components/admin/SectionManager';
import FeatureToggleManager from '../components/admin/FeatureToggleManager';
import PdfIndexManager from '../components/admin/PdfIndexManager';
import ITGuyAssistant from '../components/admin/ITGuyAssistant';
import StationColorManager from '../components/admin/StationColorManager';

import { motion } from 'framer-motion';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

const TABS = [
  { id: 'department', label: 'Department Setup', icon: Building2, color: 'from-cyan-500 to-blue-600' },
  { id: 'general', label: 'General Settings', icon: Settings, color: 'from-blue-500 to-indigo-600' },
  { id: 'checks', label: 'Department Checks', icon: CheckSquare, color: 'from-emerald-500 to-green-600' },
  { id: 'scheduler', label: 'Scheduler & Reports', icon: Calendar, color: 'from-orange-500 to-amber-600' },
  { id: 'users', label: 'User Management', icon: Users, color: 'from-purple-500 to-fuchsia-600' },
];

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
        {/* Tab bar */}
        <div className="sticky top-20 z-30 -mx-1 px-1 py-3 mb-5 bg-slate-950/60 backdrop-blur-xl rounded-2xl border border-white/10 shadow-lg">
          <div className="flex gap-2 overflow-x-auto scrollbar-thin">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? `bg-gradient-to-br ${tab.color} text-white shadow-lg`
                      : 'bg-slate-800/40 text-slate-400 hover:text-white hover:bg-slate-700/50 border border-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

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
              <SectionPanel icon={Settings} title="Home Layout" color="from-blue-500 to-indigo-600">
                <HomeLayoutEditor defaultCollapsed={true} />
              </SectionPanel>
              <SectionPanel icon={Settings} title="Station Colors" color="from-blue-500 to-cyan-600">
                <StationColorManager defaultCollapsed={true} />
              </SectionPanel>
              <SectionPanel icon={Settings} title="Feature Toggles" color="from-blue-500 to-indigo-600">
                <FeatureToggleManager defaultCollapsed={true} />
              </SectionPanel>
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

          {activeTab === 'checks' && (
            <div className="space-y-5">
              <SectionPanel icon={CheckSquare} title="Checklist Alerts" color="from-emerald-500 to-green-600">
                <ChecklistAlertManager collapsed={true} onToggle={() => {}} />
              </SectionPanel>
              <SectionPanel icon={CheckSquare} title="Checklist Manager" color="from-emerald-500 to-teal-600">
                <ChecklistManager collapsed={true} onToggle={() => {}} />
              </SectionPanel>
              <SectionPanel icon={Layers} title="Inspection Checklist Sections" color="from-green-500 to-emerald-600">
                <div className="grid md:grid-cols-3 gap-5">
                  <SectionManager type="Station" entityType="ChecklistSection" />
                  <SectionManager type="Apparatus" entityType="ChecklistSection" />
                  <SectionManager type="Equipment" entityType="ChecklistSection" />
                </div>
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

      <ITGuyAssistant />
    </PageContainer>
  );
}