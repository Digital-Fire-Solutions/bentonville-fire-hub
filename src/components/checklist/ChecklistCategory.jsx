import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, AlertTriangle, CheckCircle2, XCircle, FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import PageHeader from '../layout/PageHeader';
import PageContainer from '../layout/PageContainer';
import ContentContainer from '../layout/ContentContainer';
import GlassCard from '../ui/GlassCard';

export default function ChecklistCategory({ category, sections, items, currentUser, userShift, onBack }) {
  const [selectedSection, setSelectedSection] = useState(null);
  const [checkStates, setCheckStates] = useState({});
  const [notes, setNotes] = useState({});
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
          shift: userShift || 'Unknown'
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
      setSelectedSection(null);
    }
  });

  const handleStatusChange = (itemId, status) => {
    setCheckStates(prev => ({ ...prev, [itemId]: status }));
    if (status !== 'pass') {
      setShowNotesDialog(itemId);
    }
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
      notes
    });
  };

  if (selectedSection) {
    const sectionItems = items.filter(i => i.section_id === selectedSection.id);

    return (
      <PageContainer>
        <PageHeader
          title={selectedSection.name}
          subtitle={`${category} Checklist`}
          icon={ChevronLeft}
          iconColor="bg-gradient-to-br from-slate-500 to-slate-700"
          iconGlow="bg-slate-500/40"
          onIconClick={onBack}
          rightContent={
            <Button onClick={() => setSelectedSection(null)} variant="outline" className="border-white/10">
              <ChevronLeft className="w-4 h-4 mr-2" />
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
                        <p className="text-amber-400 text-sm mt-2 italic">Note: {notes[item.id]}</p>
                      )}
                    </div>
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
          <DialogContent className="bg-slate-900 border-slate-700 text-white">
            <DialogHeader>
              <DialogTitle>Add Notes</DialogTitle>
            </DialogHeader>
            <Textarea
              value={notes[showNotesDialog] || ''}
              onChange={(e) => setNotes(prev => ({ ...prev, [showNotesDialog]: e.target.value }))}
              placeholder="Describe the issue..."
              className="bg-slate-800 border-slate-700 min-h-[100px]"
            />
            <Button onClick={() => setShowNotesDialog(null)}>Done</Button>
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
        icon={ChevronLeft}
        iconColor="bg-gradient-to-br from-slate-500 to-slate-700"
        iconGlow="bg-slate-500/40"
        onIconClick={onBack}
        rightContent={
          <Button onClick={onBack} variant="outline" className="border-white/10">
            <ChevronLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        }
      />

      <ContentContainer maxWidth="3xl">
        <div className="grid gap-4">
          {sections.map(section => {
            const sectionItems = items.filter(i => i.section_id === section.id);
            return (
              <GlassCard
                key={section.id}
                className="cursor-pointer hover:border-white/20 transition-all"
                onClick={() => setSelectedSection(section)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-semibold text-white">{section.name}</h3>
                    <p className="text-slate-400 text-sm mt-1">
                      {sectionItems.length} item{sectionItems.length !== 1 ? 's' : ''} to check
                    </p>
                  </div>
                  <ChevronLeft className="w-5 h-5 text-slate-400 rotate-180" />
                </div>
              </GlassCard>
            );
          })}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}