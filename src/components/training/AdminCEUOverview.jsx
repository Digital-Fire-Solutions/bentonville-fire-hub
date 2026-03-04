import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Award, AlertTriangle, Clock, TrendingUp, Search, ChevronDown, ChevronRight, CheckCircle, Plus, Settings, ClipboardList, Trash2, X, FileText, Upload } from 'lucide-react';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import GlassCard from '../ui/GlassCard';
import { differenceInDays, format, isBefore } from 'date-fns';
import CEUAdminSettings from './CEUAdminSettings';
import AssignCEUModal from './AssignCEUModal';
import BulkCertUpload from './BulkCertUpload';
import CertExpirationReport from './CertExpirationReport';
import CEUAssignmentBubbles from './CEUAssignmentBubbles';
import { Button } from '../ui/button';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';

const TRAINING_TYPES = ['EMS', 'Fire', 'HazMat', 'TRT', 'General', 'Leadership'];
const TYPE_COLORS = {
  EMS: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Fire: 'bg-red-500/20 text-red-300 border-red-500/30',
  HazMat: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  TRT: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  General: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  Leadership: 'bg-green-500/20 text-green-300 border-green-500/30',
};
const STATUS_COLORS = {
  pending: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  completed: 'bg-green-500/20 text-green-300 border-green-500/30',
  overdue: 'bg-red-500/20 text-red-300 border-red-500/30',
};

