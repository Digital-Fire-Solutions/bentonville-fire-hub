import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Award, Plus, Upload, CheckCircle, Clock, AlertTriangle, TrendingUp, X, Pencil, Download, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import GlassCard from '../ui/GlassCard';
import { format, differenceInDays, isAfter, isBefore } from 'date-fns';
import { toast } from 'sonner';
import EditCertModal from './EditCertModal';
import EditCEUModal from './EditCEUModal';
import CEUDashboard from './CEUDashboard';
import CEUCertifications from './CEUCertifications';
import TrainingHistoryView from './TrainingHistoryView';
import { getUserDisplayName } from '../utils/userUtils';
import { useCEUCategories } from './useCEUCategories';
import CAPCEImportModal from './CAPCEImportModal';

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
  const { categoryNames, getSubTypes } = useCEUCategories();
  const params = new URLSearchParams(window.location.search);
  const linkedType = params.get('type') || 'EMS';

  const [activeTab, setActiveTab] = useState('dashboard');
  const [showAddModal, setShowAddModal] = useState(() => !!params.get('assignment'));
  const [completingAssignment, setCompletingAssignment] = useState(null);
  const [showCertModal, setShowCertModal] = useState(false);
  const [showCAPCEImport, setShowCAPCEImport] = useState(false);
  const [editingCert, setEditingCert] = useState(null);
  const [editingCEU, setEditingCEU] = useState(null);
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
    queryFn: () => base44.entities.CEURecord.filter({ user_email: viewUser }),
    enabled: !!viewUser
  });

  const { data: certifications = [] } = useQuery({
    queryKey: ['certifications', viewUser],
    queryFn: () => base44.entities.TrainingCertification.filter({ user_email: viewUser }),
    enabled: !!viewUser
  });

  const completeAssignmentMutation = useMutation({
    mutationFn: (id) => base44.entities.CEUAssignment.update(id, { status: 'completed' }),
    onSuccess: () => queryClient.invalidateQueries(['ceu-assignments'])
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
      if (completingAssignment) {
        completeAssignmentMutation.mutate(completingAssignment.id);
        setCompletingAssignment(null);
      }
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

  const now = new Date();
  const pendingAssignments = myAssignments.filter(a => a.status === 'pending');

  return (
    <>
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4">
      <TabsList className="grid w-full grid-cols-2 bg-slate-800/50 border border-white/10">
        <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
        <TabsTrigger value="certifications">Certifications</TabsTrigger>
      </TabsList>

      <TabsContent value="dashboard" className="space-y-4">
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Training
          </button>
          <button
            onClick={() => setShowCAPCEImport(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Import CAPCE
          </button>
        </div>
        <CEUDashboard
          currentUser={currentUser}
          ceuRecords={ceuRecords}
          certifications={certifications}
          categories={careerGroups}
          myAssignments={myAssignments}
          onAddCEU={() => setShowAddModal(true)}
          onCompleteAssignment={(assignment) => {
            setCompletingAssignment(assignment);
            setForm({
              training_title: assignment.training_title,
              provider_name: '',
              ceu_hours: String(assignment.required_hours || ''),
              training_type: assignment.training_type || 'EMS',
              training_sub_type: assignment.training_sub_type || '',
              completion_date: new Date().toISOString().split('T')[0],
              expiration_date: '',
              notes: assignment.notes || ''
            });
            setShowAddModal(true);
          }}
          onSelectCertification={(cert) => {
            setEditingCert(cert);
          }}
        />

        {/* CEU Training History */}
         <div>
           <h3 className="text-white font-semibold text-lg mb-3">Training History</h3>
           <TrainingHistoryView
             records={ceuRecords}
             onEdit={(rec) => setEditingCEU(rec)}
             onDelete={(id) => { if (window.confirm('Delete this training record? This cannot be undone.')) deleteCEUMutation.mutate(id); }}
           />
         </div>
      </TabsContent>

      <TabsContent value="certifications" className="space-y-4">
        <CEUCertifications
          certifications={certifications}
          categories={careerGroups}
          onAdd={() => setShowCertModal(true)}
          onEdit={setEditingCert}
          onDelete={(id) => { if (window.confirm('Delete this certification? This cannot be undone.')) deleteCertMutation.mutate(id); }}
        />
      </TabsContent>
    </Tabs>

    {/* Add CEU Modal */}
      <Dialog open={showAddModal} onOpenChange={(open) => { setShowAddModal(open); if (!open) setCompletingAssignment(null); }}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader><DialogTitle>{completingAssignment ? 'Complete Training Assignment' : 'Log CEU Training'}</DialogTitle></DialogHeader>
          {completingAssignment && (
            <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2 text-xs text-emerald-300">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              Completing assignment: <span className="font-semibold ml-1">{completingAssignment.training_title}</span>
            </div>
          )}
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
               <Select value={form.training_sub_type || ''} onValueChange={v => setForm({ ...form, training_sub_type: v || '' })}>
                 <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue placeholder="Select sub-category…" /></SelectTrigger>
                 <SelectContent className="bg-slate-800 border-slate-700 text-white">
                   <SelectItem value={null} className="text-white">None</SelectItem>
                    {getSubTypes(form.training_type).map(s => {
                     const subName = typeof s === 'string' ? s : s.name;
                     return <SelectItem key={subName} value={subName} className="text-white">{subName}</SelectItem>;
                    })}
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
                <Select value={certForm.career_group_id || ''} onValueChange={v => setCertForm({ ...certForm, career_group_id: v || '' })}>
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

    {/* Edit CEU Modal */}
    {editingCEU && <EditCEUModal record={editingCEU} onClose={() => setEditingCEU(null)} />}

    {/* Edit Cert Modal */}
    {editingCert && <EditCertModal cert={editingCert} onClose={() => setEditingCert(null)} />}

    {/* CAPCE Import Modal */}
    <CAPCEImportModal
      isOpen={showCAPCEImport}
      onClose={() => setShowCAPCEImport(false)}
      currentUser={currentUser}
      categories={careerGroups}
      existingRecords={ceuRecords}
    />
    </>
  );
}