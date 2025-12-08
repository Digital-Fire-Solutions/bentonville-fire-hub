import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, AlertTriangle, CheckCircle2, XCircle, FileText, Download, Upload, X, Image as ImageIcon, CheckSquare, History, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import PageHeader from '../layout/PageHeader';
import PageContainer from '../layout/PageContainer';
import ContentContainer from '../layout/ContentContainer';
import GlassCard from '../ui/GlassCard';
import { createPageUrl } from '@/utils';

export default function ChecklistCategory({ category, sections, items, currentUser, userShift, onBack }) {
  const [selectedSection, setSelectedSection] = useState(null);
  const [checkStates, setCheckStates] = useState({});
  const [notes, setNotes] = useState({});
  const [attachments, setAttachments] = useState({});
  const [uploadingFiles, setUploadingFiles] = useState({});
  const [showNotesDialog, setShowNotesDialog] = useState(null);
  const queryClient = useQueryClient();

  const submitMutation = useMutation({
    mutationFn: async (data) => {
      const logs = [];
      for (const [itemId, status] of Object.entries(data.checks)) {
        const log = await base44.entities.ChecklistLog.create({
          section_id: data.section_id,
          item_id: itemId,
          checked_by_email: currentUser.email,
          checked_by_name: currentUser.full_name,
          status,
          notes: data.notes[itemId] || '',
          alert_sent: status !== 'pass',
          shift: userShift || 'Unknown',
          file_urls: data.attachments[itemId] || []
        });
        logs.push(log);

        // Create alert and send notification if not passing
        if (status !== 'pass') {
          const item = items.find(i => i.id === itemId);
          await base44.entities.ChecklistAlert.create({
            log_id: log.id,
            section_id: data.section_id,
            section_name: selectedSection?.name || category,
            item_id: itemId,
            item_name: item?.name || '',
            checked_by_email: currentUser.email,
            checked_by_name: currentUser.full_name,
            status,
            notes: data.notes[itemId] || '',
            shift: userShift || 'Unknown'
          });
          
          await base44.functions.invoke('sendEmailNotifications', {
            type: 'system',
            title: `Checklist Alert: ${category}`,
            message: `${currentUser.full_name} reported an issue with "${item?.name}" in ${selectedSection?.name}. Status: ${status}`,
            priority: 'urgent'
          });
        }
      }
      return logs;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-logs']);
      toast.success('Checklist submitted successfully');
      setCheckStates({});
      setNotes({});
      setAttachments({});
      setSelectedSection(null);
    }
  });

  const handleStatusChange = (itemId, status) => {
    setCheckStates(prev => ({ ...prev, [itemId]: status }));
    if (status !== 'pass') {
      setShowNotesDialog(itemId);
    }
  };

  const handleFileUpload = async (itemId, files) => {
    if (!files || files.length === 0) return;
    
    setUploadingFiles(prev => ({ ...prev, [itemId]: true }));
    const uploadedUrls = [];
    
    try {
      for (const file of Array.from(files)) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        uploadedUrls.push(file_url);
      }
      
      setAttachments(prev => ({
        ...prev,
        [itemId]: [...(prev[itemId] || []), ...uploadedUrls]
      }));
      toast.success(`${files.length} file(s) uploaded`);
    } catch (error) {
      toast.error('Failed to upload files');
    } finally {
      setUploadingFiles(prev => ({ ...prev, [itemId]: false }));
    }
  };

  const removeAttachment = (itemId, urlToRemove) => {
    setAttachments(prev => ({
      ...prev,
      [itemId]: (prev[itemId] || []).filter(url => url !== urlToRemove)
    }));
  };

  const handleSubmit = () => {
    const sectionItems = items.filter(i => i.section_id === selectedSection.id);
    const allChecked = sectionItems.every(item => checkStates[item.id]);
    
    if (!allChecked) {
      toast.error('Please check all items before submitting');
      return;
    }

    submitMutation.mutate({
      section_id: selectedSection.id,
      checks: checkStates,
      notes,
      attachments
    });
  };

  if (selectedSection) {
    const sectionItems = items.filter(i => i.section_id === selectedSection.id);
    const [viewMode, setViewMode] = useState('inspection'); // 'inspection' or 'history'
    const [selectedItemForHistory, setSelectedItemForHistory] = useState(null);

    const { data: itemHistory = [] } = useQuery({
      queryKey: ['item-history', selectedItemForHistory?.id],
      queryFn: async () => {
        if (!selectedItemForHistory) return [];
        const logs = await base44.entities.ChecklistLog.filter({ item_id: selectedItemForHistory.id }, '-created_date', 100);
        return logs;
      },
      enabled: !!selectedItemForHistory
    });

    const { data: itemAlerts = [] } = useQuery({
      queryKey: ['item-alerts', selectedItemForHistory?.id],
      queryFn: async () => {
        if (!selectedItemForHistory) return [];
        const alerts = await base44.entities.ChecklistAlert.filter({ item_id: selectedItemForHistory.id }, '-created_date', 50);
        return alerts;
      },
      enabled: !!selectedItemForHistory
    });

    if (selectedItemForHistory) {
      return (
        <PageContainer>
          <PageHeader
            title={selectedItemForHistory.name}
            subtitle="Inspection History"
            icon={CheckSquare}
            iconColor="bg-gradient-to-br from-blue-500 to-indigo-600"
            iconGlow="bg-blue-500/40"
            showBack={true}
            backUrl={createPageUrl('DepartmentChecks')}
            rightContent={
              <Button onClick={() => setSelectedItemForHistory(null)} variant="outline" className="border-white/10">
                Back to Checklist
              </Button>
            }
          />

          <ContentContainer maxWidth="4xl">
            <div className="space-y-4">
              <GlassCard className="p-6">
                <h3 className="text-lg font-bold text-white mb-4">Inspection Logs</h3>
                <div className="space-y-3">
                  {itemHistory.length === 0 ? (
                    <p className="text-slate-400 text-center py-4">No history available</p>
                  ) : (
                    itemHistory.map(log => (
                      <div key={log.id} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                        <div className="flex items-center justify-between mb-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            log.status === 'pass' ? 'bg-green-500/20 text-green-400' :
                            log.status === 'fail' ? 'bg-red-500/20 text-red-400' :
                            'bg-amber-500/20 text-amber-400'
                          }`}>
                            {log.status.toUpperCase()}
                          </span>
                          <span className="text-sm text-slate-400">
                            {format(new Date(log.created_date), 'MMM d, yyyy h:mm a')}
                          </span>
                        </div>
                        <p className="text-slate-300 text-sm">Checked by: {log.checked_by_name}</p>
                        {log.shift && <p className="text-slate-400 text-xs">Shift: {log.shift}</p>}
                        {log.notes && (
                          <p className="text-slate-300 text-sm mt-2 bg-slate-700/50 rounded p-2">{log.notes}</p>
                        )}
                        {log.file_urls && log.file_urls.length > 0 && (
                          <div className="flex gap-2 mt-2">
                            {log.file_urls.map((url, idx) => (
                              <a key={idx} href={url} target="_blank" rel="noopener noreferrer">
                                <img src={url} alt="attachment" className="w-16 h-16 object-cover rounded border border-white/10" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </GlassCard>

              <GlassCard className="p-6">
                <h3 className="text-lg font-bold text-white mb-4">Associated Alerts</h3>
                <div className="space-y-3">
                  {itemAlerts.length === 0 ? (
                    <p className="text-slate-400 text-center py-4">No alerts for this item</p>
                  ) : (
                    itemAlerts.map(alert => (
                      <div key={alert.id} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                        <div className="flex items-center justify-between mb-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            alert.resolution_status === 'pending' ? 'bg-red-500/20 text-red-400' :
                            alert.resolution_status === 'in_progress' ? 'bg-blue-500/20 text-blue-400' :
                            'bg-green-500/20 text-green-400'
                          }`}>
                            {alert.resolution_status.replace('_', ' ').toUpperCase()}
                          </span>
                          <span className="text-sm text-slate-400">
                            {format(new Date(alert.created_date), 'MMM d, yyyy')}
                          </span>
                        </div>
                        <p className="text-slate-300 text-sm">Reported by: {alert.checked_by_name}</p>
                        {alert.notes && (
                          <p className="text-slate-300 text-sm mt-2">{alert.notes}</p>
                        )}
                        {alert.resolution_notes && (
                          <div className="mt-2 pt-2 border-t border-slate-700">
                            <p className="text-xs text-slate-400 mb-1">Resolution Notes:</p>
                            <p className="text-slate-300 text-sm">{alert.resolution_notes}</p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </GlassCard>
            </div>
          </ContentContainer>
        </PageContainer>
      );
    }

    return (
      <PageContainer>
        <PageHeader
          title={selectedSection.name}
          subtitle={`${category} Checklist`}
          icon={CheckSquare}
          iconColor="bg-gradient-to-br from-blue-500 to-indigo-600"
          iconGlow="bg-blue-500/40"
          showBack={true}
          backUrl={createPageUrl('DepartmentChecks')}
          rightContent={
            <Button onClick={() => setSelectedSection(null)} variant="outline" className="border-white/10">
              Back to Sections
            </Button>
          }
        />

        <ContentContainer maxWidth="3xl">
          <div className="space-y-4">
            {sectionItems.map(item => {
              const status = checkStates[item.id];
              return (
                <GlassCard key={item.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <h4 className="text-white font-medium">{item.name}</h4>
                      {item.description && (
                        <p className="text-slate-400 text-sm mt-1">{item.description}</p>
                      )}
                      {notes[item.id] && (
                        <div className="text-amber-400 text-sm mt-2 bg-amber-500/10 rounded p-2 border border-amber-500/20">
                          <strong>Note:</strong> {notes[item.id]}
                        </div>
                      )}
                      {attachments[item.id] && attachments[item.id].length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {attachments[item.id].map((url, idx) => (
                            <div key={idx} className="relative group">
                              {url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                                <img src={url} alt="attachment" className="w-16 h-16 object-cover rounded border border-white/10" />
                              ) : (
                                <div className="w-16 h-16 bg-slate-700 rounded border border-white/10 flex items-center justify-center">
                                  <FileText className="w-6 h-6 text-slate-400" />
                                </div>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeAttachment(item.id, url);
                                }}
                                className="absolute -top-2 -right-2 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <X className="w-3 h-3 text-white" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleStatusChange(item.id, 'pass')}
                          className={status === 'pass' ? 'bg-green-600 hover:bg-green-700' : 'bg-slate-700 hover:bg-slate-600'}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleStatusChange(item.id, 'needs_attention')}
                          className={status === 'needs_attention' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-700 hover:bg-slate-600'}
                        >
                          <AlertTriangle className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleStatusChange(item.id, 'fail')}
                          className={status === 'fail' ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-700 hover:bg-slate-600'}
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      </div>
                      <label className="relative cursor-pointer">
                        <Input
                          type="file"
                          multiple
                          accept="image/*,.pdf"
                          onChange={(e) => handleFileUpload(item.id, e.target.files)}
                          className="hidden"
                          disabled={uploadingFiles[item.id]}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full border-white/10"
                          disabled={uploadingFiles[item.id]}
                          type="button"
                        >
                          {uploadingFiles[item.id] ? (
                            <>Uploading...</>
                          ) : (
                            <>
                              <Upload className="w-4 h-4 mr-1" />
                              Attach
                            </>
                          )}
                        </Button>
                      </label>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full border-blue-500/30"
                        onClick={() => setSelectedItemForHistory(item)}
                      >
                        <History className="w-4 h-4 mr-1" />
                        History
                      </Button>
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>

          <div className="mt-6">
            <Button
              onClick={handleSubmit}
              disabled={submitMutation.isPending}
              className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500"
            >
              Submit Checklist
            </Button>
          </div>
        </ContentContainer>

        <Dialog open={showNotesDialog !== null} onOpenChange={() => setShowNotesDialog(null)}>
          <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
            <DialogHeader>
              <DialogTitle>Add Notes & Documentation</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Describe the issue</label>
                <Textarea
                  value={notes[showNotesDialog] || ''}
                  onChange={(e) => setNotes(prev => ({ ...prev, [showNotesDialog]: e.target.value }))}
                  placeholder="Provide detailed notes about what was found..."
                  className="bg-slate-800 border-slate-700 min-h-[120px]"
                />
              </div>
              <div>
                <label className="text-sm text-slate-400 mb-2 block">Attachments (optional)</label>
                <label className="relative cursor-pointer block">
                  <Input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    onChange={(e) => handleFileUpload(showNotesDialog, e.target.files)}
                    className="hidden"
                    disabled={uploadingFiles[showNotesDialog]}
                  />
                  <div className="border-2 border-dashed border-slate-700 rounded-lg p-6 text-center hover:border-slate-600 transition-colors">
                    {uploadingFiles[showNotesDialog] ? (
                      <div className="text-slate-400">Uploading files...</div>
                    ) : (
                      <>
                        <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <div className="text-slate-400 text-sm">Click to upload photos or documents</div>
                        <div className="text-slate-500 text-xs mt-1">Images and PDFs accepted</div>
                      </>
                    )}
                  </div>
                </label>
                {attachments[showNotesDialog] && attachments[showNotesDialog].length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {attachments[showNotesDialog].map((url, idx) => (
                      <div key={idx} className="relative group">
                        {url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                          <img src={url} alt="attachment" className="w-20 h-20 object-cover rounded border border-white/10" />
                        ) : (
                          <div className="w-20 h-20 bg-slate-700 rounded border border-white/10 flex flex-col items-center justify-center">
                            <FileText className="w-6 h-6 text-slate-400" />
                            <span className="text-xs text-slate-500 mt-1">PDF</span>
                          </div>
                        )}
                        <button
                          onClick={() => removeAttachment(showNotesDialog, url)}
                          className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <Button onClick={() => setShowNotesDialog(null)} className="w-full bg-gradient-to-r from-blue-500 to-indigo-600">
              Done
            </Button>
          </DialogContent>
        </Dialog>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={category}
        subtitle="Select a section to begin inspection"
        icon={CheckSquare}
        iconColor="bg-gradient-to-br from-blue-500 to-indigo-600"
        iconGlow="bg-blue-500/40"
        showBack={true}
        backUrl={createPageUrl('DepartmentChecks')}
        rightContent={
          <Button onClick={onBack} variant="outline" className="border-white/10">
            Back to Categories
          </Button>
        }
      />

      <ContentContainer maxWidth="4xl">
        <div className="grid md:grid-cols-2 gap-5">
          {sections.map((section, idx) => {
            const sectionItems = items.filter(i => i.section_id === section.id);
            return (
              <div
                key={section.id}
                className="cursor-pointer group"
                onClick={() => setSelectedSection(section)}
              >
                <GlassCard className="hover:border-white/30 transition-all h-full hover:scale-[1.02]">
                  <div className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-white mb-2 group-hover:text-blue-300 transition-colors">
                          {section.name}
                        </h3>
                        <div className="flex items-center gap-3 text-sm">
                          <span className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            {sectionItems.length} items
                          </span>
                        </div>
                      </div>
                      <ChevronLeft className="w-5 h-5 text-slate-400 rotate-180 group-hover:text-white group-hover:translate-x-1 transition-all" />
                    </div>
                    
                    {/* Preview first 3 items */}
                    <div className="space-y-2 mt-4 pt-4 border-t border-slate-700/50">
                      {sectionItems.slice(0, 3).map((item) => (
                        <div key={item.id} className="flex items-center gap-2 text-sm text-slate-400">
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-600" />
                          <span className="truncate">{item.name}</span>
                        </div>
                      ))}
                      {sectionItems.length > 3 && (
                        <p className="text-xs text-slate-500 mt-2">+{sectionItems.length - 3} more items</p>
                      )}
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-slate-700/50">
                      <div className="text-xs text-slate-500 uppercase tracking-wider font-medium">
                        Click to start inspection
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </div>
            );
          })}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}