import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { RefreshCw, Save, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { format, addYears } from 'date-fns';

const TRAINING_TYPES = ['EMS', 'Fire', 'HazMat', 'TRT', 'General', 'Leadership'];

export default function EditCertModal({ cert, onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    certification_name: cert.certification_name || '',
    certifying_body: cert.certifying_body || '',
    certification_number: cert.certification_number || '',
    training_type: cert.training_type || '',
    issue_date: cert.issue_date || '',
    expiration_date: cert.expiration_date || '',
    notes: cert.notes || '',
  });
  const [recertifyYears, setRecertifyYears] = useState('2');
  const [showRecertify, setShowRecertify] = useState(false);

  const needsCompletion = cert.needs_completion;

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.TrainingCertification.update(cert.id, { ...data, needs_completion: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['certifications']);
      queryClient.invalidateQueries(['all-certifications-admin']);
      toast.success('Certification updated');
      onClose();
    }
  });

  const handleRecertify = () => {
    const today = new Date();
    const newIssue = format(today, 'yyyy-MM-dd');
    const newExp = format(addYears(today, parseInt(recertifyYears)), 'yyyy-MM-dd');
    const updatedForm = { ...form, issue_date: newIssue, expiration_date: newExp };
    setForm(updatedForm);
    setShowRecertify(false);
    updateMutation.mutate(updatedForm);
    toast.success(`Certification renewed — expires ${format(addYears(today, parseInt(recertifyYears)), 'MMM d, yyyy')}`);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="text-white">Edit Certification</DialogTitle>
        </DialogHeader>

        {needsCompletion && (
          <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 mb-1">
            <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-amber-300 text-xs">This certification was assigned to you by an admin. Please fill in your cert number, issue date, and expiration date to complete it.</p>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Certification Name</Label>
            <Input value={form.certification_name} onChange={e => setForm({ ...form, certification_name: e.target.value })} className="bg-slate-800 border-slate-700 text-white" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-slate-400 text-xs mb-1 block">Certifying Body</Label>
              <Input value={form.certifying_body} onChange={e => setForm({ ...form, certifying_body: e.target.value })} className="bg-slate-800 border-slate-700 text-white" placeholder="e.g., NREMT, IFSAC" />
            </div>
            <div>
              <Label className="text-slate-400 text-xs mb-1 block">Cert Number</Label>
              <Input value={form.certification_number} onChange={e => setForm({ ...form, certification_number: e.target.value })} className="bg-slate-800 border-slate-700 text-white" placeholder="Optional" />
            </div>
          </div>

          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Category</Label>
            <Select value={form.training_type} onValueChange={v => setForm({ ...form, training_type: v })}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white"><SelectValue placeholder="Select category" /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {TRAINING_TYPES.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-slate-400 text-xs mb-1 block">Issue Date</Label>
              <Input type="date" value={form.issue_date} onChange={e => setForm({ ...form, issue_date: e.target.value })} className="bg-slate-800 border-slate-700 text-white" />
            </div>
            <div>
              <Label className="text-slate-400 text-xs mb-1 block">Expiration Date (optional)</Label>
              <Input type="date" value={form.expiration_date} onChange={e => setForm({ ...form, expiration_date: e.target.value })} className="bg-slate-800 border-slate-700 text-white" />
            </div>
          </div>

          {/* Recertify section */}
          {!showRecertify ? (
            <button
              onClick={() => setShowRecertify(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 transition-all text-sm font-medium"
            >
              <RefreshCw className="w-4 h-4" /> Recertify (Reset Dates)
            </button>
          ) : (
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 space-y-3">
              <p className="text-blue-300 text-sm font-semibold flex items-center gap-2"><RefreshCw className="w-4 h-4" /> Recertify</p>
              <p className="text-slate-400 text-xs">Sets issue date to today and calculates a new expiration date.</p>
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <Label className="text-slate-400 text-xs mb-1 block">Valid for (years)</Label>
                  <Select value={recertifyYears} onValueChange={setRecertifyYears}>
                    <SelectTrigger className="bg-slate-800 border-slate-700 text-white"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700 text-white">
                      {['1', '2', '3', '4', '5'].map(y => <SelectItem key={y} value={y} className="text-white">{y} year{y !== '1' ? 's' : ''}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-2 pt-5">
                  <Button onClick={() => setShowRecertify(false)} variant="outline" size="sm" className="border-slate-600 text-slate-300">Cancel</Button>
                  <Button onClick={handleRecertify} size="sm" className="bg-blue-600 hover:bg-blue-700">Apply</Button>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1 border-slate-600 text-slate-300">Cancel</Button>
            <Button
              onClick={() => updateMutation.mutate(form)}
              disabled={updateMutation.isPending}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700"
            >
              <Save className="w-4 h-4 mr-2" />
              {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}