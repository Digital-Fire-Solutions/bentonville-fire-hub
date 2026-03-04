import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Award, Calendar, FolderOpen, Sparkles, ExternalLink, GraduationCap, TrendingUp, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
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
        {/* Tab Navigation */}
        <div className="flex bg-slate-800/60 backdrop-blur rounded-2xl p-1 mb-6 gap-1">
          {TABS.filter(tab => !tab.adminOnly || isAdmin).map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-semibold transition-all duration-200 flex-1 min-w-0 ${
                  isActive
                    ? tab.adminOnly
                      ? 'bg-gradient-to-b from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30'
                      : 'bg-gradient-to-b from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate w-full text-center leading-tight px-1">
                  {tab.adminOnly ? 'Admin' : tab.label.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Total CEU Hours" value={totalCEUs.toFixed(1)} icon={Award} color="bg-gradient-to-br from-emerald-500 to-teal-600" />
              <StatCard label="Certifications" value={certifications.length} icon={BookOpen} color="bg-gradient-to-br from-blue-500 to-indigo-600" />
              <StatCard label="Expiring Soon" value={expiringSoon.length} icon={Calendar} color={expiringSoon.length > 0 ? "bg-gradient-to-br from-yellow-500 to-orange-600" : "bg-gradient-to-br from-slate-600 to-slate-700"} />
              <StatCard label="Resources" value={resources.length} icon={FolderOpen} color="bg-gradient-to-br from-purple-500 to-pink-600" />
            </div>

            {/* Cert Alerts */}
            {(expired.length > 0 || expiringSoon.length > 0) && (
              <div className="space-y-2">
                {expired.map(c => (
                  <div key={c.id} className="flex items-center gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                    <span className="text-red-400 font-bold text-xs uppercase">Expired</span>
                    <span className="text-white text-sm">{c.certification_name}</span>
                    <span className="text-slate-400 text-xs ml-auto">{new Date(c.expiration_date).toLocaleDateString()}</span>
                  </div>
                ))}
                {expiringSoon.map(c => {
                  const days = Math.floor((new Date(c.expiration_date) - now) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={c.id} className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3">
                      <span className="text-yellow-400 font-bold text-xs uppercase">Renew Soon</span>
                      <span className="text-white text-sm">{c.certification_name}</span>
                      <span className="text-yellow-400 text-xs ml-auto">{days}d left</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-5">
              {/* Next training event */}
              <GlassCard padding="p-5">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" /> Next Training
                </h3>
                {nextEvent ? (
                  <div>
                    <p className="text-xl font-bold text-white">{nextEvent.title}</p>
                    <p className="text-emerald-400 font-medium mt-1">
                      {new Date(nextEvent.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                    </p>
                    {nextEvent.time && <p className="text-slate-400 text-sm mt-1">{nextEvent.time}{nextEvent.end_time && ` – ${nextEvent.end_time}`}</p>}
                    {nextEvent.location && <p className="text-slate-400 text-sm">{nextEvent.location}</p>}
                    <div className="flex gap-2 mt-3">
                      {nextEvent.shift && <span className="text-xs px-2 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">Shift {nextEvent.shift}</span>}
                      {nextEvent.ceu_hours > 0 && <span className="text-xs px-2 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">{nextEvent.ceu_hours} CEU hrs</span>}
                    </div>
                    <button onClick={() => setActiveTab('calendar')} className="mt-4 text-xs text-emerald-400 hover:text-emerald-300 underline">View full calendar →</button>
                  </div>
                ) : (
                  <div>
                    <p className="text-slate-400">No upcoming training scheduled</p>
                    {isAdmin && <button onClick={() => setActiveTab('calendar')} className="mt-2 text-xs text-emerald-400 underline">Add one →</button>}
                  </div>
                )}
              </GlassCard>

              {/* Recent CEU activity */}
              <GlassCard padding="p-5">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-400" /> Recent Training
                </h3>
                {recentCEUs.length === 0 ? (
                  <div>
                    <p className="text-slate-400">No CEU history yet</p>
                    <button onClick={() => setActiveTab('ceu')} className="mt-2 text-xs text-emerald-400 underline">Log your first CEU →</button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recentCEUs.map(r => (
                      <div key={r.id} className="flex items-center justify-between">
                        <div>
                          <p className="text-white text-sm font-medium">{r.training_title}</p>
                          <p className="text-xs text-slate-400">{new Date(r.completion_date).toLocaleDateString()} · {r.training_type}</p>
                        </div>
                        <span className="text-emerald-400 font-bold text-sm">{r.ceu_hours}h</span>
                      </div>
                    ))}
                    <button onClick={() => setActiveTab('ceu')} className="text-xs text-emerald-400 underline">View all →</button>
                  </div>
                )}
              </GlassCard>
            </div>

            {/* AI Scenario Launcher */}
            {aiEnabled && (
              <motion.button
                onClick={() => setShowScenarioGen(true)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full bg-gradient-to-r from-purple-600/20 to-blue-600/20 hover:from-purple-600/30 hover:to-blue-600/30 border border-purple-500/30 rounded-2xl p-5 text-left transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/30 flex-shrink-0">
                    <Sparkles className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <p className="text-white font-bold text-lg">AI Scenario Generator</p>
                    <p className="text-slate-400 text-sm">Generate realistic EMS, Fire, or Rescue training scenarios instantly</p>
                  </div>
                  <div className="ml-auto text-purple-400 group-hover:translate-x-1 transition-transform text-lg">→</div>
                </div>
              </motion.button>
            )}
          </div>
        )}

        {activeTab === 'calendar' && <TrainingCalendar isAdmin={isAdmin} currentUser={currentUser} />}
        {activeTab === 'ceu' && currentUser && <CEUTracker currentUser={currentUser} isAdmin={isAdmin} />}
        {activeTab === 'resources' && <TrainingResources isAdmin={isAdmin} />}
        {activeTab === 'admin' && isAdmin && <AdminCEUOverview currentUser={currentUser} isTrainingOfficer={currentUser?.role === 'training_officer'} />}
      </ContentContainer>

      {aiEnabled && <ScenarioGenerator isOpen={showScenarioGen} onClose={() => setShowScenarioGen(false)} />}

      {aiEnabled && activeTab !== 'dashboard' && (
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