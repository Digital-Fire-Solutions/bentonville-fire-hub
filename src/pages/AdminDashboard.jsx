import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { 
  Shield, Settings, CheckSquare, Calendar, Users, 
  ChevronRight, ChevronDown, Bell,
  Database, Layers, BarChart3, Building2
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

function CategoryCard({ icon: Icon, title, description, isExpanded, onToggle, children, color = 'bg-indigo-600' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="group bg-slate-800/50 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-300 hover:border-white/20"
    >
      <button 
        onClick={onToggle}
        className="w-full p-6 flex items-center justify-between hover:bg-white/5 transition-all duration-300"
      >
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className={`absolute inset-0 ${color} rounded-xl blur-lg opacity-50 group-hover:opacity-70 transition-opacity`} />
            <div className={`relative w-14 h-14 ${color} rounded-xl flex items-center justify-center shadow-lg border border-white/20`}>
              <Icon className="w-7 h-7 text-white" />
            </div>
          </div>
          <div className="text-left">
            <h3 className="text-white font-bold text-xl bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">{title}</h3>
            <p className="text-slate-400 text-sm mt-0.5">{description}</p>
          </div>
        </div>
        <motion.div
          animate={{ rotate: isExpanded ? 180 : 0 }}
          transition={{ duration: 0.3 }}
        >
          <ChevronDown className="w-6 h-6 text-slate-400 group-hover:text-slate-300 transition-colors" />
        </motion.div>
      </button>
      
      {isExpanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className="border-t border-white/10 bg-slate-900/30"
        >
          {children}
        </motion.div>
      )}
    </motion.div>
  );
}

export default function AdminDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    department: true,
    general: false,
    checks: false,
    scheduler: false,
    users: false
  });

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
      setIsAdmin(user?.role === 'admin');
    };
    fetchUser();
  }, []);

  const toggleSection = (section) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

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
        <div className="space-y-6">
          {/* Department Setup */}
          <CategoryCard
            icon={Building2}
            title="Department Setup"
            description="Stations, apparatus, ranks, and department configuration"
            color="bg-gradient-to-br from-cyan-500 to-blue-600"
            isExpanded={expandedSections.department}
            onToggle={() => toggleSection('department')}
          >
            <div className="p-6">
              <DepartmentSetup />
            </div>
          </CategoryCard>

          {/* General Settings */}
          <CategoryCard
            icon={Settings}
            title="General Settings"
            description="App customization and feature toggles"
            color="bg-gradient-to-br from-blue-500 to-blue-600"
            isExpanded={expandedSections.general}
            onToggle={() => toggleSection('general')}
          >
            <div className="p-6 space-y-6">
              <HomeLayoutEditor defaultCollapsed={true} />
              <StationColorManager defaultCollapsed={true} />
              <FeatureToggleManager defaultCollapsed={true} />
              
              {/* PDF Indexing */}
              <div className="bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden shadow-lg">
                <div className="p-6 border-b border-white/10 bg-gradient-to-r from-blue-500/10 to-cyan-500/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-lg flex items-center justify-center">
                      <Database className="w-5 h-5 text-white" />
                    </div>
                    <h4 className="text-white font-bold text-lg">PDF Indexing</h4>
                  </div>
                </div>
                <div className="p-6">
                  <PdfIndexManager />
                </div>
              </div>
              
              {/* Protocol Section Management */}
              <div className="bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden shadow-lg">
                <div className="p-6 border-b border-white/10 bg-gradient-to-r from-purple-500/10 to-indigo-500/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center">
                      <Layers className="w-5 h-5 text-white" />
                    </div>
                    <h4 className="text-white font-bold text-lg">Protocol Sections</h4>
                  </div>
                </div>
                <div className="p-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <SectionManager type="EMS" />
                    <SectionManager type="Fire" />
                  </div>
                </div>
              </div>
            </div>
          </CategoryCard>

          {/* Department Checks */}
          <CategoryCard
            icon={CheckSquare}
            title="Department Checks"
            description="Daily checklists and inspection management"
            color="bg-gradient-to-br from-green-500 to-green-600"
            isExpanded={expandedSections.checks}
            onToggle={() => toggleSection('checks')}
          >
            <div className="p-6 space-y-6">
              <ChecklistAlertManager collapsed={true} onToggle={() => {}} />
              <ChecklistManager collapsed={true} onToggle={() => {}} />
              
              {/* Inspection Checklist Sections */}
              <div className="bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden shadow-lg">
                <div className="p-6 border-b border-white/10 bg-gradient-to-r from-green-500/10 to-emerald-500/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
                      <Layers className="w-5 h-5 text-white" />
                    </div>
                    <h4 className="text-white font-bold text-lg">Inspection Checklist Sections</h4>
                  </div>
                </div>
                <div className="p-6">
                  <div className="grid md:grid-cols-3 gap-6">
                    <SectionManager type="Station" entityType="ChecklistSection" />
                    <SectionManager type="Apparatus" entityType="ChecklistSection" />
                    <SectionManager type="Equipment" entityType="ChecklistSection" />
                  </div>
                </div>
              </div>
            </div>
          </CategoryCard>

          {/* Scheduler & Reports */}
          <CategoryCard
            icon={Calendar}
            title="Scheduler & Reports"
            description="Schedule management and reporting tools"
            color="bg-gradient-to-br from-orange-500 to-orange-600"
            isExpanded={expandedSections.scheduler}
            onToggle={() => toggleSection('scheduler')}
          >
            <div className="p-6">
              <ScheduleReports />
            </div>
          </CategoryCard>

          {/* User Management */}
          <CategoryCard
            icon={Users}
            title="User Management"
            description="User profiles, roles, and personnel management"
            color="bg-gradient-to-br from-purple-500 to-purple-600"
            isExpanded={expandedSections.users}
            onToggle={() => toggleSection('users')}
          >
            <div className="p-6">
              <UserProfileSystem currentUserEmail={currentUser?.email} />
            </div>
          </CategoryCard>
        </div>
      </ContentContainer>

      <ITGuyAssistant />
    </PageContainer>
  );
}