import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, AlertCircle, CheckCircle, Wrench, Plus, Edit, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible';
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
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('');
  const [expandedStations, setExpandedStations] = useState({});

  const { data: stationsData = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true })
  });

  const stations = stationsData.sort((a, b) => a.number - b.number);

  const { data: checkCategories = [] } = useQuery({
    queryKey: ['check-categories'],
    queryFn: () => base44.entities.CheckCategory.filter({ is_active: true })
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['checklist-alerts'],
    queryFn: () => base44.entities.ChecklistAlert.filter({ resolution_status: 'pending' })
  });

  const updateCategoryStatusMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.CheckCategory.update(id, { current_status: status }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories']);
    }
  });

  const resetAllToInServiceMutation = useMutation({
    mutationFn: async () => {
      const updates = checkCategories.map(c => 
        base44.entities.CheckCategory.update(c.id, { current_status: 'In Service' })
      );
      await Promise.all(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories']);
      toast.success('All units moved to In Service');
    }
  });

  const handleResetAllToInService = () => {
    if (confirm('Move all units to "In Service"?')) {
      resetAllToInServiceMutation.mutate();
    }
  };

  // Group categories by status, with alerts at top
  const categoriesWithAlerts = checkCategories.map(c => ({
    ...c,
    hasAlert: alerts.some(a => a.item_id === c.id && a.status === 'fail')
  }));

  // For In Service, group by station
  const inServiceByStation = {};
  categoriesWithAlerts
    .filter(c => !c.current_status || c.current_status === 'In Service')
    .forEach(c => {
      if (!inServiceByStation[c.station_id]) {
        inServiceByStation[c.station_id] = [];
      }
      inServiceByStation[c.station_id].push(c);
    });

  // Sort stations: alerts first, then by station number descending
  const sortedStationIds = Object.keys(inServiceByStation).sort((a, b) => {
    const aHasAlert = inServiceByStation[a].some(item => item.hasAlert);
    const bHasAlert = inServiceByStation[b].some(item => item.hasAlert);
    
    if (aHasAlert && !bHasAlert) return -1;
    if (!aHasAlert && bHasAlert) return 1;
    
    const stationA = stations.find(s => s.id === a);
    const stationB = stations.find(s => s.id === b);
    return (stationB?.number || 0) - (stationA?.number || 0);
  });

  const groupedByStatus = {
    'In Service': inServiceByStation,
    'Repairing': categoriesWithAlerts.filter(c => c.current_status === 'Repairing'),
    'Out of Service': categoriesWithAlerts.filter(c => c.current_status === 'Out of Service')
  };

  const stationSortedIds = sortedStationIds;

  const locationUnits = selectedLocation
    ? checkCategories.filter(c => c.station_id === selectedLocation)
    : [];

  const handleDragEnd = (result) => {
    const { source, destination, draggableId } = result;

    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const category = checkCategories.find(c => c.id === draggableId);
    if (!category) return;

    updateCategoryStatusMutation.mutate({
      id: draggableId,
      status: destination.droppableId
    });
    toast.success(`${category.name} moved to ${destination.droppableId}`);
  };

  const handleAddUnit = () => {
    setShowAddUnitModal(false);
    setSelectedLocation('');
    setSelectedUnit('');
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
          <div className="flex gap-2">
            <Button onClick={handleResetAllToInService} variant="outline" className="border-blue-600 text-blue-400 hover:bg-blue-500/10">
              Reset All to In Service
            </Button>
            <Button onClick={() => setShowAddUnitModal(true)} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-2" />
              Add Unit
            </Button>
          </div>
        </div>
      </GlassCard>

      <DragDropContext onDragEnd={handleDragEnd} enableMouseEvents={true}>
        <div className="grid md:grid-cols-3 gap-6 overflow-visible">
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
                       {status === 'In Service' ? (
                         stationSortedIds.map(stationId => {
                           const stationItems = items[stationId] || [];
                           const stationData = stations.find(s => s.id === stationId);
                           const stationHasAlert = stationItems.some(item => item.hasAlert);
                           const isExpanded = expandedStations[stationId] !== false;

                           return (
                             <Collapsible
                               key={stationId}
                               open={isExpanded}
                               onOpenChange={(open) => setExpandedStations(prev => ({ ...prev, [stationId]: open }))}
                               className="border border-slate-600/50 rounded-lg bg-slate-800/30 overflow-hidden"
                             >
                               <CollapsibleTrigger className={`w-full p-3 flex items-center justify-between hover:bg-slate-700/50 transition-colors ${
                                 stationHasAlert ? 'bg-red-500/10' : ''
                               }`}>
                                 <div className="flex items-center gap-2">
                                   <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-0' : '-rotate-90'}`} />
                                   <span className="font-semibold text-white">Station {stationData?.number}</span>
                                   {stationHasAlert && <AlertCircle className="w-4 h-4 text-red-400" />}
                                   <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-slate-300">
                                     {stationItems.length}
                                   </span>
                                 </div>
                               </CollapsibleTrigger>
                               <CollapsibleContent className="px-3 pb-3 pt-2 space-y-2">
                                 {stationItems.map((item, index) => (
                        <Draggable key={item.id} draggableId={item.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              className={`p-4 rounded-lg border cursor-move transition-all ${
                                snapshot.isDragging
                                  ? 'bg-slate-700 border-white/50 shadow-lg'
                                  : item.hasAlert ? 'bg-red-500/10 border-red-500/50' : 'bg-slate-700/50 border-slate-600/50 hover:bg-slate-700/70'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    <h4 className="font-semibold text-white">{item.name}</h4>
                                    {item.hasAlert && <AlertCircle className="w-4 h-4 text-red-400" />}
                                  </div>
                                  <span className="text-xs text-slate-500 block mt-1">Station {stations.find(s => s.id === item.station_id)?.number}</span>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigate(createPageUrl('CategoryDetail'), { state: { categoryId: item.id } });
                                  }}
                                  className="p-2 rounded hover:bg-slate-600/50 text-slate-400 hover:text-white transition-colors"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          )}
                        </Draggable>
                                   ))}
                                   </CollapsibleContent>
                                   </Collapsible>
                                   );
                                   })
                                   ) : (
                                   items.map((item, index) => (
                                   <Draggable key={item.id} draggableId={item.id} index={index}>
                                   {(provided, snapshot) => (
                                   <div
                                   ref={provided.innerRef}
                                   {...provided.draggableProps}
                                   {...provided.dragHandleProps}
                                   className={`p-4 rounded-lg border cursor-move transition-all ${
                                   snapshot.isDragging
                                     ? 'bg-slate-700 border-white/50 shadow-lg'
                                     : item.hasAlert ? 'bg-red-500/10 border-red-500/50' : 'bg-slate-700/50 border-slate-600/50 hover:bg-slate-700/70'
                                   }`}
                                   >
                                   <div className="flex items-start justify-between gap-2">
                                   <div className="flex-1">
                                     <div className="flex items-center gap-2">
                                       <h4 className="font-semibold text-white">{item.name}</h4>
                                       {item.hasAlert && <AlertCircle className="w-4 h-4 text-red-400" />}
                                     </div>
                                     <span className="text-xs text-slate-500 block mt-1">Station {stations.find(s => s.id === item.station_id)?.number}</span>
                                   </div>
                                   <button
                                     onClick={(e) => {
                                       e.preventDefault();
                                       navigate(createPageUrl('CategoryDetail'), { state: { categoryId: item.id } });
                                     }}
                                     className="p-2 rounded hover:bg-slate-600/50 text-slate-400 hover:text-white transition-colors"
                                   >
                                     <Edit className="w-4 h-4" />
                                   </button>
                                   </div>
                                   </div>
                                   )}
                                   </Draggable>
                                   ))
                                   )}
                                   {provided.placeholder}
                                   {(Array.isArray(items) ? items : Object.values(items).flat()).length === 0 && (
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
            );
          })}
        </div>
      </DragDropContext>

      {/* Add Unit Modal */}
      <Dialog open={showAddUnitModal} onOpenChange={setShowAddUnitModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add New Unit</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300">Location</Label>
              <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50 mt-1">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {stations.map(s => (
                    <SelectItem key={s.id} value={s.id} className="text-white">Station {s.number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-slate-300">Unit</Label>
              <Select value={selectedUnit} onValueChange={setSelectedUnit} disabled={!selectedLocation}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50 mt-1">
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {locationUnits.map(c => (
                    <SelectItem key={c.id} value={c.id} className="text-white">{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={handleAddUnit}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}