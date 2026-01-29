import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Truck, AlertCircle, CheckCircle, Wrench, Plus, Edit, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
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
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('');
  const [expandedStations, setExpandedStations] = useState({});
  const [draggedItem, setDraggedItem] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const [showMoveDialog, setShowMoveDialog] = useState(false);
  const [moveData, setMoveData] = useState(null);
  const [moveReason, setMoveReason] = useState('');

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

  // Sort stations by station number ascending (1-7)
  const sortedStationIds = Object.keys(inServiceByStation).sort((a, b) => {
    const stationA = stations.find(s => s.id === a);
    const stationB = stations.find(s => s.id === b);
    return (stationA?.number || 0) - (stationB?.number || 0);
  });

  const groupedByStatus = {
    'In Service': inServiceByStation,
    'Repairing': categoriesWithAlerts.filter(c => c.current_status === 'Repairing'),
    'Out of Service': categoriesWithAlerts.filter(c => c.current_status === 'Out of Service')
  };

  const locationUnits = selectedLocation
    ? checkCategories.filter(c => c.station_id === selectedLocation)
    : [];

  const handleDragStart = (e, item) => {
    setDraggedItem(item);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, status) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedItem && draggedItem.current_status !== status) {
      setDragOverStatus(status);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOverStatus(null);
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    setDragOverStatus(null);
    
    if (!draggedItem || draggedItem.current_status === targetStatus) {
      setDraggedItem(null);
      return;
    }

    setMoveData({
      item: draggedItem,
      targetStatus: targetStatus
    });
    setMoveReason('');
    setShowMoveDialog(true);
    setDraggedItem(null);
  };

  const handleConfirmMove = async () => {
    if (!moveData) return;

    const user = await base44.auth.me();

    // Update category status
    updateCategoryStatusMutation.mutate({
      id: moveData.item.id,
      status: moveData.targetStatus
    });

    // Create history record
    await base44.entities.CheckCategoryHistory.create({
      category_id: moveData.item.id,
      category_name: moveData.item.name,
      old_status: moveData.item.current_status || 'In Service',
      new_status: moveData.targetStatus,
      reason: moveReason,
      changed_by: user.email,
      changed_by_name: user.full_name
    });

    toast.success(`${moveData.item.name} moved to ${moveData.targetStatus}`);
    setShowMoveDialog(false);
    setMoveData(null);
    setMoveReason('');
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
                      {status === 'In Service' ? Object.values(items).flat().length : items.length}
                    </span>
                  </div>
                </div>

                <div
                  className={`min-h-[400px] space-y-3 p-4 rounded-lg border-2 border-dashed transition-all ${
                    dragOverStatus === status && draggedItem?.current_status !== status
                      ? 'border-white/50 bg-white/5'
                      : 'border-slate-600/30 bg-slate-800/20'
                  }`}
                  onDragOver={(e) => handleDragOver(e, status)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, status)}
                >
                      {status === 'In Service' ? (
                        <>
                          {sortedStationIds.map(stationId => {
                            const stationItems = items[stationId] || [];
                            const stationData = stations.find(s => s.id === stationId);
                            const stationHasAlert = stationItems.some(item => item.hasAlert);
                            const isExpanded = expandedStations[stationId] === true;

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
                                  {stationItems.map((item) => (
                                    <div
                                      key={item.id}
                                      draggable
                                      onDragStart={(e) => handleDragStart(e, item)}
                                      onDragEnd={() => setDraggedItem(null)}
                                      className={`p-4 rounded-lg border cursor-move transition-all ${
                                        draggedItem?.id === item.id
                                          ? 'bg-slate-700 border-white/50 shadow-lg opacity-50'
                                          : item.hasAlert ? 'bg-red-500/10 border-red-500/50' : 'bg-slate-700/50 border-slate-600/50 hover:bg-slate-700/70'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1">
                                          <div className="flex items-center gap-2">
                                            <h4 className="font-semibold text-white">{item.name}</h4>
                                            {item.hasAlert && <AlertCircle className="w-4 h-4 text-red-400" />}
                                          </div>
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
                                  ))}
                                </CollapsibleContent>
                              </Collapsible>
                            );
                          })}
                        </>
                      ) : (
                        items.map((item) => (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, item)}
                            onDragEnd={() => setDraggedItem(null)}
                            className={`p-4 rounded-lg border cursor-move transition-all ${
                              draggedItem?.id === item.id
                                ? 'bg-slate-700 border-white/50 shadow-lg opacity-50'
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
                        ))
                        )}
                        {(status === 'In Service' ? Object.values(items).flat() : items).length === 0 && (
                        <div className="text-center py-8 text-slate-500">
                          <p className="text-sm">No apparatus in this status</p>
                        </div>
                        )}
                        </div>
              </div>
            );
          })}
          </div>

      <Dialog open={showMoveDialog} onOpenChange={setShowMoveDialog}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Move Apparatus</DialogTitle>
          </DialogHeader>
          {moveData && (
            <div className="space-y-4 py-4">
              <div>
                <p className="text-sm text-slate-300">
                  Moving <span className="font-semibold text-white">{moveData.item.name}</span> to{' '}
                  <span className="font-semibold text-white">{moveData.targetStatus}</span>
                </p>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-300">Reason for Move</Label>
                <textarea
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  placeholder="Explain why this apparatus is being moved..."
                  className="w-full p-3 bg-slate-800/50 border border-slate-700/50 rounded text-white placeholder-slate-500 min-h-24 focus:outline-none focus:border-blue-500/50"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setShowMoveDialog(false);
                    setMoveData(null);
                    setMoveReason('');
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmMove}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  Confirm Move
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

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