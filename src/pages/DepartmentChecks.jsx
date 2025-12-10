import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, AlertTriangle, FileText, ChevronRight, Building2, Truck, Wrench, TrendingUp, Clock, CheckCircle, X, BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, startOfDay } from 'date-fns';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { useSwipeable } from 'react-swipeable';
import { createPageUrl } from '@/utils';
import { toast } from 'sonner';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import ChecklistCategory from '../components/checklist/ChecklistCategory';
import ChoreScheduler from '../components/checklist/ChoreScheduler';
import EquipmentTracker from '../components/checklist/EquipmentTracker';
import BloodProductTracker from '../components/checklist/BloodProductTracker';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const CATEGORY_CONFIG = {
  Station: { icon: Building2, color: 'from-blue-500 to-blue-700', iconColor: 'text-blue-400' },
  Apparatus: { icon: Truck, color: 'from-orange-500 to-red-600', iconColor: 'text-orange-400' },
  Equipment: { icon: Wrench, color: 'from-emerald-500 to-teal-600', iconColor: 'text-emerald-400' }
};

export default function DepartmentChecks() {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [showAlertsModal, setShowAlertsModal] = useState(false);
  const [managementView, setManagementView] = useState('chores');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => navigate(createPageUrl('Home')),
    preventScrollOnSwipe: true,
    trackMouse: false
  });

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: sections = [] } = useQuery({
    queryKey: ['checklist-sections'],
    queryFn: () => base44.entities.ChecklistSection.filter({ is_active: true }, 'order'),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1
  });

  const { data: items = [] } = useQuery({
    queryKey: ['checklist-items'],
    queryFn: () => base44.entities.ChecklistItem.filter({ is_active: true }, 'order'),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1
  });

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email,
    staleTime: 60 * 60 * 1000,
    gcTime: 120 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: recentLogs = [] } = useQuery({
    queryKey: ['recent-checklist-logs'],
    queryFn: () => base44.entities.ChecklistLog.list('-created_date', 10),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchInterval: false
  });

  const { data: todayLogs = [] } = useQuery({
    queryKey: ['today-checklist-logs'],
    queryFn: async () => {
      const logs = await base44.entities.ChecklistLog.list('-created_date', 500);
      const now = new Date();
      const today7AM = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 7, 0, 0);
      
      // If it's before 7 AM, use yesterday's 7 AM
      const cutoffTime = now.getHours() < 7 
        ? new Date(today7AM.getTime() - 24 * 60 * 60 * 1000)
        : today7AM;
      
      return logs.filter(log => new Date(log.created_date) >= cutoffTime);
    },
    refetchInterval: 5 * 60 * 1000,
    staleTime: 2 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['checklist-alerts'],
    queryFn: () => base44.entities.ChecklistAlert.filter({ resolution_status: 'pending' }),
    staleTime: 5 * 60 * 1000,
    gcTime: 20 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000
  });

  const categories = ['Station', 'Apparatus', 'Equipment'];
  
  const isAdmin = currentUser?.role === 'admin';

  const resolveAlertMutation = useMutation({
    mutationFn: async ({ alertId, resolutionNotes }) => {
      await base44.entities.ChecklistAlert.update(alertId, {
        resolution_status: 'resolved',
        resolved_by: currentUser.full_name,
        resolved_date: new Date().toISOString(),
        resolution_notes: resolutionNotes
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-alerts']);
      toast.success('Alert resolved');
    }
  });
  
  // Calculate daily completion stats
  const totalItems = items.length;
  const uniqueSubmittedItemIds = new Set(todayLogs.map(log => log.item_id));
  const submittedCount = uniqueSubmittedItemIds.size;
  const dailyCompletionRate = totalItems > 0 ? Math.round((submittedCount / totalItems) * 100) : 0;
  
  const todayStats = {
    total: todayLogs.length,
    passed: todayLogs.filter(l => l.status === 'pass').length,
    issues: todayLogs.filter(l => l.status !== 'pass').length,
    submitted: submittedCount,
    totalItems: totalItems,
    completionRate: dailyCompletionRate
  };

  // Find first incomplete section
  const findIncompleteCheck = () => {
    for (const category of categories) {
      const categorySections = sections.filter(s => s.category === category);
      for (const section of categorySections) {
        const sectionItems = items.filter(i => i.section_id === section.id);
        const hasIncomplete = sectionItems.some(item => !uniqueSubmittedItemIds.has(item.id));
        if (hasIncomplete) {
          return category;
        }
      }
    }
    return null;
  };

  if (selectedCategory) {
    return (
      <ChecklistCategory
        category={selectedCategory}
        sections={sections.filter(s => s.category === selectedCategory)}
        items={items}
        currentUser={currentUser}
        userShift={preferences?.shift}
        onBack={() => setSelectedCategory(null)}
      />
    );
  }

  return (
    <PageContainer {...swipeHandlers}>
      <PageHeader
        title="Department Checks"
        subtitle="Inspections & maintenance"
        icon={CheckSquare}
        iconColor="bg-gradient-to-br from-blue-500 to-indigo-600"
        iconGlow="bg-blue-500/40"
        rightContent={
          <div className="flex gap-1.5 sm:gap-2">
            <Link to={createPageUrl('Reports')}>
              <Button size="sm" className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-400 hover:to-pink-500 px-2 sm:px-4">
                <FileText className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Reports</span>
              </Button>
            </Link>
            <Link to={createPageUrl('Alerts')}>
              <Button size="sm" className="bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 px-2 sm:px-4">
                <BadgeCheck className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Alerts</span>
              </Button>
            </Link>
          </div>
        }
      />

      <ContentContainer maxWidth="7xl">
        <Tabs defaultValue="inspections" className="space-y-6">
          <TabsList className="bg-slate-900/40 backdrop-blur-sm border border-white/10 p-1 w-full grid grid-cols-2 gap-1">
            <TabsTrigger value="inspections" className="text-xs sm:text-sm">Inspections</TabsTrigger>
            <TabsTrigger value="other" className="text-xs sm:text-sm">Management</TabsTrigger>
          </TabsList>

          <TabsContent value="inspections" className="space-y-6">
            {/* Stats Dashboard */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <GlassCard className="p-4 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-400 text-xs sm:text-sm font-medium">Today's Inspections</p>
                  <p className="text-2xl sm:text-3xl font-bold text-white mt-1 sm:mt-2">{todayStats.total}</p>
                  <p className="text-slate-500 text-xs mt-1">{todayStats.passed} passed • {todayStats.issues} flagged</p>
                </div>
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
              </div>
            </GlassCard>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className={isAdmin && alerts.length > 0 ? 'cursor-pointer' : ''}
            onClick={() => isAdmin && alerts.length > 0 && setShowAlertsModal(true)}
          >
            <GlassCard className={`p-4 sm:p-6 ${isAdmin && alerts.length > 0 ? 'hover:border-amber-500/30 transition-all' : ''}`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-400 text-xs sm:text-sm font-medium">Active Alerts</p>
                  <p className="text-2xl sm:text-3xl font-bold text-white mt-1 sm:mt-2">{alerts.length}</p>
                  <p className="text-slate-500 text-xs mt-1">{isAdmin && alerts.length > 0 ? 'Click to view' : 'Requiring attention'}</p>
                </div>
                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center ${alerts.length > 0 ? 'bg-gradient-to-br from-amber-500 to-red-600 animate-pulse' : 'bg-slate-700'}`}>
                  <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
              </div>
            </GlassCard>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="cursor-pointer"
            onClick={() => {
              const incomplete = findIncompleteCheck();
              if (incomplete) {
                setSelectedCategory(incomplete);
              }
            }}
          >
            <GlassCard className="p-4 sm:p-6 hover:border-emerald-500/30 transition-all group sm:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-slate-400 text-xs sm:text-sm font-medium group-hover:text-emerald-400 transition-colors">Daily Completion</p>
                  <p className="text-2xl sm:text-3xl font-bold text-white mt-1 sm:mt-2">
                    {todayStats.completionRate}%
                  </p>
                  <p className="text-slate-500 text-xs mt-1">
                    {todayStats.submitted} of {todayStats.totalItems} items • Resets 07:00
                  </p>
                </div>
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </div>

        <div className="grid lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Main Category Cards */}
          <div className="lg:col-span-2 space-y-3 sm:space-y-4">
            <h3 className="text-lg sm:text-xl font-bold text-white mb-3 sm:mb-4 flex items-center gap-2">
              <div className="w-1 h-5 sm:h-6 bg-gradient-to-b from-blue-500 to-indigo-600 rounded-full" />
              Inspection Categories
            </h3>
            {categories.map((category, idx) => {
              const config = CATEGORY_CONFIG[category];
              const Icon = config.icon;
              const categorySections = sections.filter(s => s.category === category);
              const categoryItemCount = categorySections.reduce((acc, section) => 
                acc + items.filter(i => i.section_id === section.id).length, 0
              );
              
              // Get latest submission timestamp for this category
              const categoryItemIds = categorySections.flatMap(section => 
                items.filter(i => i.section_id === section.id).map(i => i.id)
              );
              const categoryLogs = todayLogs.filter(log => categoryItemIds.includes(log.item_id));
              const latestLog = categoryLogs.length > 0 
                ? categoryLogs.reduce((latest, log) => 
                    new Date(log.created_date) > new Date(latest.created_date) ? log : latest
                  )
                : null;
              
              return (
                <motion.div
                  key={category}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 * idx }}
                  className="cursor-pointer relative z-0"
                  onClick={() => setSelectedCategory(category)}
                >
                  <GlassCard className="hover:border-white/30 transition-all pointer-events-auto group hover:scale-[1.01] sm:hover:scale-[1.02]">
                    <div className="flex items-center justify-between p-4 sm:p-6">
                      <div className="flex items-center gap-3 sm:gap-5 flex-1">
                        <div className="relative flex-shrink-0">
                          <div className={`absolute inset-0 bg-gradient-to-br ${config.color} opacity-20 rounded-xl sm:rounded-2xl blur-lg sm:blur-xl group-hover:opacity-40 transition-opacity`} />
                          <div className={`relative w-14 h-14 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl bg-gradient-to-br ${config.color} flex items-center justify-center border border-white/20 shadow-xl`}>
                            <Icon className="w-7 h-7 sm:w-10 sm:h-10 text-white" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 sm:gap-3 mb-1 flex-wrap">
                            <h3 className="text-lg sm:text-2xl font-bold text-white group-hover:text-blue-300 transition-colors">{category}</h3>
                            {latestLog && (
                              <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 sm:py-1 rounded border border-emerald-500/20 whitespace-nowrap">
                                Last: {format(new Date(latestLog.created_date), 'h:mm a')}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 sm:gap-4 text-xs sm:text-sm flex-wrap">
                            <span className="text-slate-400">
                              <span className="font-semibold text-slate-300">{categorySections.length}</span> sections
                            </span>
                            <span className="text-slate-600">•</span>
                            <span className="text-slate-400">
                              <span className="font-semibold text-slate-300">{categoryItemCount}</span> items
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-2 hidden sm:flex">
                            <div className="flex -space-x-1">
                              {categorySections.slice(0, 3).map((section, i) => (
                                <div key={i} className="w-6 h-6 rounded-full bg-slate-700 border-2 border-slate-800 flex items-center justify-center text-xs text-slate-400">
                                  {section.name.charAt(0)}
                                </div>
                              ))}
                            </div>
                            {categorySections.length > 3 && (
                              <span className="text-xs text-slate-500">+{categorySections.length - 3} more</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 sm:gap-3 flex-shrink-0">
                        <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400 group-hover:text-white group-hover:translate-x-1 transition-all" />
                        <div className="px-2 sm:px-3 py-1 rounded-full bg-slate-700/50 text-slate-300 text-xs font-medium hidden sm:block">
                          Start Inspection
                        </div>
                      </div>
                    </div>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>

          {/* Recent Activity Sidebar */}
          <div className="lg:col-span-1">
            <GlassCard className="p-4 sm:p-6 lg:sticky lg:top-6">
              <div className="flex items-center gap-2 mb-3 sm:mb-4">
                <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400" />
                <h3 className="text-base sm:text-lg font-bold text-white">Recent Activity</h3>
              </div>
              <div className="space-y-2 sm:space-y-3 max-h-[400px] sm:max-h-[600px] overflow-y-auto">
                {recentLogs.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-8">No recent activity</p>
                ) : (
                  recentLogs.map((log, idx) => {
                    const section = sections.find(s => s.id === log.section_id);
                    const item = items.find(i => i.id === log.item_id);
                    return (
                      <motion.div
                        key={log.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 * idx }}
                        className={`p-2.5 sm:p-3 rounded-lg border ${
                          log.status === 'pass' 
                            ? 'bg-green-500/5 border-green-500/20' 
                            : log.status === 'fail'
                            ? 'bg-red-500/5 border-red-500/20'
                            : 'bg-amber-500/5 border-amber-500/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <span className={`px-1.5 sm:px-2 py-0.5 rounded text-xs font-medium ${
                            log.status === 'pass' 
                              ? 'bg-green-500/20 text-green-400' 
                              : log.status === 'fail'
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {log.status.replace('_', ' ').toUpperCase()}
                          </span>
                          <span className="text-xs text-slate-500 whitespace-nowrap">
                            {log.created_date ? format(new Date(log.created_date), 'h:mm a') : 'N/A'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-white font-medium truncate">{item?.name || 'Unknown Item'}</p>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">{section?.name}</p>
                        <p className="text-xs text-slate-500 mt-1">by {log.checked_by_name?.split(' ')[0] || 'Unknown'}</p>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </GlassCard>
          </div>
        </div>
          </TabsContent>

          <TabsContent value="other" className="space-y-4">
            <div className="mb-4">
              <Select value={managementView} onValueChange={setManagementView}>
                <SelectTrigger className="w-52 bg-slate-900/40 border-white/10 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  <SelectItem value="chores">Chore Scheduler</SelectItem>
                  <SelectItem value="equipment">Equipment Tracker</SelectItem>
                  <SelectItem value="blood">Blood Products</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {managementView === 'chores' && <ChoreScheduler stations={stations} currentUser={currentUser} />}
            {managementView === 'equipment' && <EquipmentTracker stations={stations} />}
            {managementView === 'blood' && <BloodProductTracker stations={stations} currentUser={currentUser} />}
          </TabsContent>
        </Tabs>
      </ContentContainer>

      {/* Alerts Management Modal */}
      <Dialog open={showAlertsModal} onOpenChange={setShowAlertsModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              Active Alerts ({alerts.length})
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {alerts.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No active alerts</p>
            ) : (
              alerts.map(alert => {
                const section = sections.find(s => s.id === alert.section_id);
                const item = items.find(i => i.id === alert.item_id);
                return (
                  <div key={alert.id} className={`p-4 rounded-lg border ${
                    alert.status === 'fail' 
                      ? 'bg-red-500/10 border-red-500/30' 
                      : 'bg-amber-500/10 border-amber-500/30'
                  }`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            alert.status === 'fail' 
                              ? 'bg-red-500/20 text-red-400' 
                              : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {alert.status.replace('_', ' ').toUpperCase()}
                          </span>
                          <span className="text-slate-500 text-xs">
                            {alert.created_date ? format(new Date(alert.created_date), 'MMM d, h:mm a') : 'N/A'}
                          </span>
                        </div>
                        <h4 className="text-white font-semibold mb-1">{item?.name || alert.item_name}</h4>
                        <p className="text-slate-400 text-sm">{section?.name || alert.section_name}</p>
                        {alert.notes && (
                          <p className="text-slate-300 text-sm mt-2 bg-slate-800/50 p-2 rounded">{alert.notes}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                          <span>Reported by: {alert.checked_by_name}</span>
                          <span>Shift: {alert.shift}</span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-green-500/50 text-green-400 hover:bg-green-500/10"
                        onClick={() => {
                          const notes = prompt('Resolution notes (optional):');
                          resolveAlertMutation.mutate({ 
                            alertId: alert.id, 
                            resolutionNotes: notes || '' 
                          });
                        }}
                      >
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Resolve
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}