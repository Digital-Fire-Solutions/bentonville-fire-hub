import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Award, Plus, Upload, CheckCircle, Clock, AlertTriangle, TrendingUp, X, Pencil, ChevronDown } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Badge } from '../ui/badge';
import GlassCard from '../ui/GlassCard';
import { format, differenceInDays, isAfter, isBefore, addDays } from 'date-fns';
import { toast } from 'sonner';
import EditCertModal from './EditCertModal';
import AssignedPathProgress from './AssignedPathProgress';
import { getUserDisplayName } from '../utils/userUtils';
import { useCEUCategories } from './useCEUCategories';

function CEUProgressBar({ earned, required, label }) {
  const pct = Math.min((earned / required) * 100, 100);
  const color = pct >= 100 ? 'bg-green-500' : pct >= 60 ? 'bg-yellow-500' : 'bg-red-500';
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className={pct >= 100 ? 'text-green-400 font-semibold' : ''}>{earned}/{required} hrs</span>
      </div>
      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function CEUTracker({ currentUser, isAdmin }) {
  const { categoryNames, getSubTypes, getColor } = useCEUCategories();
  const params = new URLSearchParams(window.location.search);
  const linkedType = params.get('type') || 'EMS';

  const [showAddModal, setShowAddModal] = useState(() => !!params.get('assignment'));
  const [showCertModal, setShowCertModal] = useState(false);
  const [editingCert, setEditingCert] = useState(null);
  const [certTypeFilter, setCertTypeFilter] = useState('all');
  const [viewUser, setViewUser] = useState(currentUser?.email);
  const [certFile, setCertFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({ training_title: '', provider_name: '', ceu_hours: '', training_type: linkedType, training_sub_type: '', completion_date: '', expiration_date: '', notes: '' });
  const [certForm, setCertForm] = useState({ certification_name: '', certifying_body: '', certification_number: '', training_type: '', issue_date: '', expiration_date: '', required_ceus: '', career_group_id: '' });
  const queryClient = useQueryClient();

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => base44.entities.User.list(),
    enabled: isAdmin
  });

  const { data: careerGroups = [] } = useQuery({
    queryKey: ['career-development-groups'],
    queryFn: () => base44.entities.CareerDevelopmentGroup.list(),
  });

  const { data: myAssignments = [] } = useQuery({
    queryKey: ['ceu-assignments', currentUser?.email],
    queryFn: () => base44.entities.CEUAssignment.filter({ assigned_to_email: currentUser.email }),
    enabled: !!currentUser?.email
  });

  const { data: ceuRecords = [] } = useQuery({
    queryKey: ['ceu-records', viewUser],
    queryFn: () => isAdmin && viewUser !== currentUser?.email
      ? base44.entities.CEURecord.filter({ user_email: viewUser })
      : base44.entities.CEURecord.filter({ user_email: currentUser?.email })
  });

  const { data: certifications = [] } = useQuery({
    queryKey: ['certifications', viewUser],
    queryFn: () => isAdmin && viewUser !== currentUser?.email
      ? base44.entities.TrainingCertification.filter({ user_email: viewUser })
      : base44.entities.TrainingCertification.filter({ user_email: currentUser?.email })
  });

  const addCEUMutation = useMutation({
    mutationFn: async (data) => {
      let cert_url = '';
      if (certFile) {
        setUploading(true);
        const res = await base44.integrations.Core.UploadFile({ file: certFile });
        cert_url = res.file_url;
        setUploading(false);
      }
      return base44.entities.CEURecord.create({
        ...data,
        user_email: currentUser.email,
        user_name: getUserDisplayName(currentUser),
        certificate_url: cert_url,
        ceu_hours: parseFloat(data.ceu_hours)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['ceu-records']);
      setShowAddModal(false);
      setForm({ training_title: '', provider_name: '', ceu_hours: '', training_type: 'EMS', training_sub_type: '', completion_date: '', expiration_date: '', notes: '' });
      setCertFile(null);
      toast.success('CEU record added');
    }
  });

  const addCertMutation = useMutation({
    mutationFn: async (data) => {
      let cert_url = '';
      if (certFile) {
        setUploading(true);
        const res = await base44.integrations.Core.UploadFile({ file: certFile });
        cert_url = res.file_url;
        setUploading(false);
      }
      return base44.entities.TrainingCertification.create({
        ...data,
        user_email: currentUser.email,
        user_name: getUserDisplayName(currentUser),
        certificate_url: cert_url,
        required_ceus: parseFloat(data.required_ceus) || 0
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['certifications']);
      setShowCertModal(false);
      setCertForm({ certification_name: '', certifying_body: '', certification_number: '', training_type: '', issue_date: '', expiration_date: '', required_ceus: '', career_group_id: '' });
      setCertFile(null);
      toast.success('Certification added');
    }
  });

  const deleteCEUMutation = useMutation({
    mutationFn: (id) => base44.entities.CEURecord.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['ceu-records'])
  });

  const deleteCertMutation = useMutation({
    mutationFn: (id) => base44.entities.TrainingCertification.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['certifications'])
  });

  const totalHours = ceuRecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);
  const byType = (categoryNames.length ? categoryNames : ['EMS','Fire','HazMat','TRT','General','Leadership']).reduce((acc, t) => {
    acc[t] = ceuRecords.filter(r => r.training_type === t).reduce((s, r) => s + r.ceu_hours, 0);
    return acc;
  }, {});

  const now = new Date();
  const pendingAssignments = myAssignments.filter(a => a.status === 'pending');

  const expiringSoon = certifications.filter(c => {
    if (!c.expiration_date) return false;
    const exp = new Date(c.expiration_date);
    return isAfter(exp, now) && differenceInDays(exp, now) <= 60;
  });
  const expired = certifications.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now));
  const needsCompletion = certifications.filter(c => c.needs_completion);

  // Filter certifications by type
  const filteredCertifications = certTypeFilter === 'all'
    ? certifications
    : certifications.filter(c => c.training_type === certTypeFilter);

  return (
    <div className="space-y-6">
      {/* Career Development Paths Section */}
      <AssignedPathProgress userEmail={currentUser?.email} />
      {/* Needs completion banner */}
      {needsCompletion.length > 0 && (
        <div className="space-y-2">
          {needsCompletion.map(c => (
            <div key={c.id} className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
              <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-amber-300 font-semibold text-sm">Action Required</p>
                <p className="text-white text-sm">{c.certification_name} — assigned by admin. Please add your cert number, issue date, and expiration date.</p>
              </div>
              <button
                onClick={() => setEditingCert(c)}
                className="text-xs bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg flex-shrink-0"
              >
                Complete
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Pending assignments banner */}
      {pendingAssignments.length > 0 && (
        <div className="space-y-2">
          {pendingAssignments.map(a => (
            <div key={a.id} className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
              <Award className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-amber-300 font-semibold text-sm">Assigned Training</p>
                <p className="text-white text-sm">{a.training_title} — <span className="text-amber-400">{a.required_hours}h {a.training_type}</span></p>
                {a.due_date && <p className="text-slate-400 text-xs mt-0.5">Due: {new Date(a.due_date + 'T12:00:00').toLocaleDateString()}</p>}
                {a.notes && <p className="text-slate-400 text-xs mt-0.5 italic">{a.notes}</p>}
              </div>
              <button
                onClick={() => { setForm(f => ({ ...f, training_title: a.training_title, training_type: a.training_type, ceu_hours: String(a.required_hours) })); setShowAddModal(true); }}
                className="text-xs bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg flex-shrink-0"
              >
                Log It
              </button>
            </div>
          ))}
        </div>
      )}

      {/* CEU Summary */}
      <div className="grid grid-cols-2 gap-3">
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{totalHours.toFixed(1)}</p>
              <p className="text-xs text-slate-400">Total CEU Hours</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
              <Award className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{certifications.length}</p>
              <p className="text-xs text-slate-400">Certifications</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{expiringSoon.length}</p>
              <p className="text-xs text-slate-400">Expiring Soon</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{expired.length}</p>
              <p className="text-xs text-slate-400">Expired</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* CEU by Type Breakdown */}
      <GlassCard padding="p-5">
        <h3 className="text-white font-semibold mb-4">CEU Hours by Category</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          {categoryNames.map(t => byType[t] > 0 && (
            <div key={t} className="flex items-center gap-3">
              <span className={`text-xs px-2 py-1 rounded-full border ${getColor(t)} font-medium w-20 text-center`}>{t}</span>
              <div className="flex-1 h-2 bg-slate-700 rounded-full">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full" style={{ width: `${Math.min((byType[t] / Math.max(totalHours, 1)) * 100, 100)}%` }} />
              </div>
              <span className="text-white font-semibold text-sm w-12 text-right">{byType[t]}h</span>
            </div>
          ))}
          {totalHours === 0 && <p className="text-slate-400 text-sm col-span-2">No CEU records yet. Add your first training!</p>}
        </div>
      </GlassCard>

      {/* Career Development Groups */}
      {careerGroups.length > 0 && (
        <div>
          <h3 className="text-white font-semibold text-lg mb-3 flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-400" /> Career Development Progress
          </h3>
          <div className="grid grid-cols-1 gap-3">
            {careerGroups.map(group => {
              const groupCerts = certifications.filter(c => {
                const groupCertNames = group.required_certifications?.map(rc => rc.certification_name) || [];
                return groupCertNames.includes(c.certification_name);
              });
              const progress = groupCerts.length / (group.required_certifications?.length || 1);
              return (
                <GlassCard key={group.id} padding="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-semibold text-white">{group.name}</p>
                    <span className="text-xs text-slate-400">{groupCerts.length}/{group.required_certifications?.length || 0}</span>
                  </div>
                  <p className="text-xs text-slate-400 mb-3">{group.description}</p>
                  <div className="h-2 bg-slate-700 rounded-full overflow-hidden mb-2">
                    <div className={`h-full ${progress === 1 ? 'bg-green-500' : progress >= 0.5 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${progress * 100}%` }} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {group.required_certifications?.map((reqCert, idx) => {
                      const hasCert = groupCerts.some(c => c.certification_name === reqCert.certification_name);
                      return (
                        <span key={idx} className={`text-xs px-2 py-1 rounded border ${hasCert ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-slate-700/50 border-slate-600 text-slate-400'}`}>
                          {reqCert.certification_name}
                        </span>
                      );
                    })}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Certifications */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-white font-semibold text-lg">My Certifications</h3>
          <Button size="sm" onClick={() => setShowCertModal(true)} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-1" /> Add Cert
          </Button>
        </div>

        {/* Category filter */}
        <div className="flex gap-2 flex-wrap mb-3">
          {['all', ...categoryNames].map(t => (
            <button
              key={t}
              onClick={() => setCertTypeFilter(t)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-all capitalize ${certTypeFilter === t ? 'bg-blue-500/20 border-blue-500/40 text-blue-300' : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:text-white'}`}
            >
              {t === 'all' ? 'All' : t}
            </button>
          ))}
        </div>

        {filteredCertifications.length === 0 ? (
          <GlassCard padding="p-6" className="text-center">
            <Award className="w-10 h-10 text-slate-600 mx-auto mb-2" />
            <p className="text-slate-400">{certifications.length === 0 ? 'No certifications added yet' : 'No certifications in this category'}</p>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredCertifications.map(cert => {
              const hasExpDate = !!cert.expiration_date;
              const daysLeft = hasExpDate ? differenceInDays(new Date(cert.expiration_date), now) : null;
              const isExpired = daysLeft !== null && daysLeft < 0;
              const isWarning = !isExpired && daysLeft !== null && daysLeft <= 60;
              return (
                <GlassCard key={cert.id} padding="p-4" className={cert.needs_completion ? 'border border-amber-500/30' : ''}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white truncate">{cert.certification_name}</p>
                      <p className="text-xs text-slate-400">{cert.certifying_body}</p>
                      {cert.training_type && (
                        <span className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full border ${getColor(cert.training_type)}`}>{cert.training_type}</span>
                      )}
                      {cert.certification_number && <p className="text-xs text-slate-500 mt-1">#{cert.certification_number}</p>}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setEditingCert(cert)} className="text-slate-500 hover:text-blue-400 transition-colors p-1">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => deleteCertMutation.mutate(cert.id)} className="text-slate-600 hover:text-red-400 transition-colors p-1">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {hasExpDate ? (
                    <div className="mt-3 pt-3 border-t border-white/5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400">Expires</span>
                        <span className={`text-xs font-semibold ${isExpired ? 'text-red-400' : isWarning ? 'text-yellow-400' : 'text-green-400'}`}>
                          {isExpired ? `Expired ${Math.abs(daysLeft)}d ago` : `${daysLeft}d remaining`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{format(new Date(cert.expiration_date), 'MMM d, yyyy')}</p>
                    </div>
                  ) : (
                    <div className="mt-3 pt-3 border-t border-white/5">
                      <p className="text-xs text-amber-400">⚠ No expiration date set</p>
                    </div>
                  )}
                  {cert.needs_completion && <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 rounded-lg px-2 py-1"><AlertTriangle className="w-3 h-3" /> Needs completion</div>}
                  {isExpired && !cert.needs_completion && <div className="mt-2 flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 rounded-lg px-2 py-1"><AlertTriangle className="w-3 h-3" /> EXPIRED</div>}
                  {isWarning && !cert.needs_completion && <div className="mt-2 flex items-center gap-1.5 text-xs text-yellow-400 bg-yellow-500/10 rounded-lg px-2 py-1"><Clock className="w-3 h-3" /> Renew Soon</div>}
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      {/* CEU Records */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-white font-semibold text-lg">CEU Training History</h3>
          <Button size="sm" onClick={() => setShowAddModal(true)} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="w-4 h-4 mr-1" /> Log Training
          </Button>
        </div>
        {ceuRecords.length === 0 ? (
          <GlassCard padding="p-6" className="text-center">
            <p className="text-slate-400">No CEU records yet</p>
          </GlassCard>
        ) : (
          <div className="space-y-2">
            {[...ceuRecords].sort((a, b) => new Date(b.completion_date) - new Date(a.completion_date)).map(rec => (
              <GlassCard key={rec.id} padding="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className={`text-xs px-2 py-1 rounded-full border flex-shrink-0 ${getColor(rec.training_type)}`}>{rec.training_type}</span>
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">{rec.training_title}</p>
                      <p className="text-xs text-slate-400">{rec.provider_name} · {format(new Date(rec.completion_date), 'MMM d, yyyy')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-lg font-bold text-emerald-400">{rec.ceu_hours}h</span>
                    {rec.is_verified && <CheckCircle className="w-4 h-4 text-green-400" title="Verified" />}
                    {rec.certificate_url && (
                      <button onClick={() => window.open(rec.certificate_url, '_blank')} className="text-blue-400 hover:text-blue-300 text-xs underline">Cert</button>
                    )}
                    <button onClick={() => deleteCEUMutation.mutate(rec.id)} className="text-slate-600 hover:text-red-400 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </div>

      {/* Add CEU Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader><DialogTitle>Log CEU Training</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Training Title</Label>
              <Input value={form.training_title} onChange={e => setForm({ ...form, training_title: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="e.g., Advanced Airway Management" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Provider</Label>
                <Input value={form.provider_name} onChange={e => setForm({ ...form, provider_name: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="e.g., CAPCE, AFA" />
              </div>
              <div>
                <Label>CEU Hours</Label>
                <Input type="number" step="0.5" min="0" value={form.ceu_hours} onChange={e => setForm({ ...form, ceu_hours: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Training Type</Label>
                <Select value={form.training_type} onValueChange={v => setForm({ ...form, training_type: v, training_sub_type: '' })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {categoryNames.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Completion Date</Label>
                <Input type="date" value={form.completion_date} onChange={e => setForm({ ...form, completion_date: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
            </div>
            {getSubTypes(form.training_type).length > 0 && (
              <div>
                <Label>Sub-category</Label>
                <Select value={form.training_sub_type} onValueChange={v => setForm({ ...form, training_sub_type: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue placeholder="Select sub-category…" /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value={null} className="text-white">None</SelectItem>
                    {getSubTypes(form.training_type).map(s => <SelectItem key={s} value={s} className="text-white">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>Certificate Upload (optional)</Label>
              <label className="mt-1 flex items-center gap-3 cursor-pointer w-full rounded-md border border-slate-600 bg-slate-700 hover:bg-slate-600 transition-colors px-3 py-2">
                <Upload className="w-4 h-4 text-slate-300 flex-shrink-0" />
                <span className="text-sm text-slate-200 truncate">{certFile ? certFile.name : 'Choose file… (PDF, JPG, PNG)'}</span>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setCertFile(e.target.files[0])} className="sr-only" />
              </label>
            </div>
            <div>
              <Label>Notes</Label>
              <Input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="Optional notes..." />
            </div>
            <Button onClick={() => addCEUMutation.mutate(form)} disabled={!form.training_title || !form.ceu_hours || !form.completion_date || addCEUMutation.isPending || uploading} className="w-full bg-emerald-600 hover:bg-emerald-700">
              {uploading || addCEUMutation.isPending ? 'Saving...' : 'Save CEU Record'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Certification Modal */}
      <Dialog open={showCertModal} onOpenChange={setShowCertModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader><DialogTitle>Add Certification</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Certification Name</Label>
              <Input value={certForm.certification_name} onChange={e => setCertForm({ ...certForm, certification_name: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="e.g., NREMT Paramedic, Firefighter II" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category</Label>
                <Select value={certForm.training_type} onValueChange={v => setCertForm({ ...certForm, training_type: v })}>
                    <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue placeholder="Select a category…" /></SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      {categoryNames.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
              </div>
              <div>
                <Label>Career Development Group (optional)</Label>
                <Select value={certForm.career_group_id} onValueChange={v => setCertForm({ ...certForm, career_group_id: v })}>
                    <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue placeholder="Select group…" /></SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      <SelectItem value={null} className="text-white">None</SelectItem>
                      {careerGroups.map(g => <SelectItem key={g.id} value={g.id} className="text-white">{g.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Certifying Body</Label>
                <Input value={certForm.certifying_body} onChange={e => setCertForm({ ...certForm, certifying_body: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="e.g., NREMT, IFSAC" />
              </div>
              <div>
                <Label>Cert Number</Label>
                <Input value={certForm.certification_number} onChange={e => setCertForm({ ...certForm, certification_number: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Issue Date</Label>
                <Input type="date" value={certForm.issue_date} onChange={e => setCertForm({ ...certForm, issue_date: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
              <div>
                <Label>Expiration Date</Label>
                <Input type="date" value={certForm.expiration_date} onChange={e => setCertForm({ ...certForm, expiration_date: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
            </div>
            <div>
              <Label>Certificate Upload (optional)</Label>
              <label className="mt-1 flex items-center gap-3 cursor-pointer w-full rounded-md border border-slate-600 bg-slate-700 hover:bg-slate-600 transition-colors px-3 py-2">
                <Upload className="w-4 h-4 text-slate-300 flex-shrink-0" />
                <span className="text-sm text-slate-200 truncate">{certFile ? certFile.name : 'Choose file… (PDF, JPG, PNG)'}</span>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setCertFile(e.target.files[0])} className="sr-only" />
              </label>
            </div>
            <Button onClick={() => addCertMutation.mutate(certForm)} disabled={!certForm.certification_name || addCertMutation.isPending} className="w-full bg-blue-600 hover:bg-blue-700">
              {addCertMutation.isPending ? 'Saving...' : 'Save Certification'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Cert Modal */}
      {editingCert && <EditCertModal cert={editingCert} onClose={() => setEditingCert(null)} />}
    </div>
  );
}