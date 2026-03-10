import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Award, Calendar, FolderOpen, Sparkles, ExternalLink, GraduationCap, TrendingUp, AlertTriangle, Menu, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import SwipeableDrawer from '../components/layout/SwipeableDrawer';
import GlassCard from '../components/ui/GlassCard';
import TrainingCalendar from '../components/training/TrainingCalendar';
import CEUTracker from '../components/training/CEUTracker';
import TrainingResources from '../components/training/TrainingResources';
import ScenarioGenerator from '../components/training/ScenarioGenerator';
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
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showScenarioGen, setShowScenarioGen] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});

    // Handle deep-link from CEU assignment notifications
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab) setActiveTab(tab);
  }, []);

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'training_officer';

  const { data: featureToggles = [] } = useQuery({
    queryKey: ['feature-toggles'],
    queryFn: () => base44.entities.FeatureToggle.list(),
    initialData: []
  });

  const aiEnabled = featureToggles.find(t => t.feature_name === 'Protocol Navigator' && t.feature_category === 'general')?.is_enabled !== false;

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
    queryFn: () => base44.entities.Event.list('-date', 50)
  });

  const { data: resources = [] } = useQuery({
    queryKey: ['training-resources'],
    queryFn: () => base44.entities.TrainingResource.list()
  });

  const { data: settingsList = [] } = useQuery({
    queryKey: ['ceu-settings'],
    queryFn: () => base44.entities.CEUSettings.list()
  });

  const totalCEUs = ceuRecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);
  const now = new Date();
  
  // Determine user level and get EMS category settings
  const hasParamedic = certifications.some(c => c.certification_name?.toLowerCase().includes('paramedic'));
  const userLevel = hasParamedic ? 'Paramedic' : 'EMT';
  const categorySetting = settingsList.find(s => s.setting_key === 'categories');
  const categories = categorySetting?.setting_value?.list || [];
  const emsCategory = categories.find(c => c.name === 'EMS');

  const expiringSoon = certifications.filter(c => {
    const days = Math.floor((new Date(c.expiration_date) - now) / (1000 * 60 * 60 * 24));
    return days >= 0 && days <= 60;
  });
  const expired = certifications.filter(c => new Date(c.expiration_date) < now);

  const nextEvent = upcomingEvents
    .filter(e => e.date && new Date(e.date + 'T12:00:00') >= now && (e.type === 'training' || e.type === 'afa'))
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

  const recentCEUs = [...ceuRecords]
    .sort((a, b) => new Date(b.completion_date) - new Date(a.completion_date))
    .slice(0, 4);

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
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all backdrop-blur-sm relative z-50"
          >
            <Menu className="w-4 h-4" />
            <span className="text-sm font-medium hidden sm:inline">
              {activeTab === 'dashboard' ? 'Analytics' : activeTab === 'calendar' ? 'Calendar' : activeTab === 'ceu' ? 'My Training' : activeTab === 'resources' ? 'Resources' : 'Admin'}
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

      <ContentContainer>
        {/* Slide-out Drawer */}
        {showNavDrawer && createPortal(
          <SwipeableDrawer onClose={() => setShowNavDrawer(false)}>
            <div className="fixed top-0 left-0 h-full w-52 z-[9999] bg-slate-900 border-r border-slate-700/50 shadow-2xl flex flex-col translate-x-0">
              <div className="p-4 border-b border-slate-700/50">
                <div className="flex items-center justify-between">
                  <h2 className="text-white font-bold text-sm">Training</h2>
                  <button onClick={() => setShowNavDrawer(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
                {TABS.filter(tab => !tab.adminOnly || isAdmin).map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => { setActiveTab(tab.id); setShowNavDrawer(false); }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        isActive 
                          ? tab.adminOnly
                            ? 'bg-amber-500/25 text-amber-300 border-l-2 border-amber-500'
                            : 'bg-emerald-500/25 text-emerald-300 border-l-2 border-emerald-500'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${
                        isActive ? '' : tab.adminOnly ? 'bg-amber-500/15 text-amber-400' : 'bg-emerald-500/15 text-emerald-400'
                      }`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="flex-1 text-left text-xs">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </SwipeableDrawer>,
          document.body
        )}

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

            {/* CEU Progress Overview */}
            {(() => {
              const settingsCat = settingsList.find(s => s.setting_key === 'categories');
              const cats = settingsCat?.setting_value?.list || [];
              const emsData = cats.find(c => c.name === 'EMS');
              if (!emsData?.sub_types?.length) return null;
              const progItems = emsData.sub_types
                .map(st => {
                  const subTypeName = typeof st === 'string' ? st : st.name;
                  const required = userLevel === 'Paramedic' ? (typeof st === 'object' ? st.paramedic_hours || 0 : 0) : (typeof st === 'object' ? st.emt_hours || 0 : 0);
                  if (!required) return null;
                  const earned = ceuRecords.filter(r => r.training_sub_type === subTypeName && r.training_type === 'EMS').reduce((s, r) => s + r.ceu_hours, 0);
                  const pct = Math.min((earned / required) * 100, 100);
                  return { name: subTypeName, earned, required, pct };
                })
                .filter(Boolean);
              if (!progItems.length) return null;
              return (
                <GlassCard padding="p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-white font-semibold text-sm">EMS CEU Progress — {userLevel}</h3>
                    <span className="ml-auto text-xs text-slate-400">{totalCEUs.toFixed(1)} total hrs</span>
                  </div>
                  <div className="space-y-3">
                    {progItems.map(item => (
                      <div key={item.name} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">{item.name}</span>
                          <span className={item.pct >= 100 ? 'text-emerald-400 font-semibold' : item.pct >= 60 ? 'text-yellow-400' : 'text-red-400'}>
                            {item.earned}/{item.required} hrs {item.pct >= 100 ? '✓' : `${Math.round(item.pct)}%`}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${item.pct >= 100 ? 'bg-emerald-500' : item.pct >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                            style={{ width: `${item.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              );
            })()}

            {/* Recertification Status */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Award className="w-5 h-5 text-emerald-400" />
                <h3 className="text-white font-semibold text-lg">EMS Recertification Chart</h3>
              </div>
              
              {emsCategory && emsCategory.sub_types ? (
                <GlassCard padding="p-6">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart 
                      data={emsCategory.sub_types.map(st => {
                        const subTypeName = typeof st === 'string' ? st : st.name;
                        const requiredHours = userLevel === 'Paramedic' 
                          ? (typeof st === 'object' ? st.paramedic_hours || 0 : 0)
                          : (typeof st === 'object' ? st.emt_hours || 0 : 0);
                        const earnedHours = ceuRecords
                          .filter(r => r.training_sub_type === subTypeName && r.training_type === 'EMS')
                          .reduce((sum, r) => sum + r.ceu_hours, 0);
                        return {
                          name: subTypeName,
                          required: requiredHours,
                          earned: earnedHours
                        };
                      }).filter(d => d.required > 0)}
                      margin={{ top: 20, right: 30, left: 0, bottom: 60 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                      <XAxis dataKey="name" stroke="rgba(148,163,184,0.7)" angle={-45} textAnchor="end" height={100} />
                      <YAxis stroke="rgba(148,163,184,0.7)" />
                      <Tooltip contentStyle={{ backgroundColor: 'rgba(15,23,42,0.95)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', color: '#fff' }} />
                      <Legend wrapperStyle={{ color: 'rgba(148,163,184,0.9)' }} />
                      <Bar dataKey="earned" fill="#10b981" name="Earned (hrs)" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="required" fill="rgba(59,130,246,0.5)" name="Required (hrs)" radius={[8, 8, 0, 0]} />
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
                {expired.map(c => (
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
                {expiringSoon.map(c => {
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

      {aiEnabled && <ScenarioGenerator isOpen={showScenarioGen} onClose={() => setShowScenarioGen(false)} />}

      {aiEnabled && activeTab === 'resources' && (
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