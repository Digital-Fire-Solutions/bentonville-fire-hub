import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { 
  Shield, Settings, CheckSquare, Calendar, Users, 
  ChevronRight, ChevronDown, Palette, Layout, Bell,
  Database, Layers, BarChart3
} from 'lucide-react';
import UserProfileSystem from '../components/admin/UserProfileSystem';
import ScheduleReports from '../components/admin/ScheduleReports';
import ChecklistManager from '../components/admin/ChecklistManager';
import ChecklistAlertManager from '../components/admin/ChecklistAlertManager';
import HomeLayoutEditor from '../components/admin/HomeLayoutEditor';
import ThemeManager from '../components/admin/ThemeManager';
import SectionManager from '../components/admin/SectionManager';
import FeatureToggleManager from '../components/admin/FeatureToggleManager';
import ITGuyAssistant from '../components/admin/ITGuyAssistant';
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
      className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden"
    >
      <button 
        onClick={onToggle}
        className="w-full p-6 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 ${color} rounded-xl flex items-center justify-center shadow-lg`}>
            <Icon className="w-6 h-6 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-white font-bold text-lg">{title}</h3>
            <p className="text-slate-400 text-sm">{description}</p>
          </div>
        </div>
        {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronRight className="w-5 h-5 text-slate-400" />}
      </button>
      
      {isExpanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="border-t border-slate-700/50"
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
          {/* General Settings */}
          <CategoryCard
            icon={Settings}
            title="General Settings"
            description="App customization, themes, and feature toggles"
            color="bg-gradient-to-br from-blue-500 to-blue-600"
            isExpanded={expandedSections.general}
            onToggle={() => toggleSection('general')}
          >
            <div className="p-6 space-y-6">
              <HomeLayoutEditor defaultCollapsed={true} />
              <ThemeManager defaultCollapsed={true} />
              <FeatureToggleManager defaultCollapsed={true} />
              
              {/* Section Management */}
              <div className="bg-slate-900/50 border border-slate-700/50 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-slate-700/50">
                  <div className="flex items-center gap-3">
                    <Layers className="w-5 h-5 text-purple-400" />
                    <h4 className="text-white font-semibold">Section Management</h4>
                  </div>
                </div>
                <div className="p-5 space-y-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <SectionManager type="EMS" />
                    <SectionManager type="Fire" />
                  </div>
                  <div className="border-t border-slate-700 pt-6">
                    <h5 className="text-white font-medium mb-4">Inspection Checklist Sections</h5>
                    <div className="grid md:grid-cols-3 gap-6">
                      <SectionManager type="Station" entityType="ChecklistSection" />
                      <SectionManager type="Apparatus" entityType="ChecklistSection" />
                      <SectionManager type="Equipment" entityType="ChecklistSection" />
                    </div>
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