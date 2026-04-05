import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Upload, X, Loader2, Film, FileText, Link } from 'lucide-react';
import NotificationService from '../notifications/NotificationService';
import { useResourceCategories } from './ResourceCategorySettings';

const RESOURCE_TYPES = [
  { value: 'pdf', label: 'PDF / Document', icon: FileText },
  { value: 'video', label: 'Video Link', icon: Film },
  { value: 'link', label: 'External Link', icon: Link },
];

export default function ResourceUploadModal({ isOpen, onClose }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [resourceType, setResourceType] = useState('pdf');
  const [videoUrl, setVideoUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();
  const { categories } = useResourceCategories();

  const selectedCat = categories.find(c => c.name === category);
  const subcategories = selectedCat?.subcategories || [];

  const createResourceMutation = useMutation({
    mutationFn: (data) => base44.entities.TrainingResource.create(data),
    onSuccess: async (resource) => {
      queryClient.invalidateQueries(['training-resources']);
      await NotificationService.sendTrainingNotification('New Training Resource', `New training material added: ${title}`, resource?.id).catch(() => {});
      onClose();
      resetForm();
    }
  });

  const resetForm = () => {
    setFile(null); setTitle(''); setDescription('');
    setCategory(''); setSubcategory(''); setResourceType('pdf');
    setVideoUrl(''); setLinkUrl('');
  };

  const handleFileChange = (e) => {
    const f = e.target.files[0];
    if (f) {
      setFile(f);
      if (!title) setTitle(f.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleUpload = async () => {
    if (!title || !category) return;
    setUploading(true);

    let file_url = '';
    let file_name = '';

    if (resourceType === 'pdf' && file) {
      const res = await base44.integrations.Core.UploadFile({ file });
      file_url = res.file_url;
      file_name = file.name;
    }

    const finalVideoUrl = resourceType === 'video' ? videoUrl : '';
    const finalLinkUrl = resourceType === 'link' ? linkUrl : '';

    await createResourceMutation.mutateAsync({
      title,
      description,
      category,
      subcategory,
      resource_type: resourceType,
      file_url: file_url || finalLinkUrl,
      file_name,
      video_url: finalVideoUrl,
    });

    setUploading(false);
  };

  const isValid = title && category && (
    (resourceType === 'pdf' && file) ||
    (resourceType === 'video' && videoUrl) ||
    (resourceType === 'link' && linkUrl)
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle>Add Training Resource</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {/* Resource Type */}
          <div>
            <Label className="text-slate-300 text-xs mb-1 block">Resource Type</Label>
            <div className="flex gap-2">
              {RESOURCE_TYPES.map(t => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.value}
                    onClick={() => setResourceType(t.value)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-medium transition-all ${resourceType === t.value ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'}`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* File or URL input */}
          {resourceType === 'pdf' && (
            <div>
              <Label className="text-slate-300 text-xs mb-1 block">File</Label>
              <div className="border-2 border-dashed border-slate-600 rounded-lg p-4 text-center">
                {file ? (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white truncate">{file.name}</span>
                    <button onClick={() => setFile(null)} className="text-slate-400 hover:text-white ml-2"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <label className="cursor-pointer">
                    <Upload className="w-7 h-7 text-slate-500 mx-auto mb-1" />
                    <p className="text-slate-400 text-sm">Click to upload PDF, DOC, PPT…</p>
                    <input type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mp4,.mov" />
                  </label>
                )}
              </div>
            </div>
          )}

          {resourceType === 'video' && (
            <div>
              <Label className="text-slate-300 text-xs mb-1 block">Video URL (YouTube, Vimeo, etc.)</Label>
              <Input value={videoUrl} onChange={e => setVideoUrl(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="bg-slate-700 border-slate-600 text-white" />
            </div>
          )}

          {resourceType === 'link' && (
            <div>
              <Label className="text-slate-300 text-xs mb-1 block">Link URL</Label>
              <Input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://..." className="bg-slate-700 border-slate-600 text-white" />
            </div>
          )}

          {/* Title */}
          <div>
            <Label className="text-slate-300 text-xs mb-1 block">Title</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Resource title" className="bg-slate-700 border-slate-600 text-white" />
          </div>

          {/* Category + Subcategory */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-slate-300 text-xs mb-1 block">Category</Label>
              <select
                value={category}
                onChange={e => { setCategory(e.target.value); setSubcategory(''); }}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 py-2 text-sm"
              >
                <option value="">Select…</option>
                {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <Label className="text-slate-300 text-xs mb-1 block">Subcategory</Label>
              <select
                value={subcategory}
                onChange={e => setSubcategory(e.target.value)}
                disabled={subcategories.length === 0}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-2 py-2 text-sm disabled:opacity-50"
              >
                <option value="">None</option>
                {subcategories.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <Label className="text-slate-300 text-xs mb-1 block">Description (optional)</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Brief description of this resource…" className="bg-slate-700 border-slate-600 text-white" rows={2} />
          </div>

          <div className="flex gap-3 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1 border-slate-600 text-slate-300">Cancel</Button>
            <Button onClick={handleUpload} disabled={!isValid || uploading} className="flex-1 bg-emerald-600 hover:bg-emerald-700">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
              {uploading ? 'Uploading…' : 'Add Resource'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}