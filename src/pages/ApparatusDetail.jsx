import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, Upload, Trash2, Download, File, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { toast } from 'sonner';

export default function ApparatusDetail() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const equipmentId = location.state?.equipmentId;

  const [showAddAttachment, setShowAddAttachment] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [attachmentForm, setAttachmentForm] = useState({
    file_type: 'other',
    description: ''
  });

  const { data: equipment } = useQuery({
    queryKey: ['equipment-detail', equipmentId],
    queryFn: () => base44.entities.EquipmentItem.filter({ id: equipmentId }),
    enabled: !!equipmentId
  });

  const { data: attachments = [] } = useQuery({
    queryKey: ['apparatus-attachments', equipmentId],
    queryFn: () => base44.entities.ApparatusAttachment.filter({ apparatus_id: equipmentId }),
    enabled: !!equipmentId
  });

  const { data: history = [] } = useQuery({
    queryKey: ['apparatus-history', equipmentId],
    queryFn: () => base44.entities.CheckCategoryHistory.filter({ category_id: equipmentId }, '-created_date'),
    enabled: !!equipmentId
  });

  const uploadAttachmentMutation = useMutation({
    mutationFn: async (file) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const user = await base44.auth.me();
      
      return base44.entities.ApparatusAttachment.create({
        apparatus_id: equipmentId,
        apparatus_name: equipment[0]?.name || '',
        file_name: file.name,
        file_url,
        file_type: attachmentForm.file_type,
        description: attachmentForm.description,
        uploaded_by: user.email,
        uploaded_by_name: user.full_name
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['apparatus-attachments']);
      setShowAddAttachment(false);
      setSelectedFile(null);
      setAttachmentForm({ file_type: 'other', description: '' });
      toast.success('Attachment uploaded');
    }
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (id) => base44.entities.ApparatusAttachment.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['apparatus-attachments']);
      toast.success('Attachment deleted');
    }
  });

  const handleUpload = () => {
    if (!selectedFile) {
      toast.error('Please select a file');
      return;
    }
    uploadAttachmentMutation.mutate(selectedFile);
  };

  if (!equipmentId || !equipment?.[0]) {
    return (
      <PageContainer>
        <ContentContainer>
          <div className="text-center text-white py-12">
            <p>Apparatus not found</p>
            <Button onClick={() => navigate(-1)} className="mt-4">Go Back</Button>
          </div>
        </ContentContainer>
      </PageContainer>
    );
  }

  const item = equipment[0];

  return (
    <PageContainer>
      <PageHeader
        title={item.name}
        subtitle={item.serial_number}
        icon={Truck}
        iconColor="bg-gradient-to-br from-blue-500 to-cyan-600"
        iconGlow="bg-blue-500/40"
        showBack={true}
        onBackClick={() => navigate(-1)}
      />

      <ContentContainer maxWidth="4xl">
        <div className="space-y-6">
          {/* Apparatus Details */}
          <GlassCard className="p-6 space-y-4">
            <h2 className="text-2xl font-bold text-white mb-4">Apparatus Information</h2>
            
            <div className="grid md:grid-cols-3 gap-6">
              <div>
                <Label className="text-slate-400">Name</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.name || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Serial Number</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.serial_number || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Equipment Type</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.equipment_type || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Manufacturer</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.manufacturer || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Model</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.model || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Condition</Label>
                <p className="text-white text-lg font-semibold mt-1 capitalize">{item.condition || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Current Status</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.current_status || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Location/Station</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.location || 'N/A'}</p>
              </div>
              <div>
                <Label className="text-slate-400">Last Inspected</Label>
                <p className="text-white text-lg font-semibold mt-1">{item.last_inspected ? format(new Date(item.last_inspected), 'MMM d, yyyy') : 'Never'}</p>
              </div>
              {item.purchase_date && (
                <div>
                  <Label className="text-slate-400">Purchase Date</Label>
                  <p className="text-white text-lg font-semibold mt-1">{format(new Date(item.purchase_date), 'MMM d, yyyy')}</p>
                </div>
              )}
              {item.purchase_cost && (
                <div>
                  <Label className="text-slate-400">Purchase Cost</Label>
                  <p className="text-white text-lg font-semibold mt-1">${item.purchase_cost.toLocaleString()}</p>
                </div>
              )}
              {item.warranty_expiration && (
                <div>
                  <Label className="text-slate-400">Warranty Expiration</Label>
                  <p className="text-white text-lg font-semibold mt-1">{format(new Date(item.warranty_expiration), 'MMM d, yyyy')}</p>
                </div>
              )}
              {item.next_maintenance_due && (
                <div>
                  <Label className="text-slate-400">Next Maintenance Due</Label>
                  <p className="text-white text-lg font-semibold mt-1">{format(new Date(item.next_maintenance_due), 'MMM d, yyyy')}</p>
                </div>
              )}
            </div>

            {item.notes && (
              <div className="pt-4 border-t border-slate-700">
                <Label className="text-slate-400">General Notes</Label>
                <p className="text-slate-300 mt-2">{item.notes}</p>
              </div>
            )}
          </GlassCard>

          {/* History & Status Change Notes */}
          <GlassCard className="p-6 space-y-4">
            <h2 className="text-2xl font-bold text-white mb-4">Status History & Notes</h2>
            
            {history.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <p>No status changes recorded yet</p>
              </div>
            ) : (
              <div className="space-y-4">
                {history.map(record => (
                  <div key={record.id} className="p-4 bg-slate-800/50 rounded-lg border border-slate-700/50">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-300 text-xs font-semibold">
                            {record.old_status}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-300 text-xs font-semibold">
                            {record.new_status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Changed by {record.changed_by_name} on {format(new Date(record.created_date), 'MMM d, yyyy h:mm a')}
                        </p>
                      </div>
                    </div>
                    {record.reason && (
                      <div className="mt-2 p-3 bg-slate-900/50 rounded border border-slate-700/30">
                        <p className="text-sm text-slate-300"><span className="font-semibold text-slate-200">Reason:</span> {record.reason}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Attachments Section */}
          <GlassCard className="p-6 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-white">Attachments & Documents</h2>
              <Button onClick={() => setShowAddAttachment(true)} className="bg-blue-600 hover:bg-blue-700">
                <Upload className="w-4 h-4 mr-2" />
                Add Attachment
              </Button>
            </div>

            {attachments.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <File className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No attachments yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {attachments.map(attachment => (
                  <div key={attachment.id} className="p-4 bg-slate-800/50 rounded-lg border border-slate-700/50 flex items-start justify-between hover:bg-slate-800/70 transition-colors">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <File className="w-5 h-5 text-blue-400 flex-shrink-0" />
                        <div className="min-w-0">
                          <a href={attachment.file_url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 font-medium truncate">
                            {attachment.file_name}
                          </a>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 capitalize">
                              {attachment.file_type.replace('_', ' ')}
                            </span>
                            <span className="text-xs text-slate-500">
                              Uploaded by {attachment.uploaded_by_name} on {format(new Date(attachment.created_date), 'MMM d, yyyy')}
                            </span>
                          </div>
                          {attachment.description && (
                            <p className="text-xs text-slate-400 mt-1">{attachment.description}</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 ml-3 flex-shrink-0">
                      <Button 
                        size="sm" 
                        variant="ghost"
                        onClick={() => window.open(attachment.file_url)}
                        className="text-blue-400 hover:text-blue-300"
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (confirm('Delete this attachment?')) {
                            deleteAttachmentMutation.mutate(attachment.id);
                          }
                        }}
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </ContentContainer>

      {/* Add Attachment Modal */}
      <Dialog open={showAddAttachment} onOpenChange={setShowAddAttachment}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Attachment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300">File</Label>
              <Input
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label className="text-slate-300">Attachment Type</Label>
              <Select value={attachmentForm.file_type} onValueChange={(v) => setAttachmentForm({ ...attachmentForm, file_type: v })}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="manual" className="text-white">User Manual</SelectItem>
                  <SelectItem value="inspection_report" className="text-white">Inspection Report</SelectItem>
                  <SelectItem value="maintenance_log" className="text-white">Maintenance Log</SelectItem>
                  <SelectItem value="parts_list" className="text-white">Parts List</SelectItem>
                  <SelectItem value="schematic" className="text-white">Schematic</SelectItem>
                  <SelectItem value="other" className="text-white">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300">Description (Optional)</Label>
              <Textarea
                value={attachmentForm.description}
                onChange={(e) => setAttachmentForm({ ...attachmentForm, description: e.target.value })}
                placeholder="What is this document for?"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
                rows={3}
              />
            </div>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || uploadAttachmentMutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {uploadAttachmentMutation.isPending ? 'Uploading...' : 'Upload Attachment'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}