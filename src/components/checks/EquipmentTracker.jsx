import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Package, Plus, FileText, Calendar, TrendingUp, DollarSign } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { toast } from 'sonner';

export default function EquipmentTracker({ stations, currentUser }) {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [dragOverLocation, setDragOverLocation] = useState(null);
  
  const [equipmentForm, setEquipmentForm] = useState({
    name: '',
    serial_number: '',
    manufacturer: '',
    model: '',
    purchase_date: '',
    purchase_cost: '',
    condition: 'good',
    notes: ''
  });

  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: ['equipment-categories'],
    queryFn: () => base44.entities.EquipmentCategory.filter({ is_active: true }, 'order')
  });

  const { data: allItems = [] } = useQuery({
    queryKey: ['check-items-all'],
    queryFn: () => base44.entities.CheckItem.filter({ is_active: true })
  });

  const { data: equipment = [] } = useQuery({
    queryKey: ['equipment-items', selectedCategory],
    queryFn: () => base44.entities.EquipmentItem.filter({ category_id: selectedCategory, is_active: true }),
    enabled: !!selectedCategory
  });

  const createEquipmentMutation = useMutation({
    mutationFn: (data) => base44.entities.EquipmentItem.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['equipment-items']);
      setShowAddModal(false);
      toast.success('Equipment added');
    }
  });

  const transferMutation = useMutation({
    mutationFn: async ({ equipmentId, toType, toId, equipment }) => {
      await base44.entities.EquipmentTransfer.create({
        equipment_id: equipmentId,
        from_location_type: equipment.current_location_type,
        from_location_id: equipment.current_location_id || '',
        to_location_type: toType,
        to_location_id: toId || '',
        transferred_by: currentUser.full_name,
        transferred_by_email: currentUser.email,
        reason: 'Drag and drop transfer',
        transfer_date: new Date().toISOString()
      });
      
      return base44.entities.EquipmentItem.update(equipmentId, {
        current_location_type: toType,
        current_location_id: toId
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['equipment-items']);
      toast.success('Equipment transferred');
    }
  });

  const handleDragEnd = (result) => {
    if (!result.destination) return;

    const equipmentId = result.draggableId;
    const [destType, destId] = result.destination.droppableId.split('_');
    
    const equipment = equipment.find(e => e.id === equipmentId);
    if (!equipment) return;

    transferMutation.mutate({
      equipmentId,
      toType: destType,
      toId: destId || null,
      equipment
    });
    
    setDragOverLocation(null);
  };

  const getEquipmentByLocation = (locationType, locationId = null) => {
    return equipment.filter(e => 
      e.current_location_type === locationType && 
      (locationId === null || e.current_location_id === locationId)
    );
  };

  const handleAddEquipment = () => {
    if (!selectedCategory) return;
    createEquipmentMutation.mutate({
      ...equipmentForm,
      category_id: selectedCategory,
      current_location_type: 'station',
      current_location_id: null
    });
  };

  const locationTypes = [
    { type: 'apparatus', label: 'Apparatus', color: 'green', items: allItems.filter(i => i.name.toLowerCase().includes('engine') || i.name.toLowerCase().includes('medic')) },
    { type: 'station', label: 'Station Pool', color: 'blue', items: [] },
    { type: 'maintenance', label: 'Maintenance', color: 'amber', items: [] },
    { type: 'training', label: 'Training', color: 'purple', items: [] }
  ];

  return (
    <div className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Package className="w-7 h-7 text-blue-400" />
            Equipment Tracking
          </h2>
          <Button onClick={() => setShowAddModal(true)} disabled={!selectedCategory} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" />
            Add Equipment
          </Button>
        </div>

        <div className="mb-6">
          <Label className="text-slate-300">Equipment Category</Label>
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white mt-1">
              <SelectValue placeholder="Select category..." />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              {categories.map(c => (
                <SelectItem key={c.id} value={c.id} className="text-white">{c.icon} {c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </GlassCard>

      {selectedCategory && (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="grid lg:grid-cols-2 gap-6">
            {locationTypes.map(location => (
              <div key={location.type}>
                <h3 className="text-lg font-semibold text-white mb-3">{location.label}</h3>
                
                {location.items.length > 0 ? (
                  <div className="space-y-3">
                    {location.items.map(item => (
                      <Droppable key={item.id} droppableId={`${location.type}_${item.id}`}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.droppableProps}
                            className={`min-h-24 p-4 rounded-lg border-2 transition-all ${
                              snapshot.isDraggingOver 
                                ? `border-${location.color}-500 bg-${location.color}-500/20` 
                                : 'border-slate-700/50 bg-slate-800/30'
                            }`}
                          >
                            <h4 className="font-medium text-white mb-2">{item.name}</h4>
                            <div className="space-y-2">
                              {getEquipmentByLocation(location.type, item.id).map((eq, idx) => (
                                <Draggable key={eq.id} draggableId={eq.id} index={idx}>
                                  {(provided, snapshot) => (
                                    <div
                                      ref={provided.innerRef}
                                      {...provided.draggableProps}
                                      {...provided.dragHandleProps}
                                      className={`p-3 rounded-lg border cursor-move transition-all ${
                                        snapshot.isDragging 
                                          ? 'bg-blue-500/20 border-blue-500' 
                                          : 'bg-slate-700/50 border-slate-600/50 hover:bg-slate-700'
                                      }`}
                                    >
                                      <div className="text-white font-medium text-sm">{eq.name}</div>
                                      {eq.serial_number && (
                                        <div className="text-xs text-slate-400 mt-1">SN: {eq.serial_number}</div>
                                      )}
                                      <div className={`text-xs mt-1 ${
                                        eq.condition === 'excellent' ? 'text-green-400' :
                                        eq.condition === 'good' ? 'text-blue-400' :
                                        eq.condition === 'fair' ? 'text-amber-400' :
                                        'text-red-400'
                                      }`}>
                                        {eq.condition.toUpperCase()}
                                      </div>
                                    </div>
                                  )}
                                </Draggable>
                              ))}
                            </div>
                            {provided.placeholder}
                          </div>
                        )}
                      </Droppable>
                    ))}
                  </div>
                ) : (
                  <Droppable droppableId={`${location.type}_`}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`min-h-32 p-4 rounded-lg border-2 transition-all ${
                          snapshot.isDraggingOver 
                            ? `border-${location.color}-500 bg-${location.color}-500/20` 
                            : 'border-slate-700/50 bg-slate-800/30'
                        }`}
                      >
                        <div className="space-y-2">
                          {getEquipmentByLocation(location.type, null).map((eq, idx) => (
                            <Draggable key={eq.id} draggableId={eq.id} index={idx}>
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  {...provided.dragHandleProps}
                                  className={`p-3 rounded-lg border cursor-move transition-all ${
                                    snapshot.isDragging 
                                      ? 'bg-blue-500/20 border-blue-500' 
                                      : 'bg-slate-700/50 border-slate-600/50 hover:bg-slate-700'
                                  }`}
                                >
                                  <div className="text-white font-medium text-sm">{eq.name}</div>
                                  {eq.serial_number && (
                                    <div className="text-xs text-slate-400 mt-1">SN: {eq.serial_number}</div>
                                  )}
                                  <div className={`text-xs mt-1 ${
                                    eq.condition === 'excellent' ? 'text-green-400' :
                                    eq.condition === 'good' ? 'text-blue-400' :
                                    eq.condition === 'fair' ? 'text-amber-400' :
                                    'text-red-400'
                                  }`}>
                                    {eq.condition.toUpperCase()}
                                  </div>
                                </div>
                              )}
                            </Draggable>
                          ))}
                        </div>
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                )}
              </div>
            ))}
          </div>
        </DragDropContext>
      )}

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Equipment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label>Equipment Name *</Label>
                <Input
                  value={equipmentForm.name}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, name: e.target.value })}
                  placeholder="e.g., Cardiac Monitor #5"
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Serial/Asset Number</Label>
                <Input
                  value={equipmentForm.serial_number}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, serial_number: e.target.value })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Manufacturer</Label>
                <Input
                  value={equipmentForm.manufacturer}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, manufacturer: e.target.value })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Model</Label>
                <Input
                  value={equipmentForm.model}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, model: e.target.value })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Purchase Date</Label>
                <Input
                  type="date"
                  value={equipmentForm.purchase_date}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, purchase_date: e.target.value })}
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Purchase Cost</Label>
                <Input
                  type="number"
                  value={equipmentForm.purchase_cost}
                  onChange={(e) => setEquipmentForm({ ...equipmentForm, purchase_cost: e.target.value })}
                  placeholder="0.00"
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
              <div>
                <Label>Condition</Label>
                <Select value={equipmentForm.condition} onValueChange={(v) => setEquipmentForm({ ...equipmentForm, condition: v })}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="excellent" className="text-white">Excellent</SelectItem>
                    <SelectItem value="good" className="text-white">Good</SelectItem>
                    <SelectItem value="fair" className="text-white">Fair</SelectItem>
                    <SelectItem value="poor" className="text-white">Poor</SelectItem>
                    <SelectItem value="out_of_service" className="text-white">Out of Service</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={equipmentForm.notes}
                onChange={(e) => setEquipmentForm({ ...equipmentForm, notes: e.target.value })}
                className="bg-slate-800/50 border-slate-700/50 mt-1"
                rows={3}
              />
            </div>
            <Button onClick={handleAddEquipment} className="w-full bg-blue-600 hover:bg-blue-700">
              Add Equipment
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}