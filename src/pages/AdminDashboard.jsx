import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { 
  Shield, FileText, Users, Lightbulb, MessageCircle, 
  Bell, Calendar, TrendingUp, Activity, AlertTriangle,
  CheckCircle, Eye, Database, RefreshCw, Loader2, Flag, Layers, ArrowRight, Minimize2, ChevronDown, ChevronRight
} from 'lucide-react';
import SectionManager from '../components/admin/SectionManager';
import UserManagement from '../components/admin/UserManagement';
import ITGuyAssistant from '../components/admin/ITGuyAssistant';
import HomeLayoutEditor from '../components/admin/HomeLayoutEditor';
import ThemeManager from '../components/admin/ThemeManager';
import ChecklistManager from '../components/admin/ChecklistManager';
import ChecklistAlertManager from '../components/admin/ChecklistAlertManager';
import FeatureToggleManager from '../components/admin/FeatureToggleManager';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { format, subDays, isAfter } from 'date-fns';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

function StatCard({ icon: Icon, label, value, subValue, color, link }) {
  const content = (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02, y: -2 }}
      className={`relative overflow-hidden bg-slate-900/40 backdrop-blur-xl border border-white/10 rounded-2xl p-5 hover:border-white/20 transition-all shadow-xl ${link ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-400 text-sm mb-1">{label}</p>
          <p className="text-3xl font-bold text-white">{value}</p>
          {subValue && <p className="text-slate-500 text-xs mt-1">{subValue}</p>}
        </div>
        <div className="relative">
          <div className={`absolute inset-0 ${color} rounded-xl blur-lg opacity-40`} />
          <div className={`relative w-12 h-12 rounded-xl ${color} flex items-center justify-center shadow-lg border border-white/10`}>
            <Icon className="w-6 h-6 text-white" />
          </div>
        </div>
      </div>
    </motion.div>
  );

  return link ? <Link to={link}>{content}</Link> : content;
}

function RecentActivityItem({ icon: Icon, iconColor, title, subtitle, time }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-slate-700/50 last:border-0">
      <div className={`w-8 h-8 rounded-lg ${iconColor} flex items-center justify-center flex-shrink-0`}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm truncate">{title}</p>
        <p className="text-slate-500 text-xs">{subtitle}</p>
      </div>
      <span className="text-slate-500 text-xs whitespace-nowrap">{time}</span>
    </div>
  );
}

function PendingSuggestionItem({ suggestion, onView }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-slate-700/50 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm truncate">{suggestion.title}</p>
        <p className="text-slate-500 text-xs">by {suggestion.author_name} • {format(new Date(suggestion.created_date), 'MMM d')}</p>
      </div>
      <button
        onClick={onView}
        className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
      >
        <Eye className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function AdminDashboard() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [indexingStatus, setIndexingStatus] = useState({ isIndexing: false, progress: 0, total: 0, current: '' });
  const [compressStatus, setCompressStatus] = useState({ isCompressing: false, type: '', results: null });
  const [sectionMgmtCollapsed, setSectionMgmtCollapsed] = useState(true);
  const [cleaningCache, setCleaningCache] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState({
    checklist: true,
    alerts: true
  });
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
      setIsAdmin(user?.role === 'admin');
    };
    fetchUser();
  }, []);

  const { data: searchIndex = [] } = useQuery({
    queryKey: ['search-index'],
    queryFn: () => base44.entities.ProtocolSearchIndex.list()
  });

  const indexAllProtocols = async () => {
    const allProtocols = [...emsProtocols, ...fireProtocols];
    setIndexingStatus({ isIndexing: true, progress: 0, total: allProtocols.length, current: '' });
    
    for (let i = 0; i < allProtocols.length; i++) {
      const protocol = allProtocols[i];
      setIndexingStatus(prev => ({ ...prev, progress: i + 1, current: protocol.title }));
      
      try {
        await base44.functions.invoke('indexProtocol', { protocol_id: protocol.id });
      } catch (error) {
        console.error(`Failed to index ${protocol.title}:`, error);
      }
    }
    
    setIndexingStatus({ isIndexing: false, progress: 0, total: 0, current: '' });
    queryClient.invalidateQueries(['search-index']);
  };

  const compressPdfs = async (type) => {
    setCompressStatus({ isCompressing: true, type, results: null });
    try {
      const response = await base44.functions.invoke('compressPdfs', { type });
      setCompressStatus({ isCompressing: false, type: '', results: response.data });
      queryClient.invalidateQueries(['ems-protocols']);
      queryClient.invalidateQueries(['fire-protocols']);
    } catch (error) {
      console.error('Compression failed:', error);
      setCompressStatus({ isCompressing: false, type: '', results: { error: error.message } });
    }
  };

  // Fetch all data
  const { data: emsProtocols = [] } = useQuery({
    queryKey: ['ems-protocols'],
    queryFn: () => base44.entities.Protocol.filter({ type: 'EMS' })
  });

  const { data: fireProtocols = [] } = useQuery({
    queryKey: ['fire-protocols'],
    queryFn: () => base44.entities.Protocol.filter({ type: 'Fire' })
  });

  const { data: suggestions = [] } = useQuery({
    queryKey: ['all-suggestions'],
    queryFn: () => base44.entities.ProtocolSuggestion.list('-created_date')
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['all-comments'],
    queryFn: () => base44.entities.ProtocolComment.list('-created_date', 50)
  });

  const { data: users = [] } = useQuery({
    queryKey: ['all-users'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['weather-alerts'],
    queryFn: () => base44.entities.WeatherAlert.filter({ is_active: true })
  });

  const { data: bulletins = [] } = useQuery({
    queryKey: ['bulletins'],
    queryFn: () => base44.entities.Bulletin.filter({ is_active: true })
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => base44.entities.Event.list('-date', 10)
  });

  const { data: feedback = [] } = useQuery({
    queryKey: ['all-feedback'],
    queryFn: () => base44.entities.ProtocolFeedback.list('-created_date')
  });

  const { data: sections = [] } = useQuery({
    queryKey: ['all-sections'],
    queryFn: () => base44.entities.Section.list()
  });

  const cleanOldSections = async () => {
    console.log('Clean Sections button clicked!');
    setCleaningCache(true);
    try {
      console.log('Attempting to clean old sections...');
      console.log('Fetched EMS Protocols:', emsProtocols);
      console.log('Fetched Fire Protocols:', fireProtocols);
      console.log('Fetched all Sections:', sections);

      // Get all protocols to find which sections are actually in use
      const allProtocols = [...emsProtocols, ...fireProtocols];
      const usedSections = new Set(allProtocols.map(p => p.section).filter(Boolean));
      console.log('Used Sections (names from protocols):', Array.from(usedSections));
      
      // Find sections that are not in use
      const unusedSections = sections.filter(s => !usedSections.has(s.name));
      console.log('Unused Sections to delete:', unusedSections);
      
      if (unusedSections.length === 0) {
        console.log('✅ No unused sections found - all sections are in use!');
        toast.success('All sections are in use - nothing to clean!', {
          description: `${sections.length} sections checked, all are being used by protocols.`
        });
        setCleaningCache(false);
        return;
      }
      
      // Delete unused sections with delay to avoid rate limiting
      for (let i = 0; i < unusedSections.length; i++) {
        const section = unusedSections[i];
        await base44.entities.Section.delete(section.id);
        
        // Add delay between deletes to avoid rate limiting
        if (i < unusedSections.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }
      
      queryClient.invalidateQueries(['all-sections']);
      toast.success(`Cleaned up ${unusedSections.length} unused sections`);
    } catch (error) {
      console.error('Failed to clean sections:', error);
      toast.error(`Failed to clean old sections: ${error.message}`);
    }
    setCleaningCache(false);
  };

  // Calculate metrics
  const totalProtocols = emsProtocols.length + fireProtocols.length;
  const pendingSuggestions = suggestions.filter(s => s.status === 'pending');
  const approvedSuggestions = suggestions.filter(s => s.status === 'approved');
  const rejectedSuggestions = suggestions.filter(s => s.status === 'rejected');
  
  const sevenDaysAgo = subDays(new Date(), 7);
  const recentComments = comments.filter(c => isAfter(new Date(c.created_date), sevenDaysAgo));
  const recentSuggestions = suggestions.filter(s => isAfter(new Date(s.created_date), sevenDaysAgo));
  const pendingFeedback = feedback.filter(f => f.status === 'pending');
  const criticalFeedback = feedback.filter(f => f.severity === 'critical' && f.status === 'pending');

  // Build activity feed
  const activityFeed = [
    ...comments.slice(0, 10).map(c => ({
      type: 'comment',
      icon: MessageCircle,
      iconColor: 'bg-green-600',
      title: `New comment on protocol`,
      subtitle: `by ${c.author_name}`,
      time: format(new Date(c.created_date), 'MMM d, h:mm a'),
      date: new Date(c.created_date)
    })),
    ...suggestions.slice(0, 10).map(s => ({
      type: 'suggestion',
      icon: Lightbulb,
      iconColor: s.status === 'pending' ? 'bg-amber-600' : s.status === 'approved' ? 'bg-green-600' : 'bg-red-600',
      title: s.title,
      subtitle: `${s.status} • by ${s.author_name}`,
      time: format(new Date(s.created_date), 'MMM d, h:mm a'),
      date: new Date(s.created_date)
    }))
  ].sort((a, b) => b.date - a.date).slice(0, 8);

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
        subtitle="System overview and management"
        icon={Shield}
        iconColor="bg-gradient-to-br from-purple-500 to-indigo-600"
        iconGlow="bg-purple-500/40"
      />

      <ContentContainer>
        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard
            icon={FileText}
            label="Total Protocols"
            value={totalProtocols}
            subValue={`${emsProtocols.length} EMS • ${fireProtocols.length} Fire`}
            color="bg-blue-600"
          />
          <StatCard
            icon={Lightbulb}
            label="Pending Suggestions"
            value={pendingSuggestions.length}
            subValue={`${approvedSuggestions.length} approved • ${rejectedSuggestions.length} rejected`}
            color="bg-amber-600"
          />
          <StatCard
            icon={MessageCircle}
            label="Comments (7 days)"
            value={recentComments.length}
            subValue={`${comments.length} total comments`}
            color="bg-green-600"
          />
          <StatCard
            icon={Users}
            label="Total Users"
            value={users.length}
            subValue={`${users.filter(u => u.role === 'admin').length} admins`}
            color="bg-purple-600"
          />
        </div>

        {/* Secondary Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard
            icon={AlertTriangle}
            label="Active Alerts"
            value={alerts.length}
            color="bg-red-600"
            link={createPageUrl('Weather')}
          />
          <StatCard
            icon={Bell}
            label="Active Bulletins"
            value={bulletins.length}
            color="bg-indigo-600"
            link={createPageUrl('Home')}
          />
          <StatCard
            icon={Calendar}
            label="Upcoming Events"
            value={events.filter(e => isAfter(new Date(e.date), new Date())).length}
            color="bg-cyan-600"
            link={createPageUrl('Events')}
          />
          <StatCard
            icon={TrendingUp}
            label="New Suggestions (7d)"
            value={recentSuggestions.length}
            color="bg-pink-600"
          />
        </div>

        {/* Feedback Alert */}
        {pendingFeedback.length > 0 && (
          <Link to={createPageUrl('FeedbackDashboard')}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ scale: 1.01 }}
              className={`rounded-2xl p-5 mb-8 border backdrop-blur-xl cursor-pointer transition-all shadow-xl ${
                criticalFeedback.length > 0 
                  ? 'bg-red-500/10 border-red-500/30 hover:border-red-500/50 shadow-red-500/10' 
                  : 'bg-indigo-500/10 border-indigo-500/30 hover:border-indigo-500/50 shadow-indigo-500/10'
              }`}
            >
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className={`absolute inset-0 ${criticalFeedback.length > 0 ? 'bg-red-500' : 'bg-indigo-500'} rounded-xl blur-lg opacity-40`} />
                  <div className={`relative w-12 h-12 rounded-xl ${criticalFeedback.length > 0 ? 'bg-gradient-to-br from-red-500 to-red-600' : 'bg-gradient-to-br from-indigo-500 to-indigo-600'} flex items-center justify-center shadow-lg border border-white/10`}>
                    <Flag className="w-6 h-6 text-white" />
                  </div>
                </div>
                <div className="flex-1">
                  <h3 className="text-white font-semibold">
                    {pendingFeedback.length} Pending Feedback
                    {criticalFeedback.length > 0 && ` (${criticalFeedback.length} Critical)`}
                  </h3>
                  <p className="text-slate-400 text-sm">Click to review and respond to user feedback</p>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-400" />
              </div>
            </motion.div>
          </Link>
        )}

        {/* Clean Old Sections */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 mb-8"
        >
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center">
                <Database className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-white font-medium">Clean Old Section Data</h3>
                <p className="text-slate-400 text-sm">
                  Remove unused section entries while keeping all protocol PDFs
                </p>
              </div>
            </div>
            <button
              onClick={cleanOldSections}
              disabled={cleaningCache}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
            >
              {cleaningCache ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Cleaning...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  Clean Sections
                </>
              )}
            </button>
          </div>
        </motion.div>

        {/* PDF Compression */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 mb-8"
        >
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center">
                <Minimize2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-white font-medium">PDF Compression</h3>
                <p className="text-slate-400 text-sm">
                  Compress protocol PDFs to reduce storage and improve load times
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => compressPdfs('EMS')}
                disabled={compressStatus.isCompressing}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
              >
                {compressStatus.isCompressing && compressStatus.type === 'EMS' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Compressing...
                  </>
                ) : (
                  <>
                    <Minimize2 className="w-4 h-4" />
                    Compress EMS
                  </>
                )}
              </button>
              <button
                onClick={() => compressPdfs('Fire')}
                disabled={compressStatus.isCompressing}
                className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
              >
                {compressStatus.isCompressing && compressStatus.type === 'Fire' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Compressing...
                  </>
                ) : (
                  <>
                    <Minimize2 className="w-4 h-4" />
                    Compress Fire
                  </>
                )}
              </button>
            </div>
          </div>
          {compressStatus.results && !compressStatus.results.error && (
            <div className="mt-4 p-4 bg-green-600/20 border border-green-500/30 rounded-lg">
              <p className="text-green-300 font-medium">
                Compressed {compressStatus.results.compressed} of {compressStatus.results.results?.length || 0} protocols
                {compressStatus.results.totalSavings && ` • Total savings: ${compressStatus.results.totalSavings}`}
              </p>
              {compressStatus.results.results && compressStatus.results.results.filter(r => r.status === 'compressed').length > 0 && (
                <div className="mt-2 max-h-32 overflow-y-auto text-sm text-green-200/70">
                  {compressStatus.results.results.filter(r => r.status === 'compressed').map((r, i) => (
                    <div key={i}>{r.title}: {r.originalSize} → {r.newSize} ({r.savings} saved)</div>
                  ))}
                </div>
              )}
            </div>
          )}
          {compressStatus.results?.error && (
            <div className="mt-4 p-4 bg-red-600/20 border border-red-500/30 rounded-lg">
              <p className="text-red-300">Error: {compressStatus.results.error}</p>
            </div>
          )}
        </motion.div>

        {/* Search Index Status */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 mb-8"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-cyan-600 rounded-lg flex items-center justify-center">
                <Database className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-white font-medium">Protocol Search Index</h3>
                <p className="text-slate-400 text-sm">
                  {searchIndex.length} of {totalProtocols} protocols indexed for full-text search
                </p>
              </div>
            </div>
            <button
              onClick={indexAllProtocols}
              disabled={indexingStatus.isIndexing}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-600 text-white rounded-lg transition-colors"
            >
              {indexingStatus.isIndexing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Indexing {indexingStatus.progress}/{indexingStatus.total}
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Index All Protocols
                </>
              )}
            </button>
          </div>
          {indexingStatus.isIndexing && (
            <div className="mt-4">
              <div className="flex justify-between text-sm text-slate-400 mb-1">
                <span>Indexing: {indexingStatus.current}</span>
                <span>{Math.round((indexingStatus.progress / indexingStatus.total) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-2">
                <div 
                  className="bg-cyan-500 h-2 rounded-full transition-all"
                  style={{ width: `${(indexingStatus.progress / indexingStatus.total) * 100}%` }}
                />
              </div>
            </div>
          )}
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Recent Activity */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5"
          >
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-semibold text-white">Recent Activity</h2>
            </div>
            <div className="space-y-1">
              {activityFeed.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-4">No recent activity</p>
              ) : (
                activityFeed.map((item, index) => (
                  <RecentActivityItem
                    key={index}
                    icon={item.icon}
                    iconColor={item.iconColor}
                    title={item.title}
                    subtitle={item.subtitle}
                    time={item.time}
                  />
                ))
              )}
            </div>
          </motion.div>

          {/* Pending Suggestions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-white">Pending Suggestions</h2>
                {pendingSuggestions.length > 0 && (
                  <span className="bg-amber-600/20 text-amber-400 text-xs px-2 py-0.5 rounded-full">
                    {pendingSuggestions.length}
                  </span>
                )}
              </div>
            </div>
            <div className="space-y-1">
              {pendingSuggestions.length === 0 ? (
                <div className="text-center py-6">
                  <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-2" />
                  <p className="text-slate-400 text-sm">All suggestions reviewed!</p>
                </div>
              ) : (
                pendingSuggestions.slice(0, 5).map(suggestion => (
                  <PendingSuggestionItem
                    key={suggestion.id}
                    suggestion={suggestion}
                    onView={() => {/* Navigate to protocol */}}
                  />
                ))
              )}
            </div>
          </motion.div>
        </div>

        {/* Home Layout Editor */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mt-6"
        >
          <HomeLayoutEditor defaultCollapsed={true} />
        </motion.div>

        {/* Theme Manager */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="mt-6"
        >
          <ThemeManager defaultCollapsed={true} />
        </motion.div>

        {/* Checklist Alerts */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="mt-6"
        >
          <ChecklistAlertManager 
            collapsed={collapsedSections.alerts} 
            onToggle={() => setCollapsedSections(prev => ({ ...prev, alerts: !prev.alerts }))} 
          />
        </motion.div>

        {/* Checklist Manager */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.19 }}
          className="mt-6"
        >
          <ChecklistManager 
            collapsed={collapsedSections.checklist} 
            onToggle={() => setCollapsedSections(prev => ({ ...prev, checklist: !prev.checklist }))} 
          />
        </motion.div>

        {/* User Management */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-6"
        >
          <UserManagement currentUserEmail={currentUser?.email} defaultCollapsed={true} />
        </motion.div>

        {/* Section Management */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-6 bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden"
        >
          <button
            onClick={() => setSectionMgmtCollapsed(!sectionMgmtCollapsed)}
            className="w-full p-5 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center">
                <Layers className="w-5 h-5 text-white" />
              </div>
              <div className="text-left">
                <h3 className="text-white font-semibold">Section Management</h3>
                <p className="text-slate-400 text-sm">Manage EMS and Fire sections</p>
              </div>
            </div>
            {sectionMgmtCollapsed ? <ChevronRight className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </button>
          {!sectionMgmtCollapsed && (
            <div className="p-5 pt-0 space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <SectionManager type="EMS" />
                <SectionManager type="Fire" />
              </div>
              <div className="border-t border-slate-700 pt-6">
                <h4 className="text-white font-medium mb-4">Inspection Checklist Sections</h4>
                <div className="grid md:grid-cols-3 gap-6">
                  <SectionManager type="Station" entityType="ChecklistSection" />
                  <SectionManager type="Apparatus" entityType="ChecklistSection" />
                  <SectionManager type="Equipment" entityType="ChecklistSection" />
                </div>
              </div>
            </div>
          )}
        </motion.div>

        {/* Feature Toggles */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.21 }}
          className="mt-6"
        >
          <FeatureToggleManager defaultCollapsed={true} />
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-6 bg-slate-800/50 border border-slate-700/50 rounded-xl p-5"
        >
          <h2 className="text-lg font-semibold text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Link to={createPageUrl('EMSProtocols')}>
              <button className="w-full p-4 bg-slate-700/50 hover:bg-slate-700 rounded-xl transition-colors text-left">
                <Activity className="w-6 h-6 text-red-400 mb-2" />
                <p className="text-white font-medium">EMS Protocols</p>
                <p className="text-slate-500 text-xs">Manage EMS content</p>
              </button>
            </Link>
            <Link to={createPageUrl('FireSOGs')}>
              <button className="w-full p-4 bg-slate-700/50 hover:bg-slate-700 rounded-xl transition-colors text-left">
                <FileText className="w-6 h-6 text-orange-400 mb-2" />
                <p className="text-white font-medium">Fire SOGs</p>
                <p className="text-slate-500 text-xs">Manage Fire content</p>
              </button>
            </Link>
            <Link to={createPageUrl('Analytics')}>
              <button className="w-full p-4 bg-slate-700/50 hover:bg-slate-700 rounded-xl transition-colors text-left">
                <TrendingUp className="w-6 h-6 text-purple-400 mb-2" />
                <p className="text-white font-medium">Analytics</p>
                <p className="text-slate-500 text-xs">Reports & insights</p>
              </button>
            </Link>
            <Link to={createPageUrl('Training')}>
              <button className="w-full p-4 bg-slate-700/50 hover:bg-slate-700 rounded-xl transition-colors text-left">
                <Calendar className="w-6 h-6 text-blue-400 mb-2" />
                <p className="text-white font-medium">Training</p>
                <p className="text-slate-500 text-xs">Manage resources</p>
              </button>
            </Link>
          </div>
        </motion.div>
      </ContentContainer>

      {/* The IT Guy Assistant */}
      <ITGuyAssistant />
    </PageContainer>
  );
}