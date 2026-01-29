import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, AlertCircle, CheckCircle, Wrench, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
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
  const queryClient = useQueryClient();
  const [equipment, setEquipment] = useState([]);
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [unitForm, setUnitForm] = useState({ name: '', station_id: '', category_id: '', serial_number: '', notes: '' });

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true })
  });

  const { data: checkCategories = [] } = useQuery({
    queryKey: ['check-categories'],
    queryFn: () => base44.entities.CheckCategory.filter({ is_active: true })
  });

  const { data: equipmentData = [] } = useQuery({
    queryKey: ['equipment-items'],
    queryFn: () => base44.entities.EquipmentItem.list(),
    onSuccess: (data) => {
      setEquipment(data);
    }
  });

  const createUnitMutation = useMutation({
    mutationFn: (data) => base44.entities.EquipmentItem.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['equipment-items']);
      setShowAddUnitModal(false);
      setUnitForm({ name: '', station_id: '', category_id: '', serial_number: '', notes: '' });
      setSelectedStation('');
      setSelectedCategory('');
      toast.success('Unit added');
    }
  });

  // Group equipment by status
  const groupedByStatus = {
    'In Service': equipment.filter(e => e.current_status === 'In Service' || e.condition === 'excellent' || e.condition === 'good'),
    'Repairing': equipment.filter(e => e.current_status === 'Repairing'),
    'Out of Service': equipment.filter(e => e.current_status === 'Out of Service' || e.condition === 'out_of_service')
  };

  const stationCategories = selectedStation
    ? checkCategories.filter(c => c.station_id === selectedStation)
    : [];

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

  const handleAddUnit = () => {
    if (!unitForm.name || !selectedStation || !selectedCategory) {
      toast.error('Please fill in required fields');
      return;
    }
    createUnitMutation.mutate({
      ...unitForm,
      station_id: selectedStation,
      category_id: selectedCategory,
      current_status: 'In Service',
      current_location_type: 'apparatus',
      current_location_id: selectedStation,
      condition: 'good',
      is_active: true
    });
  };

  return (
    <div className="space-y-6">
      <GlassCard className="p-6 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/20">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <Truck className="w-8 h-8 text-blue-400" />
            <div>
              <h2 className="text-2xl font-bold text-white">Apparatus Status</h2>
              <p className="text-slate-400 text-sm">Drag and drop to update apparatus status</p>
            </div>
          </div>
          <Button onClick={() => setShowAddUnitModal(true)} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" />
            Add Unit
          </Button>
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

      {/* Add Unit Modal */}
      <Dialog open={showAddUnitModal} onOpenChange={setShowAddUnitModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add New Apparatus Unit</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300">Station</Label>
              <Select value={selectedStation} onValueChange={setSelectedStation}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50 mt-1">
                  <SelectValue placeholder="Select station" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {stations.map(s => (
                    <SelectItem key={s.id} value={s.id} className="text-white">Station {s.number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-slate-300">Category</Label>
              <Select value={selectedCategory} onValueChange={setSelectedCategory} disabled={!selectedStation}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50 mt-1">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {stationCategories.map(c => (
                    <SelectItem key={c.id} value={c.id} className="text-white">{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-slate-300">Unit Name</Label>
              <Input
                value={unitForm.name}
                onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
                placeholder="e.g., Engine 1, Medic 1"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>

            <div>
              <Label className="text-slate-300">Serial Number (Optional)</Label>
              <Input
                value={unitForm.serial_number}
                onChange={(e) => setUnitForm({ ...unitForm, serial_number: e.target.value })}
                placeholder="Serial or asset number"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>

            <div>
              <Label className="text-slate-300">Notes (Optional)</Label>
              <Input
                value={unitForm.notes}
                onChange={(e) => setUnitForm({ ...unitForm, notes: e.target.value })}
                placeholder="Any special notes..."
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>

            <Button
              onClick={handleAddUnit}
              disabled={!unitForm.name || !selectedStation || !selectedCategory || createUnitMutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {createUnitMutation.isPending ? 'Adding...' : 'Add Unit'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}