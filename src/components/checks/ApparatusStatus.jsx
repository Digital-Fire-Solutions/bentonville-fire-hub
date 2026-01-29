import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Truck, AlertCircle, CheckCircle, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';

const STATUS_COLORS = {
  'In Service': 'from-green-500 to-emerald-600',
  'Repairing': 'from-amber-500 to-orange-600',
  'Out of Service': 'from-red-500 to-rose-600'
};

const STATUS_ICONS = {
  'In Service': CheckCircle,
  'Repairing': Wrench,
  'Out of Service': AlertCircle
};

export default function ApparatusStatus() {
  const navigate = useNavigate();
  const [equipment, setEquipment] = useState([]);

  const { data: stationCategories = [] } = useQuery({
    queryKey: ['station-categories'],
    queryFn: () => base44.entities.EquipmentCategory.list()
  });

  const { data: equipmentData = [] } = useQuery({
    queryKey: ['equipment-items'],
    queryFn: () => base44.entities.EquipmentItem.list(),
    onSuccess: (data) => {
      setEquipment(data);
    }
  });

  // Group equipment by status
  const groupedByStatus = {
    'In Service': equipment.filter(e => e.current_status === 'In Service' || e.condition === 'excellent' || e.condition === 'good'),
    'Repairing': equipment.filter(e => e.current_status === 'Repairing'),
    'Out of Service': equipment.filter(e => e.current_status === 'Out of Service' || e.condition === 'out_of_service')
  };

  const handleDragEnd = async (result) => {
    const { source, destination, draggableId } = result;

    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const equipmentItem = equipment.find(e => e.id === draggableId);
    if (!equipmentItem) return;

    try {
      await base44.entities.EquipmentItem.update(equipmentItem.id, {
        current_status: destination.droppableId
      });
      
      // Update local state
      const updatedEquipment = equipment.map(e => 
        e.id === draggableId ? { ...e, current_status: destination.droppableId } : e
      );
      setEquipment(updatedEquipment);
      
      toast.success(`${equipmentItem.name} moved to ${destination.droppableId}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard className="p-6 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/20">
        <div className="flex items-center gap-3 mb-4">
          <Truck className="w-8 h-8 text-blue-400" />
          <div>
            <h2 className="text-2xl font-bold text-white">Apparatus Status</h2>
            <p className="text-slate-400 text-sm">Drag and drop to update apparatus status</p>
          </div>
        </div>
      </GlassCard>

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid md:grid-cols-3 gap-6">
          {Object.entries(groupedByStatus).map(([status, items]) => {
            const Icon = STATUS_ICONS[status];
            const gradient = STATUS_COLORS[status];
            
            return (
              <div key={status} className="space-y-4">
                <div className={`p-4 rounded-lg bg-gradient-to-r ${gradient} bg-opacity-10 border border-current border-opacity-20`}>
                  <div className="flex items-center gap-2">
                    <Icon className="w-5 h-5" />
                    <h3 className="font-bold text-white">{status}</h3>
                    <span className="ml-auto px-2 py-1 rounded-full bg-white/20 text-xs text-white font-semibold">
                      {items.length}
                    </span>
                  </div>
                </div>

                <Droppable droppableId={status}>
                  {(provided, snapshot) => (
                    <div
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      className={`min-h-[400px] space-y-3 p-4 rounded-lg border-2 border-dashed transition-all ${
                        snapshot.isDraggingOver
                          ? 'border-white/50 bg-white/5'
                          : 'border-slate-600/30 bg-slate-800/20'
                      }`}
                    >
                      {items.map((item, index) => (
                        <Draggable key={item.id} draggableId={item.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              onClick={() => navigate(createPageUrl('ApparatusDetail'), { state: { equipmentId: item.id } })}
                              className={`p-4 rounded-lg border cursor-move transition-all ${
                                snapshot.isDragging
                                  ? 'bg-slate-700 border-white/50 shadow-lg'
                                  : 'bg-slate-700/50 border-slate-600/50 hover:bg-slate-700/70'
                              }`}
                            >
                              <h4 className="font-semibold text-white">{item.name}</h4>
                              {item.notes && (
                                <p className="text-xs text-slate-400 italic mt-1">{item.notes}</p>
                              )}
                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-600/30">
                                <span className="text-xs text-slate-500">{item.serial_number}</span>
                                <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                                  {item.condition}
                                </span>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {items.length === 0 && (
                        <div className="text-center py-8 text-slate-500">
                          <p className="text-sm">No apparatus in this category</p>
                        </div>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
}