import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Award, Calendar, FolderOpen, Sparkles, ExternalLink, GraduationCap, TrendingUp, AlertTriangle, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import PageHeader from '../components/layout/PageHeader';
import SwipeableDrawer from '../components/layout/SwipeableDrawer';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';

import GlassCard from '../components/ui/GlassCard';
import TrainingCalendar from '../components/training/TrainingCalendar';
import CEUTracker from '../components/training/CEUTracker';
import TrainingResources from '../components/training/TrainingResources.jsx';
const ScenarioGenerator = React.lazy(() => import('../components/training/ScenarioGenerator'));
import AdminCEUOverview from '../components/training/AdminCEUOverview';

import { ShieldCheck } from 'lucide-react';

const TABS = [
  { id: 'dashboard', label: 'Analytics', icon: TrendingUp },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'ceu', label: 'My Training', icon: Award },
  { id: 'resources', label: 'Resources', icon: FolderOpen },
  { id: 'admin', label: 'CEU Admin', icon: ShieldCheck, adminOnly: true },
];

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <GlassCard padding="p-4">
      <div className="flex items-center gap-3">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="text-2xl font-bold text-white">{value}</p>
          <p className="text-xs text-slate-400">{label}</p>
        </div>
      </div>
    </GlassCard>
  );
}

