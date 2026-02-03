import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, AlertTriangle, CheckCircle2, XCircle, FileText, Download, Upload, X, Image as ImageIcon, CheckSquare, History, Clock, CheckCheck, PenTool } from 'lucide-react';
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
import SignatureModal from './SignatureModal';
import { useOnlineStatus } from '../offline/useOnlineStatus';
import { useOfflineStorage } from '../offline/useOfflineStorage';
import { useSyncService } from '../offline/useSyncService';
import OfflineIndicator from '../offline/OfflineIndicator';

export default function ChecklistCategory({ category, sections, items, currentUser, userShift, onBack }) {
  const [selectedSection, setSelectedSection] = useState(null);
  const [checkStates, setCheckStates] = useState({});
  const [notes, setNotes] = useState({});
  const [attachments, setAttachments] = useState({});
  const [uploadingFiles, setUploadingFiles] = useState({});
  const [showNotesDialog, setShowNotesDialog] = useState(null);
  const [viewMode, setViewMode] = useState('inspection');
  const [selectedItemForHistory, setSelectedItemForHistory] = useState(null);
  const [currentRunId, setCurrentRunId] = useState(null);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [runNotes, setRunNotes] = useState('');
  const queryClient = useQueryClient();
  
  const isOnline = useOnlineStatus();
  const offlineStorage = useOfflineStorage();
  const { syncData, isSyncing } = useSyncService(offlineStorage, isOnline);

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

  const submitMutation = useMutation({
    onMutate: async (data) => {
      // Optimistic update - immediately update UI
      await queryClient.cancelQueries({ queryKey: ['checklist-logs'] });
      const previousLogs = queryClient.getQueryData(['checklist-logs']);
      
      // Create optimistic log entries
      const optimisticLogs = Object.entries(data.checks).map(([itemId, status]) => ({
        id: `temp-${Date.now()}-${itemId}`,
        item_id: itemId,
        status,
        checked_by_name: currentUser.full_name,
        created_date: new Date().toISOString(),
        notes: data.notes[itemId] || ''
      }));
      
      queryClient.setQueryData(['checklist-logs'], old => [...(old || []), ...optimisticLogs]);
      
      return { previousLogs };
    },
    mutationFn: async (data) => {
      // Generate temporary ID for offline mode
      const tempRunId = currentRunId || `temp_${Date.now()}`;
      
      if (isOnline) {
        // Online: Submit directly
        let runId = currentRunId;
        if (!runId) {
          const run = await base44.entities.ChecklistRun.create({
            category,
            shift: userShift || 'Unknown',
            started_by_email: currentUser.email,
            started_by_name: currentUser.full_name,
            started_date: new Date().toISOString(),
            status: 'in_progress',
            total_items: items.filter(i => sections.some(s => s.id === i.section_id)).length,
            passed_items: 0,
            failed_items: 0,
            needs_attention_items: 0
          });
          runId = run.id;
          setCurrentRunId(runId);
        }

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
            file_urls: data.attachments[itemId] || [],
            run_id: runId
          });
          logs.push(log);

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
              shift: userShift || 'Unknown',
              run_id: runId
            });
            
            await base44.functions.invoke('sendEmailNotifications', {
              type: 'system',
              title: `Checklist Alert: ${category}`,
              message: `${currentUser.full_name} reported an issue with "${item?.name}" in ${selectedSection?.name}. Status: ${status}`,
              priority: 'urgent'
            });
          }
        }
        return { logs, runId };
      } else {
        // Offline: Queue for later
        if (!currentRunId) {
          await offlineStorage.saveToQueue('checklistRun', {
            category,
            shift: userShift || 'Unknown',
            started_by_email: currentUser.email,
            started_by_name: currentUser.full_name,
            started_date: new Date().toISOString(),
            status: 'in_progress',
            total_items: items.filter(i => sections.some(s => s.id === i.section_id)).length,
            passed_items: 0,
            failed_items: 0,
            needs_attention_items: 0
          });
          setCurrentRunId(tempRunId);
        }

        for (const [itemId, status] of Object.entries(data.checks)) {
          await offlineStorage.saveToQueue('checklistLog', {
            section_id: data.section_id,
            item_id: itemId,
            checked_by_email: currentUser.email,
            checked_by_name: currentUser.full_name,
            status,
            notes: data.notes[itemId] || '',
            alert_sent: status !== 'pass',
            shift: userShift || 'Unknown',
            file_urls: data.attachments[itemId] || [],
            run_id: tempRunId
          });

          if (status !== 'pass') {
            const item = items.find(i => i.id === itemId);
            await offlineStorage.saveToQueue('checklistAlert', {
              log_id: `temp_${Date.now()}`,
              section_id: data.section_id,
              section_name: selectedSection?.name || category,
              item_id: itemId,
              item_name: item?.name || '',
              checked_by_email: currentUser.email,
              checked_by_name: currentUser.full_name,
              status,
              notes: data.notes[itemId] || '',
              shift: userShift || 'Unknown',
              run_id: tempRunId
            });
          }
        }
        return { logs: [], runId: tempRunId };
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-logs']);
      queryClient.invalidateQueries(['checklist-runs']);
      toast.success(isOnline ? 'Section submitted successfully' : 'Saved offline - will sync when online');
      setCheckStates({});
      setNotes({});
      setAttachments({});
      setSelectedSection(null);
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousLogs) {
        queryClient.setQueryData(['checklist-logs'], context.previousLogs);
      }
      toast.error('Failed to submit - changes reverted');
    }
  });

  const completeMutation = useMutation({
    mutationFn: async ({ runId, signature }) => {
      const allLogs = await base44.entities.ChecklistLog.filter({ run_id: runId });
      const stats = {
        passed: allLogs.filter(l => l.status === 'pass').length,
        failed: allLogs.filter(l => l.status === 'fail').length,
        needs_attention: allLogs.filter(l => l.status === 'needs_attention').length
      };

      await base44.entities.ChecklistRun.update(runId, {
        status: 'completed',
        completed_date: new Date().toISOString(),
        approved_by_email: currentUser.email,
        approved_by_name: currentUser.full_name,
        approved_date: new Date().toISOString(),
        signature_data: signature,
        passed_items: stats.passed,
        failed_items: stats.failed,
        needs_attention_items: stats.needs_attention,
        notes: runNotes
      });

      return runId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['checklist-runs']);
      toast.success('Inspection run completed and approved!');
      setCurrentRunId(null);
      setShowCompleteDialog(false);
      setRunNotes('');
      onBack();
    }
  });

  const handleCompleteRun = (signature) => {
    if (!currentRunId) {
      toast.error('No active inspection run');
      return;
    }
    completeMutation.mutate({ runId: currentRunId, signature });
  };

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
            onBackClick={() => setSelectedItemForHistory(null)}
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
                            {log.created_date ? format(new Date(log.created_date), 'MMM d, yyyy h:mm a') : 'N/A'}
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
                            {alert.created_date ? format(new Date(alert.created_date), 'MMM d, yyyy') : 'N/A'}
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
          onBackClick={() => setSelectedSection(null)}
        />

        <ContentContainer maxWidth="3xl">
          <div className="space-y-4">
            {sectionItems.map(item => {
              const status = checkStates[item.id];
              return (
                <GlassCard key={item.id}>
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                    <div className="flex-1">
                      <h4 className="text-white font-medium text-sm sm:text-base">{item.name}</h4>
                      {item.description && (
                        <p className="text-slate-400 text-xs sm:text-sm mt-1">{item.description}</p>
                      )}
                      {notes[item.id] && (
                        <div className="text-amber-400 text-xs sm:text-sm mt-2 bg-amber-500/10 rounded p-2 border border-amber-500/20">
                          <strong>Note:</strong> {notes[item.id]}
                        </div>
                      )}
                      {attachments[item.id] && attachments[item.id].length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {attachments[item.id].map((url, idx) => (
                            <div key={idx} className="relative group">
                              {url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                                <img src={url} alt="attachment" className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded border border-white/10" />
                              ) : (
                                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-slate-700 rounded border border-white/10 flex items-center justify-center">
                                  <FileText className="w-4 h-4 sm:w-6 sm:h-6 text-slate-400" />
                                </div>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeAttachment(item.id, url);
                                }}
                                className="absolute -top-1 -right-1 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <X className="w-3 h-3 text-white" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex sm:flex-col gap-2 w-full sm:w-auto">
                      <div className="flex gap-1.5 sm:gap-2 flex-1 sm:flex-none flex-wrap">
                        <Button
                          size="sm"
                          onClick={() => handleStatusChange(item.id, 'pass')}
                          className={`flex-1 sm:flex-none ${status === 'pass' ? 'bg-green-600 hover:bg-green-700' : 'bg-slate-700 hover:bg-slate-600'}`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleStatusChange(item.id, 'needs_attention')}
                          className={`flex-1 sm:flex-none ${status === 'needs_attention' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-700 hover:bg-slate-600'}`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleStatusChange(item.id, 'fail')}
                          className={`flex-1 sm:flex-none ${status === 'fail' ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-700 hover:bg-slate-600'}`}
                        >
                          <XCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </Button>
                        {item.barcode && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if ('BarcodeDetector' in window || navigator.mediaDevices) {
                                toast.info('Barcode: ' + item.barcode);
                              } else {
                                toast.info('Barcode: ' + item.barcode);
                              }
                            }}
                            className="flex-1 sm:flex-none border-blue-500/30 text-xs"
                          >
                            <span className="text-xs">📷</span>
                          </Button>
                        )}
                      </div>
                      <label className="relative cursor-pointer flex-1 sm:flex-none">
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
                          className="w-full border-white/10 text-xs"
                          disabled={uploadingFiles[item.id]}
                          type="button"
                        >
                          {uploadingFiles[item.id] ? (
                            <span className="text-xs">Uploading...</span>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5 sm:w-4 sm:h-4 sm:mr-1" />
                              <span className="hidden sm:inline">Attach</span>
                            </>
                          )}
                        </Button>
                      </label>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full sm:w-auto border-blue-500/30 text-xs"
                        onClick={() => setSelectedItemForHistory(item)}
                      >
                        <History className="w-3.5 h-3.5 sm:w-4 sm:h-4 sm:mr-1" />
                        <span className="hidden sm:inline">History</span>
                      </Button>
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>

          <div className="mt-6 flex gap-3">
            <Button
              onClick={() => {
                const newStates = {};
                sectionItems.forEach(item => {
                  if (!checkStates[item.id]) {
                    newStates[item.id] = 'pass';
                  }
                });
                setCheckStates(prev => ({ ...prev, ...newStates }));
                toast.success('All items marked as passed');
              }}
              variant="outline"
              className="flex-1 border-green-500/30 text-green-400"
            >
              <CheckCheck className="w-4 h-4 mr-2" />
              Check All Pass
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitMutation.isPending}
              className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500"
            >
              Submit Checklist
            </Button>
          </div>
        </ContentContainer>

        <Dialog open={showNotesDialog !== null} onOpenChange={() => setShowNotesDialog(null)}>
          <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-[95vw] sm:max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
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
      <OfflineIndicator 
        isOnline={isOnline} 
        pendingCount={offlineStorage.pendingCount} 
        onSync={syncData}
        isSyncing={isSyncing}
      />
      <PageHeader
        title={category}
        subtitle="Select a section to begin inspection"
        icon={CheckSquare}
        iconColor="bg-gradient-to-br from-blue-500 to-indigo-600"
        iconGlow="bg-blue-500/40"
        showBack={true}
        onBackClick={onBack}
        rightContent={
          currentRunId && (
            <Button
              onClick={() => setShowCompleteDialog(true)}
              className="bg-gradient-to-r from-green-500 to-emerald-600"
              size="sm"
            >
              <CheckCheck className="w-4 h-4 mr-2" />
              Complete & Approve
            </Button>
          )
        }
      />

      <ContentContainer maxWidth="4xl">
        {currentRunId && (
          <GlassCard className="mb-6 p-4 border-blue-500/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                <Clock className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-white font-semibold">Inspection Run In Progress</p>
                <p className="text-slate-400 text-sm">Complete all sections, then approve to finalize</p>
              </div>
            </div>
          </GlassCard>
        )}

        <div className="grid md:grid-cols-2 gap-5">
          {sections.map((section, idx) => {
            const sectionItems = items.filter(i => i.section_id === section.id);
            const sectionCompleted = sectionItems.every(item => checkStates[item.id]);
            
            return (
              <div
                key={section.id}
                className="cursor-pointer group"
                onClick={() => setSelectedSection(section)}
              >
                <GlassCard className={`hover:border-white/30 transition-all h-full hover:scale-[1.02] ${sectionCompleted ? 'border-green-500/30' : ''}`}>
                  <div className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="text-xl font-bold text-white group-hover:text-blue-300 transition-colors">
                            {section.name}
                          </h3>
                          {sectionCompleted && (
                            <CheckCircle2 className="w-5 h-5 text-green-400" />
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-sm">
                          <span className="px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            {sectionItems.length} items
                          </span>
                        </div>
                      </div>
                      <ChevronLeft className="w-5 h-5 text-slate-400 rotate-180 group-hover:text-white group-hover:translate-x-1 transition-all" />
                    </div>
                    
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
                        {sectionCompleted ? 'Click to review' : 'Click to start inspection'}
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </div>
            );
          })}
        </div>
      </ContentContainer>

      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-[95vw] sm:max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Complete Inspection Run</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-slate-400 mb-2 block">Overall Notes (Optional)</label>
              <Textarea
                value={runNotes}
                onChange={(e) => setRunNotes(e.target.value)}
                placeholder="Add any final notes for this inspection run..."
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <Button
              onClick={() => {
                setShowCompleteDialog(false);
                // Show signature modal
                const modal = document.createElement('div');
                document.body.appendChild(modal);
              }}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-600"
            >
              <PenTool className="w-4 h-4 mr-2" />
              Sign & Approve
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <SignatureModal
        open={showCompleteDialog && runNotes !== null}
        onClose={() => setShowCompleteDialog(false)}
        onSubmit={handleCompleteRun}
        approverName={currentUser?.full_name || ''}
      />
    </PageContainer>
  );
}