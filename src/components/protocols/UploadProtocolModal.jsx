import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, File, Loader2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import NotificationService from '../notifications/NotificationService';

export default function UploadProtocolModal({ isOpen, onClose, type, section, subcategory, typeColor }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (data) => {
      return await base44.entities.Protocol.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['protocols']);
      onClose();
      setFile(null);
      setTitle('');
      setDescription('');
      setTags('');
    }
  });

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      if (!title) {
        setTitle(selectedFile.name.replace(/\.[^/.]+$/, ''));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;

    setIsUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      const protocolData = {
        title,
        description,
        file_url,
        file_name: file.name,
        type,
        section,
        order: 0,
        tags: tags.split(',').map(t => t.trim()).filter(t => t),
        view_count: 0
      };
      
      if (subcategory) {
        protocolData.subcategory = subcategory;
      }
      
      const protocol = await uploadMutation.mutateAsync(protocolData);
      
      // If HazMat protocol, trigger indexing
      if (section === 'HazMat') {
        try {
          await base44.functions.invoke('indexPdfPages', { protocol_id: protocol.id });
        } catch (error) {
          console.error('Error indexing PDF:', error);
        }
      }
      
      // Send notification to subscribed users
      await NotificationService.sendProtocolUpdateNotification(
        'New Protocol Added',
        `New ${type} protocol: ${title}`,
        protocol?.id,
        type
      );
    } catch (error) {
      console.error('Upload error:', error);
    } finally {
      setIsUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-700"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-slate-700">
            <div>
              <h2 className="text-2xl font-bold text-white">Upload Protocol</h2>
              <p className="text-slate-400 text-sm mt-1">{subcategory ? `${subcategory} • ${section}` : section} • {type}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <X className="w-6 h-6 text-slate-400" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* File Upload */}
            <div>
              <Label className="text-white mb-2 block">Document File *</Label>
              <div className="relative">
                <input
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx,.txt"
                  className="hidden"
                  id="file-upload"
                  required
                />
                <label
                  htmlFor="file-upload"
                  className="flex items-center justify-center gap-3 p-8 border-2 border-dashed border-slate-700 rounded-xl hover:border-slate-600 hover:bg-slate-800/50 cursor-pointer transition-all"
                >
                  {file ? (
                    <>
                      <File className="w-8 h-8 text-green-500" />
                      <div className="text-left">
                        <p className="text-white font-medium">{file.name}</p>
                        <p className="text-slate-400 text-sm">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-slate-400" />
                      <div className="text-center">
                        <p className="text-white font-medium">Click to upload file</p>
                        <p className="text-slate-400 text-sm">PDF, DOC, DOCX, TXT</p>
                      </div>
                    </>
                  )}
                </label>
              </div>
            </div>

            {/* Title */}
            <div>
              <Label htmlFor="title" className="text-white mb-2 block">
                Protocol Title *
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Adult Cardiac Arrest Protocol"
                className="bg-slate-800 border-slate-700 text-white"
                required
              />
            </div>

            {/* Description */}
            <div>
              <Label htmlFor="description" className="text-white mb-2 block">
                Description (Optional)
              </Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of this protocol..."
                className="bg-slate-800 border-slate-700 text-white min-h-[100px]"
              />
            </div>

            {/* Tags */}
            <div>
              <Label htmlFor="tags" className="text-white mb-2 block">
                Tags (Optional)
              </Label>
              <Input
                id="tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="e.g., cardiac, adult, emergency (comma-separated)"
                className="bg-slate-800 border-slate-700 text-white"
              />
              <p className="text-slate-500 text-xs mt-1">Separate tags with commas for better searchability</p>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isUploading}
                className="flex-1 border-slate-700 text-white hover:bg-slate-800"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isUploading || !file}
                className="flex-1"
                style={{
                  backgroundColor: type === 'EMS' ? '#dc2626' : '#ea580c',
                  color: 'white'
                }}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5 mr-2" />
                    Upload Protocol
                  </>
                )}
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}