function UserCEURow({ user, ceuRecords, certifications, categories }) {
  const [expanded, setExpanded] = useState(false);
  const now = new Date();
  const totalHours = ceuRecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);
  
  // Calculate hours by category (with subcategory support)
  const byCategory = {};
  categories.forEach(cat => {
    const catHours = ceuRecords
      .filter(r => r.training_type === cat.name || (r.training_sub_type && cat.sub_types?.some(st => (typeof st === 'string' ? st : st.name) === r.training_sub_type)))
      .reduce((s, r) => s + r.ceu_hours, 0);
    byCategory[cat.name] = { earned: catHours, required: cat.required_hours || 0 };
  });
  
  const expiredCerts = certifications.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now));
  const expiringSoon = certifications.filter(c => {
    if (!c.expiration_date) return false;
    const d = differenceInDays(new Date(c.expiration_date), now);
    return d >= 0 && d <= 60;
  });
  
  const minHoursTotal = categories.reduce((s, c) => s + (c.required_hours || 0), 0);
  const isLacking = totalHours < minHoursTotal;
  const hasAlerts = expiredCerts.length > 0 || expiringSoon.length > 0;

  return (
    <div className="border border-white/5 rounded-xl overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center gap-3 p-4 hover:bg-white/3 transition-colors text-left">
        <div className="flex-1 min-w-0 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-sm">{getUserDisplayName(user).charAt(0).toUpperCase()}</span>
          </div>
          <div className="min-w-0">
            <p className="text-white font-medium truncate">{getUserDisplayName(user)}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right hidden sm:block">
            <p className={`font-bold text-lg ${isLacking ? 'text-red-400' : 'text-emerald-400'}`}>{totalHours.toFixed(1)}h</p>
            <p className="text-xs text-slate-500">CEU hrs</p>
          </div>
          <div className="text-right hidden sm:block">
            <p className="font-bold text-lg text-white">{certifications.length}</p>
            <p className="text-xs text-slate-500">certs</p>
          </div>
          <div className="flex gap-1">
            {isLacking && <span className="text-xs px-2 py-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/25 hidden sm:block">Low Hours</span>}
            {expiredCerts.length > 0 && <span className="text-xs px-2 py-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/25">{expiredCerts.length} Expired</span>}
            {expiringSoon.length > 0 && <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/15 text-yellow-400 border border-yellow-500/25">{expiringSoon.length} Expiring</span>}
            {!isLacking && !hasAlerts && <CheckCircle className="w-4 h-4 text-green-400" />}
          </div>
          {expanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-white/5 pt-4 bg-slate-900/40">
          <div className="flex gap-4 sm:hidden">
            <div><p className={`font-bold text-xl ${isLacking ? 'text-red-400' : 'text-emerald-400'}`}>{totalHours.toFixed(1)}h</p><p className="text-xs text-slate-400">Total CEUs</p></div>
            <div><p className="font-bold text-xl text-white">{certifications.length}</p><p className="text-xs text-slate-400">Certifications</p></div>
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Hours by Category</p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(byCategory).map(([catName, { earned, required }]) => (
                <div key={catName} className="flex flex-col bg-slate-800/50 rounded-lg px-3 py-2">
                  <span className={`text-xs px-1.5 py-0.5 rounded border mb-1 w-fit ${TYPE_COLORS[catName] || TYPE_COLORS.General}`}>{catName}</span>
                  <div className="flex items-baseline justify-between">
                    <span className={`text-sm font-semibold ${earned >= required ? 'text-green-400' : 'text-yellow-400'}`}>{earned}h</span>
                    <span className="text-xs text-slate-400">of {required}h</span>
                  </div>
                  {required > 0 && (
                    <div className="w-full h-1 bg-slate-700 rounded-full mt-1 overflow-hidden">
                      <div className={`h-full ${earned >= required ? 'bg-green-500' : 'bg-yellow-500'}`} style={{ width: `${Math.min((earned / required) * 100, 100)}%` }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          {certifications.length > 0 && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Certifications</p>
              <div className="space-y-2">
                {certifications.map(c => {
                  const days = c.expiration_date ? differenceInDays(new Date(c.expiration_date), now) : null;
                  const isExp = days !== null && days < 0;
                  const isWarn = days !== null && days >= 0 && days <= 60;
                  return (
                    <div key={c.id} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-2">
                      <div>
                        <p className="text-white text-sm">{c.certification_name}</p>
                        {c.certifying_body && <p className="text-xs text-slate-400">{c.certifying_body}</p>}
                        {c.needs_completion && <p className="text-xs text-amber-400">⚠ Needs completion by member</p>}
                      </div>
                      {days !== null ? (
                        <span className={`text-xs font-semibold ${isExp ? 'text-red-400' : isWarn ? 'text-yellow-400' : 'text-green-400'}`}>
                          {isExp ? `Exp. ${Math.abs(days)}d ago` : `${days}d left`}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">No exp. date</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {ceuRecords.length > 0 && (
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold mb-2">Recent Training ({ceuRecords.length} records)</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {[...ceuRecords].sort((a, b) => new Date(b.completion_date) - new Date(a.completion_date)).slice(0, 8).map(r => (
                  <div key={r.id} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-3 py-1.5">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${TYPE_COLORS[r.training_type] || TYPE_COLORS.General}`}>{r.training_type}</span>
                      <span className="text-sm text-white truncate">{r.training_title}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      {r.is_verified && <CheckCircle className="w-3 h-3 text-green-400" />}
                      <span className="text-emerald-400 font-semibold text-sm">{r.ceu_hours}h</span>
                      <span className="text-slate-500 text-xs hidden sm:block">{r.completion_date ? format(new Date(r.completion_date), 'MMM d') : ''}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {ceuRecords.length === 0 && <p className="text-slate-500 text-sm italic">No CEU records logged yet.</p>}
        </div>
      )}
    </div>
  );
}

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview', icon: Users },
  { id: 'assignments', label: 'Upload', icon: ClipboardList },
  { id: 'reports', label: 'Cert Report', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function AdminCEUOverview({ currentUser }) {
  const [adminTab, setAdminTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const queryClient = useQueryClient();
  const now = new Date();

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list-admin'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: allCEURecords = [] } = useQuery({
    queryKey: ['all-ceu-records-admin'],
    queryFn: () => base44.entities.CEURecord.list()
  });

  const { data: allCertifications = [] } = useQuery({
    queryKey: ['all-certifications-admin'],
    queryFn: () => base44.entities.TrainingCertification.list()
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['ceu-assignments-admin'],
    queryFn: () => base44.entities.CEUAssignment.list('-created_date')
  });

  const { data: settingsList = [] } = useQuery({
    queryKey: ['ceu-settings'],
    queryFn: () => base44.entities.CEUSettings.list()
  });

  const categorySetting = settingsList.find(s => s.setting_key === 'categories');
  const categories = categorySetting?.setting_value?.list || TRAINING_TYPES.map(t => ({ name: t, required_hours: 0 }));
  
  // Calculate total minimum hours from all categories
  const minHoursTotal = categories.reduce((sum, cat) => sum + (cat.required_hours || 0), 0);

  const deleteAssignmentMutation = useMutation({
    mutationFn: (id) => base44.entities.CEUAssignment.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['ceu-assignments-admin']); toast.success('Assignment removed'); }
  });

  const markCompletedMutation = useMutation({
    mutationFn: (id) => base44.entities.CEUAssignment.update(id, { status: 'completed' }),
    onSuccess: () => queryClient.invalidateQueries(['ceu-assignments-admin'])
  });

  const totalCEUHours = allCEURecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);
  const totalExpiredCerts = allCertifications.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now)).length;
  const totalExpiringSoon = allCertifications.filter(c => {
    if (!c.expiration_date) return false;
    const d = differenceInDays(new Date(c.expiration_date), now);
    return d >= 0 && d <= 60;
  }).length;
  const usersWithCEUs = new Set(allCEURecords.map(r => r.user_email)).size;

  const userStats = useMemo(() => {
    return allUsers.map(u => {
      const recs = allCEURecords.filter(r => r.user_email === u.email);
      const certs = allCertifications.filter(c => c.user_email === u.email);
      const totalHours = recs.reduce((s, r) => s + (r.ceu_hours || 0), 0);
      const expiredCerts = certs.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now));
      const expiringSoon = certs.filter(c => {
        if (!c.expiration_date) return false;
        const d = differenceInDays(new Date(c.expiration_date), now);
        return d >= 0 && d <= 60;
      });
      const hasTypeHours = typeFilter === 'all' || recs.some(r => r.training_type === typeFilter && r.ceu_hours > 0);
      return { user: u, recs, certs, totalHours, expiredCerts, expiringSoon, hasTypeHours };
    });
  }, [allUsers, allCEURecords, allCertifications, typeFilter]);

  const filteredUsers = useMemo(() => {
    return userStats.filter(({ user, totalHours, expiredCerts, expiringSoon, hasTypeHours }) => {
      if (search) {
        const q = search.toLowerCase();
        if (!user.full_name?.toLowerCase().includes(q) && !user.email?.toLowerCase().includes(q)) return false;
      }
      if (typeFilter !== 'all' && !hasTypeHours) return false;
      if (statusFilter === 'lacking' && totalHours >= minHoursTotal) return false;
      if (statusFilter === 'expired' && expiredCerts.length === 0) return false;
      if (statusFilter === 'expiring' && expiringSoon.length === 0) return false;
      if (statusFilter === 'ok' && (totalHours < minHoursTotal || expiredCerts.length > 0 || expiringSoon.length > 0)) return false;
      return true;
    });
  }, [userStats, search, typeFilter, statusFilter, minHoursTotal]);

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex items-center gap-1 bg-slate-800/50 rounded-xl p-1">
        {ADMIN_TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setAdminTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1 justify-center ${adminTab === tab.id ? 'bg-amber-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {adminTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: TrendingUp, color: 'emerald', value: totalCEUHours.toFixed(0), label: 'Dept CEU Hours' },
              { icon: Users, color: 'blue', value: `${usersWithCEUs}/${allUsers.length}`, label: 'Members w/ CEUs' },
              { icon: Clock, color: 'yellow', value: totalExpiringSoon, label: 'Certs Expiring' },
              { icon: AlertTriangle, color: 'red', value: totalExpiredCerts, label: 'Expired Certs' },
            ].map(({ icon: Icon, color, value, label }) => (
              <GlassCard key={label} padding="p-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 bg-${color}-500/20 rounded-xl flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 text-${color}-400`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{value}</p>
                    <p className="text-xs text-slate-400">{label}</p>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>

          <GlassCard padding="p-4">
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search members..." className="bg-slate-800 border-slate-700 text-white pl-9 w-full" />
              </div>
              <div className="flex gap-2">
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white flex-1"><SelectValue placeholder="Type" /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="all" className="text-white">All Types</SelectItem>
                    {TRAINING_TYPES.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white flex-1"><SelectValue placeholder="Status" /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="all" className="text-white">All</SelectItem>
                    <SelectItem value="lacking" className="text-white">Low Hours</SelectItem>
                    <SelectItem value="expired" className="text-white">Expired Certs</SelectItem>
                    <SelectItem value="expiring" className="text-white">Expiring Soon</SelectItem>
                    <SelectItem value="ok" className="text-white">All Good ✓</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={() => setShowAssignModal(true)} className="bg-amber-600 hover:bg-amber-700 text-white flex-shrink-0 px-3">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-2">Showing {filteredUsers.length} of {allUsers.length} members</p>
          </GlassCard>

          <div className="space-y-2">
            {filteredUsers.length === 0 ? (
              <GlassCard padding="p-8"><p className="text-center text-slate-400">No members match the current filters.</p></GlassCard>
            ) : (
               filteredUsers.map(({ user, recs, certs }) => (
                 <UserCEURow key={user.id} user={user} ceuRecords={recs} certifications={certs} categories={categories} />
               ))
             )}
          </div>
        </div>
      )}

      {/* Assignments Tab */}
      {adminTab === 'assignments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-white font-semibold">All CEU Assignments</h3>
            <div className="flex gap-2">
              <Button onClick={() => setShowBulkUpload(true)} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                <Upload className="w-4 h-4 mr-1" /> Bulk Cert Upload
              </Button>
              <Button onClick={() => setShowAssignModal(true)} size="sm" className="bg-amber-600 hover:bg-amber-700 text-white">
                <Plus className="w-4 h-4 mr-1" /> New Assignment
              </Button>
            </div>
          </div>

          {assignments.length === 0 ? (
            <GlassCard padding="p-8"><p className="text-center text-slate-400">No assignments yet. Use "Assign CEU" to notify a member.</p></GlassCard>
          ) : (
            <div className="space-y-2">
              {assignments.map(a => {
                const isOverdue = a.due_date && isBefore(new Date(a.due_date + 'T12:00:00'), now) && a.status !== 'completed';
                const displayStatus = isOverdue ? 'overdue' : a.status;
                return (
                  <GlassCard key={a.id} padding="p-4" className="cursor-pointer hover:bg-white/5 transition-colors" onClick={() => setSelectedAssignment({ ...a, displayStatus })}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-white font-medium">{a.assigned_to_name}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${TYPE_COLORS[a.training_type] || TYPE_COLORS.General}`}>{a.training_type}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${STATUS_COLORS[displayStatus] || STATUS_COLORS.pending}`}>{displayStatus}</span>
                        </div>
                        <p className="text-slate-300 text-sm">{a.training_title}</p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                          <span>{a.required_hours}h required</span>
                          {a.due_date && <span>Due: {format(new Date(a.due_date + 'T12:00:00'), 'MMM d, yyyy')}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                        {a.status === 'pending' && (
                          <button onClick={() => markCompletedMutation.mutate(a.id)} title="Mark completed" className="text-slate-500 hover:text-green-400 transition-colors">
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button onClick={() => deleteAssignmentMutation.mutate(a.id)} className="text-slate-500 hover:text-red-400 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Cert Report Tab */}
      {adminTab === 'reports' && <CertExpirationReport />}

      {/* Settings Tab */}
      {adminTab === 'settings' && <CEUAdminSettings />}

      <AssignCEUModal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        users={allUsers}
        currentUser={currentUser}
      />

      {/* Bulk Cert Upload Dialog */}
      <Dialog open={showBulkUpload} onOpenChange={setShowBulkUpload}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-white">Bulk Certification Upload</DialogTitle>
          </DialogHeader>
          <BulkCertUpload onClose={() => setShowBulkUpload(false)} />
        </DialogContent>
      </Dialog>

      {/* Assignment Detail Dialog */}
      <Dialog open={!!selectedAssignment} onOpenChange={() => setSelectedAssignment(null)}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md w-[95vw] !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-white">Assignment Details</DialogTitle>
          </DialogHeader>
          {selectedAssignment && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded-full border ${TYPE_COLORS[selectedAssignment.training_type] || TYPE_COLORS.General}`}>{selectedAssignment.training_type}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${STATUS_COLORS[selectedAssignment.displayStatus] || STATUS_COLORS.pending}`}>{selectedAssignment.displayStatus}</span>
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold mb-1">Training</p>
                <p className="text-white font-semibold text-lg">{selectedAssignment.training_title}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-800/60 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-1">Assigned To</p>
                  <p className="text-white text-sm font-medium">{selectedAssignment.assigned_to_name}</p>
                  <p className="text-slate-500 text-xs">{selectedAssignment.assigned_to_email}</p>
                </div>
                <div className="bg-slate-800/60 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-1">Assigned By</p>
                  <p className="text-white text-sm font-medium">{selectedAssignment.assigned_by_name}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-800/60 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-1">Required Hours</p>
                  <p className="text-white font-bold text-xl">{selectedAssignment.required_hours}h</p>
                </div>
                {selectedAssignment.due_date && (
                  <div className="bg-slate-800/60 rounded-xl p-3">
                    <p className="text-xs text-slate-400 mb-1">Due Date</p>
                    <p className="text-white text-sm font-medium">{format(new Date(selectedAssignment.due_date + 'T12:00:00'), 'MMM d, yyyy')}</p>
                  </div>
                )}
              </div>
              {selectedAssignment.notes && (
                <div className="bg-slate-800/60 rounded-xl p-3">
                  <p className="text-xs text-slate-400 mb-1">Notes</p>
                  <p className="text-white text-sm">{selectedAssignment.notes}</p>
                </div>
              )}
              <div className="flex gap-3 pt-1">
                {selectedAssignment.status === 'pending' && (
                  <Button onClick={() => { markCompletedMutation.mutate(selectedAssignment.id); setSelectedAssignment(null); }} className="flex-1 bg-green-600 hover:bg-green-700">
                    <CheckCircle className="w-4 h-4 mr-2" /> Mark Completed
                  </Button>
                )}
                <Button variant="outline" onClick={() => { deleteAssignmentMutation.mutate(selectedAssignment.id); setSelectedAssignment(null); }} className="flex-1 border-red-500/40 text-red-400 hover:bg-red-500/10">
                  <Trash2 className="w-4 h-4 mr-2" /> Delete
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}