export default function Training() {
  const [currentUser, setCurrentUser] = useState(null);
  const [showScenarioGen, setShowScenarioGen] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'dashboard';
  const setActiveTab = (tab) => navigate(`/Training?tab=${tab}`, { replace: true });

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'training_officer';

  const { data: featureToggles = [] } = useQuery({
    queryKey: ['feature-toggles'],
    queryFn: () => base44.entities.FeatureToggle.list(),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    initialData: []
  });

  const aiEnabled = (featureToggles || []).find(t => t?.feature_name === 'Protocol Navigator' && t?.feature_category === 'general')?.is_enabled !== false;

  const { data: ceuRecords = [] } = useQuery({
    queryKey: ['ceu-records-summary', currentUser?.email],
    queryFn: () => base44.entities.CEURecord.filter({ user_email: currentUser.email }),
    enabled: !!currentUser?.email
  });

  const { data: certifications = [] } = useQuery({
    queryKey: ['certifications-summary', currentUser?.email],
    queryFn: () => base44.entities.TrainingCertification.filter({ user_email: currentUser.email }),
    enabled: !!currentUser?.email
  });

  const { data: upcomingEvents = [] } = useQuery({
    queryKey: ['upcoming-training-events'],
    queryFn: () => base44.entities.Event.list('-date', 50),
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const { data: settingsList = [] } = useQuery({
    queryKey: ['ceu-settings'],
    queryFn: () => base44.entities.CEUSettings.list(),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const totalCEUs = (ceuRecords || []).reduce((s, r) => s + (r?.ceu_hours || 0), 0);
  const now = new Date();
  
  // Determine user level and get EMS category settings
  const hasParamedic = (certifications || []).some(c => c?.certification_name?.toLowerCase().includes('paramedic'));
  const userLevel = hasParamedic ? 'Paramedic' : 'EMT';
  const categorySetting = (settingsList || []).find(s => s?.setting_key === 'categories');
  const categories = categorySetting?.setting_value?.list || [];
  const emsCategory = categories.find(c => c?.name === 'EMS');

  const emsChartData = useMemo(() => {
    try {
      const subTypes = emsCategory?.sub_types;
      if (!Array.isArray(subTypes) || subTypes.length === 0) return [];
      const result = [];
      for (const st of subTypes) {
        if (st == null) continue;
        const subTypeName = typeof st === 'string' ? st : (st?.name || '');
        if (!subTypeName) continue;
        const requiredHours = userLevel === 'Paramedic'
          ? (typeof st === 'object' ? Number(st?.paramedic_hours) || 0 : 0)
          : (typeof st === 'object' ? Number(st?.emt_hours) || 0 : 0);
        const earnedHours = (ceuRecords || [])
          .filter(r => r?.training_sub_type === subTypeName && r?.training_type === 'EMS')
          .reduce((sum, r) => sum + (Number(r?.ceu_hours) || 0), 0);
        // Only push strictly plain objects with primitive values
        result.push({ name: String(subTypeName), required: requiredHours, earned: earnedHours });
      }
      return result;
    } catch {
      return [];
    }
  }, [emsCategory, ceuRecords, userLevel]);

  const expiringSoon = (certifications || []).filter(c => {
    if (!c?.expiration_date) return false;
    const days = Math.floor((new Date(c.expiration_date) - now) / (1000 * 60 * 60 * 24));
    return days >= 0 && days <= 60;
  });
  const expired = (certifications || []).filter(c => c?.expiration_date && new Date(c.expiration_date) < now);

  const nextEvent = upcomingEvents
    .filter(e => e.date && new Date(e.date + 'T12:00:00') >= now && (e.type === 'training' || e.type === 'afa'))
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

  return (
    <PageContainer>
      <PageHeader
        title="Training"
        subtitle="Learning & Development Hub"
        icon={GraduationCap}
        iconColor="bg-gradient-to-br from-emerald-500 to-teal-600"
        iconGlow="bg-emerald-500/40"
        headerBg="linear-gradient(135deg, rgba(2,40,35,0.97) 0%, rgba(5,50,42,0.93) 40%, rgba(15,23,42,0.95) 100%)"
        accentColor="#10b981"

        leftContent={
          <button
            onClick={() => setShowNavDrawer(true)}
            className="flex md:hidden items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all backdrop-blur-sm relative z-50"
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            <span className="text-sm font-medium hidden sm:inline">
              {TABS.find(t => t.id === activeTab)?.label || 'Menu'}
            </span>
          </button>
        }
        rightContent={
          <a href="https://www.nwatoa.site/training-calendar/" target="_blank" rel="noopener noreferrer">
            <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="flex items-center gap-1.5 px-3 py-2 bg-slate-700/60 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-all text-sm border border-white/10">
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">NWA TOA</span>
            </motion.button>
          </a>
        }
      />

      {showNavDrawer && createPortal(
        <SwipeableDrawer onClose={() => setShowNavDrawer(false)}>
          <div className="fixed top-0 left-0 h-full w-52 z-[9999] bg-zinc-950 border-r border-emerald-900/40 shadow-2xl flex flex-col">
            <div className="p-4 border-b border-emerald-900/40 flex items-center justify-between">
              <h2 className="text-white font-bold text-sm tracking-widest uppercase">🎓 Training</h2>
              <button onClick={() => setShowNavDrawer(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-emerald-900/30 transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
              {TABS.filter(tab => !tab.adminOnly || isAdmin).map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button key={tab.id} onClick={() => { setActiveTab(tab.id); setShowNavDrawer(false); }} className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-emerald-500/20 text-emerald-300 border-l-2 border-emerald-500' : 'text-slate-400 hover:text-slate-200 hover:bg-emerald-900/20'}`}>
                    <span className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 bg-emerald-500/15 text-emerald-400"><Icon className="w-3.5 h-3.5" /></span>
                    <span className="flex-1 text-left text-xs">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </SwipeableDrawer>,
        document.body
      )}

      <ContentContainer>
        {/* Loading skeleton */}
        {!currentUser && (
          <div className="space-y-4 animate-pulse">
            <div className="h-32 bg-slate-800/60 rounded-2xl" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-slate-800/60 rounded-xl" />)}
            </div>
            <div className="h-64 bg-slate-800/60 rounded-2xl" />
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'dashboard' && currentUser && (
          <div className="space-y-6">



            {/* Recertification Status */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Award className="w-5 h-5 text-emerald-400" />
                <h3 className="text-white font-semibold text-lg">EMS Recertification Chart</h3>
              </div>
              
              {Array.isArray(emsChartData) && emsChartData.length > 0 ? (
                <GlassCard padding="p-6">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={emsChartData.map(d => ({ name: d.name, required: d.required, earned: d.earned }))} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                      <XAxis dataKey="name" stroke="rgba(148,163,184,0.7)" angle={-45} textAnchor="end" height={100} />
                      <YAxis stroke="rgba(148,163,184,0.7)" />
                      <Tooltip contentStyle={{ backgroundColor: 'rgba(15,23,42,0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', color: '#fff' }} />
                      <Legend wrapperStyle={{ color: 'rgba(148,163,184,0.9)' }} />
                      <Bar dataKey="earned" fill="#10b981" name="Earned (hrs)" />
                      <Bar dataKey="required" fill="rgba(59,130,246,0.5)" name="Required (hrs)" />
                    </BarChart>
                  </ResponsiveContainer>
                </GlassCard>
              ) : (
                <GlassCard padding="p-5">
                  <p className="text-slate-400 text-sm">No recertification categories configured</p>
                </GlassCard>
              )}
            </div>

            {/* Alerts */}
            {(expired.length > 0 || expiringSoon.length > 0) && (
              <div className="space-y-2">
                {expired.filter(Boolean).map(c => (
                  <button
                    key={c.id}
                    onClick={() => setActiveTab('ceu')}
                    className="w-full flex items-center gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-3 hover:bg-red-500/20 transition-colors text-left"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <div className="flex-1">
                      <span className="text-red-400 font-bold text-xs uppercase">Expired</span>
                      <p className="text-white text-sm">{c.certification_name}</p>
                    </div>
                    <span className="text-slate-400 text-xs">{new Date(c.expiration_date).toLocaleDateString()}</span>
                  </button>
                ))}
                {expiringSoon.filter(Boolean).map(c => {
                  const days = Math.floor((new Date(c.expiration_date) - now) / (1000 * 60 * 60 * 24));
                  return (
                    <button
                      key={c.id}
                      onClick={() => setActiveTab('ceu')}
                      className="w-full flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3 hover:bg-yellow-500/20 transition-colors text-left"
                    >
                      <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                      <div className="flex-1">
                        <span className="text-yellow-400 font-bold text-xs uppercase">Renew Soon</span>
                        <p className="text-white text-sm">{c.certification_name}</p>
                      </div>
                      <span className="text-yellow-400 text-xs font-semibold">{days}d left</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Summary Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Total CEU Hours" value={totalCEUs.toFixed(1)} icon={Award} color="bg-gradient-to-br from-emerald-500 to-teal-600" />
              <StatCard label="Certifications" value={certifications.length} icon={BookOpen} color="bg-gradient-to-br from-blue-500 to-indigo-600" />
              <StatCard label="Expiring Soon" value={expiringSoon.length} icon={Calendar} color={expiringSoon.length > 0 ? "bg-gradient-to-br from-yellow-500 to-orange-600" : "bg-gradient-to-br from-slate-600 to-slate-700"} />
              <StatCard label="Next Event" value={nextEvent ? 'Scheduled' : 'None'} icon={Calendar} color="bg-gradient-to-br from-purple-500 to-pink-600" />
            </div>
          </div>
        )}

        {activeTab === 'calendar' && !currentUser && (
          <div className="space-y-3 animate-pulse">
            <div className="h-10 bg-slate-800/60 rounded-xl" />
            <div className="h-64 bg-slate-800/60 rounded-2xl" />
          </div>
        )}
        {activeTab === 'calendar' && <TrainingCalendar isAdmin={isAdmin} currentUser={currentUser} />}
        {activeTab === 'ceu' && currentUser && <CEUTracker currentUser={currentUser} isAdmin={isAdmin} />}
        {activeTab === 'resources' && <TrainingResources isAdmin={isAdmin} />}
        {activeTab === 'admin' && isAdmin && <AdminCEUOverview currentUser={currentUser} isTrainingOfficer={currentUser?.role === 'training_officer'} />}
      </ContentContainer>

      {aiEnabled && (
        <Suspense fallback={null}>
          <ScenarioGenerator isOpen={showScenarioGen} onClose={() => setShowScenarioGen(false)} />
        </Suspense>
      )}

      {aiEnabled && (activeTab === 'resources' || activeTab === 'dashboard') && (
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setShowScenarioGen(true)}
          className="fixed right-6 bottom-24 md:bottom-8 z-40 w-14 h-14 bg-gradient-to-br from-purple-500 to-blue-600 rounded-full shadow-2xl shadow-purple-500/50 flex items-center justify-center"
        >
          <Sparkles className="w-6 h-6 text-white" />
        </motion.button>
      )}
    </PageContainer>
  );
}