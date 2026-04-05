import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, ExternalLink, X } from 'lucide-react';
import { toast } from 'sonner';
import { useCEUCategories } from './useCEUCategories';

export default function EditCEUModal({ record, onClose }) {
  const { categoryNames, getSubTypes } = useCEUCategories();
  const [certFile, setCertFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    training_title: record.training_title || '',
    provider_name: record.provider_name || '',
    ceu_hours: record.ceu_hours || '',
    training_type: record.training_type || 'EMS',
    training_sub_type: record.training_sub_type || '',
    completion_date: record.completion_date || '',
    notes: record.notes || ''
  });
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.CEURecord.update(record.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['ceu-records']);
      toast.success('Training record updated');
      onClose();
    }
  });

  const handleSave = async () => {
    let certificate_url = record.certificate_url || '';
    if (certFile) {
      setUploading(true);
      const res = await base44.integrations.Core.UploadFile({ file: certFile });
      certificate_url = res.file_url;
      setUploading(false);
    }
    updateMutation.mutate({
      ...form,
      ceu_hours: parseFloat(form.ceu_hours),
      certificate_url
    });
  };

  return (
    <Dialog open={!!record} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle>Edit Training Record</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Training Title</Label>
            <Input
              value={form.training_title}
              onChange={e => setForm({ ...form, training_title: e.target.value })}
              className="bg-slate-800 border-slate-700 text-white mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Provider</Label>
              <Input
                value={form.provider_name}
                onChange={e => setForm({ ...form, provider_name: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
              />
            </div>
            <div>
              <Label>CEU Hours</Label>
              <Input
                type="number"
                step="0.5"
                min="0"
                value={form.ceu_hours}
                onChange={e => setForm({ ...form, ceu_hours: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Training Type</Label>
              <Select value={form.training_type} onValueChange={v => setForm({ ...form, training_type: v, training_sub_type: '' })}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {categoryNames.map(t => (
                    <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Completion Date</Label>
              <Input
                type="date"
                value={form.completion_date}
                onChange={e => setForm({ ...form, completion_date: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
              />
            </div>
          </div>

          {getSubTypes(form.training_type).length > 0 && (
            <div>
              <Label>Sub-category</Label>
              <Select value={form.training_sub_type || ''} onValueChange={v => setForm({ ...form, training_sub_type: v || '' })}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1">
                  <SelectValue placeholder="Select sub-category…" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value={null} className="text-white">None</SelectItem>
                  {getSubTypes(form.training_type).map(s => {
                    const subName = typeof s === 'string' ? s : s.name;
                    return (
                      <SelectItem key={subName} value={subName} className="text-white">
                        {subName}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Certificate Upload */}
          <div>
            <Label>Certificate</Label>
            {record.certificate_url && !certFile && (
              <div className="flex items-center gap-2 mt-1 mb-1 text-xs text-slate-400">
                <span>Current:</span>
                <a href={record.certificate_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue-400 hover:text-blue-300">
                  <ExternalLink className="w-3 h-3" /> View existing cert
                </a>
              </div>
            )}
            <label className="mt-1 flex items-center gap-3 cursor-pointer w-full rounded-md border border-slate-600 bg-slate-700 hover:bg-slate-600 transition-colors px-3 py-2">
              <Upload className="w-4 h-4 text-slate-300 flex-shrink-0" />
              <span className="text-sm text-slate-200 truncate flex-1">{certFile ? certFile.name : 'Upload new certificate… (PDF, JPG, PNG)'}</span>
              {certFile && (
                <button type="button" onClick={e => { e.preventDefault(); setCertFile(null); }} className="text-slate-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setCertFile(e.target.files[0])} className="sr-only" />
            </label>
          </div>

          <div>
            <Label>Notes</Label>
            <Input
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              className="bg-slate-800 border-slate-700 text-white mt-1"
              placeholder="Optional notes..."
            />
          </div>

          <Button
            onClick={handleSave}
            disabled={!form.training_title || !form.ceu_hours || !form.completion_date || updateMutation.isPending || uploading}
            className="w-full bg-emerald-600 hover:bg-emerald-700"
          >
            {uploading ? 'Uploading...' : updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}