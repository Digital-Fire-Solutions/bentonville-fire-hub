import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Filter, User, Clock, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { toast } from 'sonner';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import AlertDetailModal from '../components/alerts/AlertDetailModal';
import { fetchAll } from '@/utils/fetchAll';

export default function Alerts() {
  const [currentUser, setCurrentUser] = useState(null);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: alerts = [] } = useQuery({
    queryKey: ['checklist-alerts'],
    queryFn: () => fetchAll(base44.entities.ChecklistAlert, {}, { sort: '-created_date', maxRows: 3000 })
  });

  const { data: sections = [] } = useQuery({
    queryKey: ['checklist-sections'],
    queryFn: () => base44.entities.ChecklistSection.filter({ is_active: true })
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list()
  });

  const updateAlertMutation = useMutation({
    mutationFn: ({ alertId, data }) => base44.entities.ChecklistAlert.update(alertId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-alerts']);
      toast.success('Alert updated successfully');
    }
  });

  // Filter alerts
  const filteredAlerts = alerts.filter(alert => {
    const statusMatch = statusFilter === 'all' || alert.resolution_status === statusFilter;
    const section = sections.find(s => s.id === alert.section_id);
    const categoryMatch = categoryFilter === 'all' || section?.category === categoryFilter;
    return statusMatch && categoryMatch;
  });

  const pendingCount = alerts.filter(a => a.resolution_status === 'pending').length;
  const inProgressCount = alerts.filter(a => a.resolution_status === 'in_progress').length;
  const resolvedCount = alerts.filter(a => a.resolution_status === 'resolved').length;

  const handleQuickAssign = async (alertId) => {
    if (!currentUser) return;
    await updateAlertMutation.mutateAsync({
      alertId,
      data: { 
        assigned_to: currentUser.email,
        resolution_status: 'in_progress'
      }
    });
  };

  const handleQuickResolve = async (alertId) => {
    if (!currentUser) return;
    await updateAlertMutation.mutateAsync({
      alertId,
      data: {
        resolution_status: 'resolved',
        resolved_by: currentUser.email,
        resolved_date: new Date().toISOString()
      }
    });
  };

  return (
    <PageContainer>
      <PageHeader
        title="Checklist Alerts"
        subtitle="Manage and track equipment inspection alerts"
        icon={AlertTriangle}
        iconColor="bg-gradient-to-br from-amber-500 to-red-600"
        iconGlow="bg-amber-500/40"
      />

      <ContentContainer maxWidth="7xl">
        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">Pending</p>
                <p className="text-3xl font-bold text-white mt-1">{pendingCount}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-white" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">In Progress</p>
                <p className="text-3xl font-bold text-white mt-1">{inProgressCount}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center">
                <Clock className="w-6 h-6 text-white" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">Resolved</p>
                <p className="text-3xl font-bold text-white mt-1">{resolvedCount}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-white" />
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Filters */}
        <GlassCard className="p-6 mb-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-slate-400" />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40 bg-slate-700 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-slate-400" />
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-40 bg-slate-700 border-slate-600">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="Station">Station</SelectItem>
                  <SelectItem value="Apparatus">Apparatus</SelectItem>
                  <SelectItem value="Equipment">Equipment</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="text-sm text-slate-400 ml-auto">
              {filteredAlerts.length} alert(s)
            </div>
          </div>
        </GlassCard>

        {/* Alerts List */}
        <div className="space-y-4">
          {filteredAlerts.length === 0 ? (
            <GlassCard className="p-8 text-center">
              <AlertTriangle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400">No alerts found</p>
            </GlassCard>
          ) : (
            filteredAlerts.map(alert => {
              const section = sections.find(s => s.id === alert.section_id);
              return (
                <GlassCard key={alert.id} className="p-6 hover:border-white/30 transition-all">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          alert.resolution_status === 'pending' 
                            ? 'bg-red-500/20 text-red-400'
                            : alert.resolution_status === 'in_progress'
                            ? 'bg-blue-500/20 text-blue-400'
                            : 'bg-green-500/20 text-green-400'
                        }`}>
                          {alert.resolution_status.replace('_', ' ').toUpperCase()}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          alert.status === 'fail'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {alert.status.toUpperCase()}
                        </span>
                        <span className="text-xs text-slate-500">
                          {section?.category}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-white mb-1">{alert.item_name}</h3>
                      <p className="text-slate-400 text-sm mb-2">{alert.section_name}</p>
                      
                      {alert.notes && (
                        <p className="text-slate-300 text-sm bg-slate-800/50 rounded p-2 mb-2">
                          {alert.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span>Reported by {alert.checked_by_name}</span>
                        <span>•</span>
                        <span>{format(new Date(alert.created_date), 'MMM d, h:mm a')}</span>
                        {alert.shift && (
                          <>
                            <span>•</span>
                            <span>Shift {alert.shift}</span>
                          </>
                        )}
                        {alert.assigned_to && (
                          <>
                            <span>•</span>
                            <span>Assigned to {users.find(u => u.email === alert.assigned_to)?.full_name || alert.assigned_to}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Button
                        size="sm"
                        onClick={() => setSelectedAlert(alert)}
                        className="bg-slate-700 hover:bg-slate-600"
                      >
                        View Details
                      </Button>
                      {alert.resolution_status === 'pending' && currentUser?.role === 'admin' && (
                        <Button
                          size="sm"
                          onClick={() => handleQuickAssign(alert.id)}
                          variant="outline"
                          className="border-blue-500/30 hover:bg-blue-500/10"
                        >
                          <User className="w-4 h-4 mr-1" />
                          Assign to Me
                        </Button>
                      )}
                      {alert.resolution_status === 'in_progress' && currentUser?.role === 'admin' && (
                        <Button
                          size="sm"
                          onClick={() => handleQuickResolve(alert.id)}
                          variant="outline"
                          className="border-green-500/30 hover:bg-green-500/10"
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Mark Resolved
                        </Button>
                      )}
                    </div>
                  </div>
                </GlassCard>
              );
            })
          )}
        </div>
      </ContentContainer>

      {selectedAlert && (
        <AlertDetailModal
          alert={selectedAlert}
          users={users}
          onClose={() => setSelectedAlert(null)}
          onUpdate={(data) => updateAlertMutation.mutate({ alertId: selectedAlert.id, data })}
        />
      )}
    </PageContainer>
  );
}