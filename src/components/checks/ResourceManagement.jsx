import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Upload, FileText, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Label } from '../ui/label';
import { toast } from 'sonner';

export default function ResourceManagement({ stations, currentUser }) {
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusForm, setStatusForm] = useState({ notes: '', files: [] });
  const [draggedItem, setDraggedItem] = useState(null);
  const [targetStatus, setTargetStatus] = useState(null);
  const [uploadLabel, setUploadLabel] = useState('');

  const queryClient = useQueryClient();

  const { data: items = [] } = useQuery({
    queryKey: ['check-items-apparatus'],
    queryFn: async () => {
      const categories = await base44.entities.CheckCategory.filter({ name: 'Apparatus', is_active: true });
      if (categories.length === 0) return [];
      const categoryIds = categories.map(c => c.id);
      const allItems = await base44.entities.CheckItem.filter({ is_active: true });
      return allItems.filter(item => categoryIds.includes(item.category_id));
    },
    staleTime: 5 * 60 * 1000
  });

  const { data: statuses = [] } = useQuery({
    queryKey: ['resource-statuses'],
    queryFn: () => base44.entities.ResourceStatus.list('-changed_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['resource-documents'],
    queryFn: () => base44.entities.ResourceDocument.list('-created_date', 500),
    staleTime: 2 * 60 * 1000
  });

  const createStatusMutation = useMutation({
    mutationFn: (data) => base44.entities.ResourceStatus.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['resource-statuses']);
    }
  });

  const uploadDocumentMutation = useMutation({
    mutationFn: async ({ file, statusId, itemId, stationId }) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return base44.entities.ResourceDocument.create({
        resource_status_id: statusId,
        item_id: itemId,
        station_id: stationId,
        file_url,
        file_name: file.name,
        label: uploadLabel,
        uploaded_by: currentUser.full_name,
        uploaded_by_email: currentUser.email
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['resource-documents']);
    }
  });

  const handleDragEnd = (result) => {
    if (!result.destination) return;

    const sourceStatus = result.source.droppableId;
    const destStatus = result.destination.droppableId;

    if (sourceStatus === destStatus) return;

    const itemId = result.draggableId;
    const item = items.find(i => i.id === itemId);
    
    if (item) {
      setDraggedItem(item);
      setTargetStatus(destStatus);
      setShowStatusModal(true);
    }
  };

  const handleConfirmStatus = async () => {
    const newStatus = await createStatusMutation.mutateAsync({
      item_id: draggedItem.id,
      item_name: draggedItem.name,
      station_id: draggedItem.station_id,
      status: targetStatus,
      notes: statusForm.notes,
      changed_by: currentUser.full_name,
      changed_by_email: currentUser.email,
      changed_date: new Date().toISOString()
    });

    for (const file of statusForm.files) {
      await uploadDocumentMutation.mutateAsync({
        file,
        statusId: newStatus.id,
        itemId: draggedItem.id,
        stationId: draggedItem.station_id
      });
    }

    setShowStatusModal(false);
    setStatusForm({ notes: '', files: [] });
    setUploadLabel('');
    toast.success('Status updated');
  };

  const getLatestStatus = (itemId) => {
    const itemStatuses = statuses.filter(s => s.item_id === itemId);
    if (itemStatuses.length === 0) return 'in_service';
    return itemStatuses.sort((a, b) => new Date(b.changed_date) - new Date(a.changed_date))[0].status;
  };

  const getItemsByStatus = (status) => {
    return items.filter(item => getLatestStatus(item.id) === status);
  };

  const statusConfig = {
    in_service: { title: 'In Service', color: 'from-green-500 to-emerald-600', bg: 'bg-green-500/10', border: 'border-green-500/30' },
    in_progress: { title: 'In Progress', color: 'from-amber-500 to-orange-600', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
    out_of_service: { title: 'Out of Service', color: 'from-red-500 to-rose-600', bg: 'bg-red-500/10', border: 'border-red-500/30' }
  };

  return (
    <>
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {Object.entries(statusConfig).map(([status, config]) => {
            const statusItems = getItemsByStatus(status);

            return (
              <Droppable key={status} droppableId={status}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`space-y-3 sm:space-y-4 ${snapshot.isDraggingOver ? 'opacity-50' : ''}`}
                  >
                    <GlassCard className={`p-3 sm:p-4 bg-gradient-to-br ${config.color}`}>
                      <h3 className="text-base sm:text-xl font-bold text-white">{config.title}</h3>
                      <p className="text-white/80 text-xs sm:text-sm">{statusItems.length} unit{statusItems.length !== 1 ? 's' : ''}</p>
                    </GlassCard>

                    <div className="space-y-3">
                      {statusItems.map((item, index) => {
                        const itemStatuses = statuses.filter(s => s.item_id === item.id).sort((a, b) => new Date(b.changed_date) - new Date(a.changed_date));
                        const latestStatus = itemStatuses[0];
                        const itemDocs = documents.filter(d => d.item_id === item.id);
                        const station = stations.find(s => s.id === item.station_id);

                        return (
                          <Draggable key={item.id} draggableId={item.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`${snapshot.isDragging ? 'opacity-50' : ''}`}
                              >
                                <GlassCard className={`p-3 sm:p-4 cursor-move hover:scale-105 transition-transform ${config.bg} border ${config.border}`}>
                                  <div className="flex items-start justify-between mb-2 gap-2">
                                    <div className="flex-1 min-w-0">
                                      <h4 className="text-sm sm:text-base font-semibold text-white truncate">{item.name}</h4>
                                      <p className="text-xs text-slate-400">Station {station?.number}</p>
                                    </div>
                                    {itemDocs.length > 0 && (
                                      <div className="flex items-center gap-1 text-xs text-slate-400 flex-shrink-0">
                                        <FileText className="w-3 h-3" />
                                        {itemDocs.length}
                                      </div>
                                    )}
                                  </div>

                                  {latestStatus && (
                                    <div className="mt-3 pt-3 border-t border-white/10">
                                      <p className="text-xs text-slate-400 mb-1">
                                        <Calendar className="w-3 h-3 inline mr-1" />
                                        {format(new Date(latestStatus.changed_date), 'MMM d, h:mm a')}
                                      </p>
                                      {latestStatus.notes && (
                                        <p className="text-xs text-slate-300 mt-1 line-clamp-2">{latestStatus.notes}</p>
                                      )}
                                      <p className="text-xs text-slate-500 mt-1 truncate">by {latestStatus.changed_by}</p>
                                    </div>
                                  )}

                                  {itemDocs.length > 0 && (
                                    <div className="mt-2 space-y-1">
                                      {itemDocs.slice(0, 2).map(doc => (
                                        <a
                                          key={doc.id}
                                          href={doc.file_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="block text-xs text-blue-400 hover:text-blue-300 truncate"
                                        >
                                          📄 {doc.label}
                                        </a>
                                      ))}
                                      {itemDocs.length > 2 && (
                                        <p className="text-xs text-slate-500">+{itemDocs.length - 2} more</p>
                                      )}
                                    </div>
                                  )}
                                </GlassCard>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  </div>
                )}
              </Droppable>
            );
          })}
        </div>
      </DragDropContext>

      <Dialog open={showStatusModal} onOpenChange={setShowStatusModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle>Update Status: {draggedItem?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="text-sm">Moving to: {statusConfig[targetStatus]?.title}</Label>
            </div>

            <div>
              <Label className="text-sm">Notes</Label>
              <Textarea
                value={statusForm.notes}
                onChange={(e) => setStatusForm({ ...statusForm, notes: e.target.value })}
                placeholder="Reason for status change..."
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>

            <div>
              <Label className="text-sm">Attach Documents (optional)</Label>
              <Input
                type="file"
                multiple
                accept=".pdf,image/*"
                onChange={(e) => setStatusForm({ ...statusForm, files: Array.from(e.target.files) })}
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
              {statusForm.files.length > 0 && (
                <div className="mt-2">
                  <Label className="text-xs">Document Label</Label>
                  <Input
                    value={uploadLabel}
                    onChange={(e) => setUploadLabel(e.target.value)}
                    placeholder="e.g., Repair Invoice"
                    className="bg-slate-800/50 border-slate-700/50 mt-1"
                  />
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button onClick={handleConfirmStatus} className="flex-1 bg-gradient-to-r from-indigo-500 to-purple-600">
                Confirm
              </Button>
              <Button variant="outline" onClick={() => setShowStatusModal(false)} className="flex-1 border-slate-600">
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}