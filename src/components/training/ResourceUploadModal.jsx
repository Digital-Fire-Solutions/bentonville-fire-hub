import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Upload, X, Loader2 } from 'lucide-react';
import NotificationService from '../notifications/NotificationService';

export default function ResourceUploadModal({ isOpen, onClose }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();

  const createResourceMutation = useMutation({
    mutationFn: (data) => base44.entities.TrainingResource.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['training-resources']);
      onClose();
      resetForm();
    }
  });

  const resetForm = () => {
    setFile(null);
    setTitle('');
    setDescription('');
    setCategory('');
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      if (!title) setTitle(selectedFile.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleUpload = async () => {
    if (!file || !title) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const resource = await createResourceMutation.mutateAsync({
        title,
        description,
        category,
        file_url,
        file_name: file.name
      });
      // Send notification to subscribed users
      await NotificationService.sendTrainingNotification(
        'New Training Resource',
        `New training material added: ${title}`,
        resource?.id
      );
    } catch (error) {
      console.error('Upload failed:', error);
    }
    setUploading(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md w-[95vw] !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle>Upload Training Resource</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-slate-400 mb-2">Document File</label>
            <div className="border-2 border-dashed border-slate-600 rounded-lg p-6 text-center">
              {file ? (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white truncate">{file.name}</span>
                  <button onClick={() => setFile(null)} className="text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="cursor-pointer">
                  <Upload className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                  <p className="text-slate-400 text-sm">Click to upload</p>
                  <input type="file" className="hidden" onChange={handleFileChange} accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" />
                </label>
              )}
            </div>
          </div>

          <Input
            placeholder="Resource title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="bg-slate-700 border-slate-600"
          />

          <Input
            placeholder="Category (e.g., Safety, Equipment)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-slate-700 border-slate-600"
          />

          <Textarea
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="bg-slate-700 border-slate-600"
          />

          <div className="flex gap-3">
            <Button variant="outline" onClick={onClose} className="flex-1 border-slate-600">
              Cancel
            </Button>
            <Button 
              onClick={handleUpload} 
              disabled={!file || !title || uploading}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
              Upload
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}