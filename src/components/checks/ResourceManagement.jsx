import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Plus, Upload, FileText, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { toast } from 'sonner';

export default function ResourceManagement({ station, currentUser }) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [selectedApparatus, setSelectedApparatus] = useState(null);
  const [apparatusName, setApparatusName] = useState('');
  const [notes, setNotes] = useState('');
  const [documentLabel, setDocumentLabel] = useState('');
  const queryClient = useQueryClient();

  const { data: apparatuses = [] } = useQuery({
    queryKey: ['apparatus-status', station.id],
    queryFn: () => base44.entities.ApparatusStatus.filter({ station_id: station.id })
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['apparatus-documents'],
    queryFn: () => base44.entities.ApparatusDocument.list('-upload_date', 500)
  });

  const createApparatusMutation = useMutation({
    mutationFn: (data) => base44.entities.ApparatusStatus.create({
      ...data,
      station_id: station.id,
      changed_by: currentUser.email,
      changed_date: new Date().toISOString()
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['apparatus-status']);
      toast.success('Apparatus added');
      setShowAddModal(false);
      setApparatusName('');
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status, notes }) => base44.entities.ApparatusStatus.update(id, {
      status,
      notes,
      changed_by: currentUser.email,
      changed_date: new Date().toISOString()
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['apparatus-status']);
      toast.success('Status updated');
      setShowNoteModal(false);
      setNotes('');
    }
  });

  const uploadDocMutation = useMutation({
    mutationFn: async ({ file, label, apparatusName }) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return base44.entities.ApparatusDocument.create({
        apparatus_name: apparatusName,
        file_url,
        file_name: file.name,
        label,
        uploaded_by: currentUser.email,
        upload_date: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['apparatus-documents']);
      toast.success('Document uploaded');
      setDocumentLabel('');
    }
  });

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const { draggableId, destination } = result;
    const apparatus = apparatuses.find(a => a.id === draggableId);
    const newStatus = destination.droppableId;

    if (apparatus.status !== newStatus) {
      setSelectedApparatus({ ...apparatus, newStatus });
      setShowNoteModal(true);
    }
  };

  const handleStatusUpdate = () => {
    if (!selectedApparatus) return;
    updateStatusMutation.mutate({
      id: selectedApparatus.id,
      status: selectedApparatus.newStatus,
      notes
    });
  };

  const getApparatusesByStatus = (status) => 
    apparatuses.filter(a => a.status === status);

  const statusConfig = {
    in_service: { label: 'In Service', color: 'from-green-500 to-emerald-600', border: 'border-green-500/50' },
    in_progress: { label: 'In Progress', color: 'from-amber-500 to-orange-600', border: 'border-amber-500/50' },
    out_of_service: { label: 'Out of Service', color: 'from-red-500 to-rose-600', border: 'border-red-500/50' }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() => setShowAddModal(true)}
          className="bg-gradient-to-r from-emerald-500 to-teal-600"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Apparatus
        </Button>
      </div>

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid lg:grid-cols-3 gap-4">
          {Object.entries(statusConfig).map(([status, config]) => (
            <Droppable key={status} droppableId={status}>
              {(provided, snapshot) => (
                <GlassCard className={`p-4 transition-all ${snapshot.isDraggingOver ? 'ring-2 ring-emerald-500' : ''}`}>
                  <div className={`bg-gradient-to-r ${config.color} rounded-lg p-3 mb-4`}>
                    <h3 className="font-bold text-white text-sm">{config.label}</h3>
                    <p className="text-xs text-white/80">{getApparatusesByStatus(status).length} units</p>
                  </div>

                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className="space-y-2 min-h-[200px]"
                  >
                    {getApparatusesByStatus(status).map((apparatus, index) => {
                      const apparatusDocs = documents.filter(d => d.apparatus_name === apparatus.apparatus_name);
                      return (
                        <Draggable key={apparatus.id} draggableId={apparatus.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`bg-slate-800/50 border ${config.border} rounded-lg p-3 transition-all ${
                                snapshot.isDragging ? 'shadow-lg ring-2 ring-emerald-500' : ''
                              }`}
                            >
                              <div className="font-semibold text-white text-sm mb-1">{apparatus.apparatus_name}</div>
                              {apparatus.notes && (
                                <p className="text-xs text-slate-400 mb-2">{apparatus.notes}</p>
                              )}
                              {apparatus.changed_date && (
                                <p className="text-xs text-slate-500">
                                  {format(new Date(apparatus.changed_date), 'MMM d, h:mm a')}
                                </p>
                              )}
                              
                              <div className="mt-2 pt-2 border-t border-slate-700/50">
                                <div className="flex items-center justify-between mb-2">
                                  <span className="text-xs text-slate-400">Documents ({apparatusDocs.length})</span>
                                  <label>
                                    <input
                                      type="file"
                                      accept="application/pdf,image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        if (e.target.files[0]) {
                                          const label = prompt('Document label:');
                                          if (label) {
                                            uploadDocMutation.mutate({
                                              file: e.target.files[0],
                                              label,
                                              apparatusName: apparatus.apparatus_name
                                            });
                                          }
                                        }
                                      }}
                                    />
                                    <Button size="sm" variant="outline" className="border-slate-600 text-slate-400 h-6 text-xs" asChild>
                                      <span>
                                        <Upload className="w-3 h-3 mr-1" />
                                        Add
                                      </span>
                                    </Button>
                                  </label>
                                </div>
                                {apparatusDocs.slice(0, 2).map(doc => (
                                  <a
                                    key={doc.id}
                                    href={doc.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-xs text-slate-400 hover:text-emerald-400 py-1"
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span className="truncate">{doc.label || doc.file_name}</span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                    {provided.placeholder}
                  </div>
                </GlassCard>
              )}
            </Droppable>
          ))}
        </div>
      </DragDropContext>

      {/* Add Apparatus Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white">
          <DialogHeader>
            <DialogTitle>Add Apparatus</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Apparatus Name</Label>
              <Input
                value={apparatusName}
                onChange={(e) => setApparatusName(e.target.value)}
                placeholder="e.g., Engine 1, Ladder 1"
                className="bg-slate-800/50 border-slate-700/50"
              />
            </div>
            <Button
              onClick={() => createApparatusMutation.mutate({ apparatus_name: apparatusName, status: 'in_service' })}
              disabled={!apparatusName}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              Add Apparatus
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Update Status Modal */}
      <Dialog open={showNoteModal} onOpenChange={setShowNoteModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white">
          <DialogHeader>
            <DialogTitle>Update Status</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Moving <strong>{selectedApparatus?.apparatus_name}</strong> to{' '}
              <strong>{statusConfig[selectedApparatus?.newStatus]?.label}</strong>
            </p>
            <div>
              <Label>Notes (optional)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reason for status change..."
                className="bg-slate-800/50 border-slate-700/50"
                rows={3}
              />
            </div>
            <Button
              onClick={handleStatusUpdate}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              Update Status
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}