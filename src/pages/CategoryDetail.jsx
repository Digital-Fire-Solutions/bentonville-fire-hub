import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, Upload, Trash2, Download, File, AlertCircle, CheckCircle, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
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

export default function CategoryDetail() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const categoryId = location.state?.categoryId;

  const [showAddAttachment, setShowAddAttachment] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [attachmentForm, setAttachmentForm] = useState({
    file_type: 'other',
    description: ''
  });

  const { data: category } = useQuery({
    queryKey: ['category-detail', categoryId],
    queryFn: () => base44.entities.CheckCategory.filter({ id: categoryId }),
    enabled: !!categoryId
  });

  const { data: station } = useQuery({
    queryKey: ['station-detail', category?.[0]?.station_id],
    queryFn: () => base44.entities.Station.filter({ id: category[0].station_id }),
    enabled: !!category?.[0]?.station_id
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['category-alerts', categoryId],
    queryFn: () => base44.entities.ChecklistAlert.filter({ item_id: categoryId }),
    enabled: !!categoryId
  });

  const { data: attachments = [] } = useQuery({
    queryKey: ['category-attachments', categoryId],
    queryFn: () => base44.entities.ApparatusAttachment.filter({ apparatus_id: categoryId }),
    enabled: !!categoryId
  });

  const { data: history = [] } = useQuery({
    queryKey: ['category-history', categoryId],
    queryFn: () => base44.entities.CheckCategoryHistory.filter({ category_id: categoryId }, '-created_date'),
    enabled: !!categoryId
  });

  const uploadAttachmentMutation = useMutation({
    mutationFn: async (file) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const user = await base44.auth.me();
      
      return base44.entities.ApparatusAttachment.create({
        apparatus_id: categoryId,
        apparatus_name: category[0]?.name || '',
        file_name: file.name,
        file_url,
        file_type: attachmentForm.file_type,
        description: attachmentForm.description,
        uploaded_by: user.email,
        uploaded_by_name: user.full_name
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['category-attachments']);
      setShowAddAttachment(false);
      setSelectedFile(null);
      setAttachmentForm({ file_type: 'other', description: '' });
      toast.success('Attachment uploaded');
    }
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (id) => base44.entities.ApparatusAttachment.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['category-attachments']);
      toast.success('Attachment deleted');
    }
  });

  const resolveAlertMutation = useMutation({
    mutationFn: (id) => base44.entities.ChecklistAlert.update(id, { resolution_status: 'resolved' }),
    onSuccess: () => {
      queryClient.invalidateQueries(['category-alerts']);
      toast.success('Alert resolved');
    }
  });

  const handleUpload = () => {
    if (!selectedFile) {
      toast.error('Please select a file');
      return;
    }
    uploadAttachmentMutation.mutate(selectedFile);
  };

  if (!categoryId || !category?.[0]) {
    return (
      <PageContainer>
        <ContentContainer>
          <div className="text-center text-white py-12">
            <p>Category not found</p>
            <Button onClick={() => navigate(-1)} className="mt-4">Go Back</Button>
          </div>
        </ContentContainer>
      </PageContainer>
    );
  }

  const cat = category[0];
  const stationData = station?.[0];

  return (
    <PageContainer>
      <PageHeader
        title={cat.name}
        subtitle={stationData ? `Station ${stationData.number}` : 'Unit Details'}
        icon={Truck}
        iconColor="bg-gradient-to-br from-blue-500 to-cyan-600"
        iconGlow="bg-blue-500/40"
      />

      <ContentContainer maxWidth="4xl">
        <div className="space-y-6">
          <Tabs defaultValue="details" className="space-y-4">
            <TabsList className="bg-slate-900/40 p-1">
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
              <TabsTrigger value="alerts">
                Alerts
                {alerts.some(a => a.resolution_status !== 'resolved') && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-red-500 text-white text-xs">
                    {alerts.filter(a => a.resolution_status !== 'resolved').length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="attachments">Documents</TabsTrigger>
            </TabsList>

            <TabsContent value="details">
              <GlassCard className="p-6 space-y-4">
                <h2 className="text-2xl font-bold text-white mb-4">Unit Information</h2>
                
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-slate-400">Unit Name</Label>
                    <p className="text-white text-lg font-semibold mt-1">{cat.name}</p>
                  </div>
                  <div>
                    <Label className="text-slate-400">Station</Label>
                    <p className="text-white text-lg font-semibold mt-1">Station {stationData?.number}</p>
                  </div>
                  <div>
                    <Label className="text-slate-400">Current Status</Label>
                    <div className="mt-1">
                      <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
                        cat.current_status === 'In Service' ? 'bg-green-500/20 text-green-300' :
                        cat.current_status === 'Repairing' ? 'bg-amber-500/20 text-amber-300' :
                        'bg-red-500/20 text-red-300'
                      }`}>
                        {cat.current_status || 'In Service'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <Label className="text-slate-400">Check Frequency</Label>
                    <p className="text-white text-lg font-semibold mt-1 capitalize">{cat.check_frequency || 'Daily'}</p>
                  </div>
                </div>
              </GlassCard>
            </TabsContent>

            <TabsContent value="history">
             <GlassCard className="p-6 space-y-4">
               <h2 className="text-2xl font-bold text-white mb-4">Status History & Move Reasons</h2>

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
            </TabsContent>

            <TabsContent value="alerts">
              <GlassCard className="p-6 space-y-4">
                <h2 className="text-2xl font-bold text-white mb-4">Alerts & Issues</h2>
                
                {alerts.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-50 text-green-400" />
                    <p>No alerts for this unit</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {alerts.map(alert => (
                      <div key={alert.id} className={`p-4 rounded-lg border ${
                        alert.resolution_status === 'resolved' ? 'bg-slate-700/20 border-slate-600/30' : 'bg-red-500/10 border-red-500/30'
                      }`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              {alert.resolution_status === 'resolved' ? (
                                <CheckCircle className="w-5 h-5 text-green-400" />
                              ) : (
                                <AlertCircle className="w-5 h-5 text-red-400" />
                              )}
                              <span className="font-semibold text-white capitalize">{alert.status}</span>
                              <span className={`text-xs px-2 py-0.5 rounded ${
                                alert.resolution_status === 'pending' ? 'bg-red-500/20 text-red-300' :
                                alert.resolution_status === 'in_progress' ? 'bg-amber-500/20 text-amber-300' :
                                'bg-green-500/20 text-green-300'
                              }`}>
                                {alert.resolution_status}
                              </span>
                            </div>
                            <p className="text-slate-300 text-sm">{alert.notes}</p>
                            <div className="text-xs text-slate-500 mt-2">
                              <div>Reported by: {alert.checked_by_name} on {format(new Date(alert.created_date), 'MMM d, yyyy h:mm a')}</div>
                              {alert.assigned_to && <div>Assigned to: {alert.assigned_to}</div>}
                            </div>
                            {alert.resolution_notes && (
                              <div className="mt-3 p-3 bg-slate-800/50 rounded">
                                <p className="text-xs text-slate-300"><strong>Resolution:</strong> {alert.resolution_notes}</p>
                              </div>
                            )}
                          </div>
                          {alert.resolution_status !== 'resolved' && (
                            <Button
                              size="sm"
                              onClick={() => resolveAlertMutation.mutate(alert.id)}
                              className="bg-green-600 hover:bg-green-700 ml-4"
                            >
                              Resolve
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </TabsContent>

            <TabsContent value="attachments">
              <GlassCard className="p-6 space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-bold text-white">Documents & Attachments</h2>
                  <Button onClick={() => setShowAddAttachment(true)} className="bg-blue-600 hover:bg-blue-700">
                    <Upload className="w-4 h-4 mr-2" />
                    Add Document
                  </Button>
                </div>

                {attachments.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <File className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No documents attached</p>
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
                                  Added by {attachment.uploaded_by_name} on {format(new Date(attachment.created_date), 'MMM d, yyyy')}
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
                              if (confirm('Delete this document?')) {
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
            </TabsContent>
          </Tabs>
        </div>
      </ContentContainer>

      <Dialog open={showAddAttachment} onOpenChange={setShowAddAttachment}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Document</DialogTitle>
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
              <Label className="text-slate-300">Document Type</Label>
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
              {uploadAttachmentMutation.isPending ? 'Uploading...' : 'Upload Document'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}