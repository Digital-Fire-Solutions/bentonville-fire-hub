import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, Copy, Shield, Truck, Settings as SettingsIcon } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { toast } from 'sonner';
import NarcoticsAdmin from './NarcoticsAdmin';
import AlertRecipientManager from '../admin/AlertRecipientManager';

const CATEGORY_TYPES = [
  { value: 'mechanical', label: 'Mechanical', icon: '⚙️' },
  { value: 'equipment', label: 'Equipment', icon: '📦' },
  { value: 'supplies', label: 'Supplies', icon: '📋' }
];

export default function ChecksAdmin({ stations, currentUser }) {
  const [showApparatusModal, setShowApparatusModal] = useState(false);
  const [showCheckItemModal, setShowCheckItemModal] = useState(false);
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [showCopyCategoryModal, setShowCopyCategoryModal] = useState(false);
  const [editingCheckItem, setEditingCheckItem] = useState(null);
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedApparatus, setSelectedApparatus] = useState(null);
  const [selectedCategoryType, setSelectedCategoryType] = useState('');
  const [copySourceApparatus, setCopySourceApparatus] = useState('');
  const [copyTargetApparatus, setCopyTargetApparatus] = useState('');
  const [copyCategorySource, setCopyCategorySource] = useState('');
  const [copyCategoryTarget, setCopyCategoryTarget] = useState('');
  const [copyCategoryType, setCopyCategoryType] = useState('');
  
  const [apparatusForm, setApparatusForm] = useState({ 
    name: '', 
    station_id: '', 
    check_frequency: 'daily' 
  });
  
  const [checkItemForm, setCheckItemForm] = useState({ 
    name: '',
    label: '',
    description: '',
    category_type: 'mechanical',
    input_type: 'pass_fail',
    unit: '',
    check_frequency: 'daily',
    order: 0
  });

  const queryClient = useQueryClient();

  const { data: apparatus = [] } = useQuery({
    queryKey: ['check-categories-all'],
    queryFn: () => base44.entities.CheckCategory.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000
  });

  const { data: checkItems = [] } = useQuery({
    queryKey: ['check-items-all'],
    queryFn: () => base44.entities.CheckItem.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000
  });

  const createApparatusMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckCategory.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories-all']);
      setShowApparatusModal(false);
      setApparatusForm({ name: '', station_id: '', check_frequency: 'daily' });
      toast.success('Apparatus created');
    }
  });

  const createCheckItemMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckItem.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-items-all']);
      setShowCheckItemModal(false);
      setEditingCheckItem(null);
      setCheckItemForm({ 
        name: '', label: '', description: '', category_type: 'mechanical',
        input_type: 'pass_fail', unit: '', check_frequency: 'daily', order: 0
      });
      toast.success(editingCheckItem ? 'Check item updated' : 'Check item created');
    }
  });

  const updateCheckItemMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CheckItem.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-items-all']);
      setShowCheckItemModal(false);
      setEditingCheckItem(null);
      setCheckItemForm({ 
        name: '', label: '', description: '', category_type: 'mechanical',
        input_type: 'pass_fail', unit: '', check_frequency: 'daily', order: 0
      });
      toast.success('Check item updated');
    }
  });

  const deleteCheckItemMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckItem.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-items-all']);
      toast.success('Check item deleted');
    }
  });

  const deleteApparatusMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckCategory.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories-all']);
      setSelectedApparatus(null);
      toast.success('Apparatus deleted');
    }
  });

  const copyChecksMutation = useMutation({
    mutationFn: async ({ sourceId, targetId }) => {
      const sourceItems = checkItems.filter(i => i.category_id === sourceId);
      const createdItems = [];
      
      for (const item of sourceItems) {
        const newItem = await base44.entities.CheckItem.create({
          category_id: targetId,
          station_id: item.station_id,
          name: item.name,
          label: item.label,
          description: item.description,
          category_type: item.category_type,
          input_type: item.input_type,
          unit: item.unit,
          check_frequency: item.check_frequency,
          order: item.order,
          is_active: true
        });
        createdItems.push(newItem);
      }
      
      return createdItems;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(['check-items-all']);
      setShowCopyModal(false);
      setCopySourceApparatus('');
      setCopyTargetApparatus('');
      toast.success(`Copied ${data.length} check items`);
    }
  });

  const copyCategoryMutation = useMutation({
    mutationFn: async ({ sourceId, targetId, categoryType }) => {
      const sourceItems = checkItems.filter(i => 
        i.category_id === sourceId && i.category_type === categoryType
      );
      const createdItems = [];
      
      for (const item of sourceItems) {
        const newItem = await base44.entities.CheckItem.create({
          category_id: targetId,
          station_id: item.station_id,
          name: item.name,
          label: item.label,
          description: item.description,
          category_type: item.category_type,
          input_type: item.input_type,
          unit: item.unit,
          check_frequency: item.check_frequency,
          order: item.order,
          is_active: true
        });
        createdItems.push(newItem);
      }
      
      return createdItems;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(['check-items-all']);
      setShowCopyCategoryModal(false);
      setCopyCategorySource('');
      setCopyCategoryTarget('');
      setCopyCategoryType('');
      toast.success(`Copied ${data.length} items from category`);
    }
  });

  const stationApparatus = selectedStation
    ? apparatus.filter(a => a.station_id === selectedStation)
    : [];

  const selectedApparatusItems = selectedApparatus
    ? checkItems.filter(i => i.category_id === selectedApparatus.id)
    : [];

  const groupedItems = selectedCategoryType
    ? selectedApparatusItems.filter(i => i.category_type === selectedCategoryType)
    : selectedApparatusItems;

  const categoryGroups = selectedApparatus
    ? CATEGORY_TYPES.map(ct => ({
        ...ct,
        items: selectedApparatusItems.filter(i => i.category_type === ct.value)
      })).filter(g => g.items.length > 0)
    : [];

  const handleEditCheckItem = (item) => {
    setEditingCheckItem(item);
    setCheckItemForm({
      name: item.name,
      label: item.label || item.name,
      description: item.description || '',
      category_type: item.category_type || 'mechanical',
      input_type: item.input_type || 'pass_fail',
      unit: item.unit || '',
      check_frequency: item.check_frequency || 'daily',
      order: item.order || 0
    });
    setShowCheckItemModal(true);
  };

  const handleSaveCheckItem = () => {
    if (editingCheckItem) {
      updateCheckItemMutation.mutate({
        id: editingCheckItem.id,
        data: checkItemForm
      });
    } else {
      createCheckItemMutation.mutate({
        ...checkItemForm,
        category_id: selectedApparatus.id,
        station_id: selectedApparatus.station_id
      });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <Tabs defaultValue="apparatus" className="space-y-4">
        <TabsList className="bg-slate-900/40 p-1 grid w-full grid-cols-3 h-auto">
          <TabsTrigger value="apparatus" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 py-2 sm:py-1.5 text-xs sm:text-sm">
            <Truck className="w-4 h-4" />
            <span className="hidden sm:inline">Apparatus Setup</span>
            <span className="sm:hidden">Apparatus</span>
          </TabsTrigger>
          <TabsTrigger value="narcotics" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 py-2 sm:py-1.5 text-xs sm:text-sm">
            <Shield className="w-4 h-4" />
            <span className="hidden sm:inline">Narcotics Admin</span>
            <span className="sm:hidden">Narcotics</span>
          </TabsTrigger>
          <TabsTrigger value="alerts" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 py-2 sm:py-1.5 text-xs sm:text-sm">
            <SettingsIcon className="w-4 h-4" />
            <span className="hidden sm:inline">Alert Recipients</span>
            <span className="sm:hidden">Alerts</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="apparatus">
          <GlassCard className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <h3 className="text-lg sm:text-xl font-bold text-white">Apparatus Management</h3>
              <div className="flex gap-2">
                <Select value={selectedStation} onValueChange={setSelectedStation}>
                  <SelectTrigger className="w-full sm:w-48 bg-slate-700 border-slate-600">
                    <SelectValue placeholder="Select Station..." />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {stations.map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-white">
                        Station {station.number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {selectedStation && (
              <>
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-white">Apparatus List</h4>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => setShowCopyModal(true)}
                        className="bg-purple-600 hover:bg-purple-700 h-9"
                        disabled={stationApparatus.length < 2}
                      >
                        <Copy className="w-4 h-4 mr-1" />
                        Copy All Checks
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setApparatusForm({ ...apparatusForm, station_id: selectedStation });
                          setShowApparatusModal(true);
                        }}
                        className="bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 h-9"
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Add Apparatus
                      </Button>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {stationApparatus.map(app => (
                      <div
                        key={app.id}
                        className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
                          selectedApparatus?.id === app.id
                            ? 'bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border-blue-500/50 shadow-lg shadow-blue-500/10'
                            : 'bg-slate-800/30 border-slate-700/50 hover:bg-slate-800/50 hover:border-slate-600/50'
                        }`}
                        onClick={() => setSelectedApparatus(app)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h5 className="font-semibold text-white text-lg">{app.name}</h5>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-xs px-2 py-1 rounded-lg bg-slate-700/50 text-slate-300">
                                {checkItems.filter(i => i.category_id === app.id).length} checks
                              </span>
                              {app.check_frequency === 'weekly' && (
                                <span className="text-xs px-2 py-1 rounded-lg bg-amber-500/20 text-amber-400">
                                  📅 Weekly
                                </span>
                              )}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`Delete ${app.name} and all its checks?`)) {
                                deleteApparatusMutation.mutate(app.id);
                              }
                            }}
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedApparatus && (
                  <>
                    <div className="border-t border-slate-700/50 pt-6 mb-6">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h4 className="font-semibold text-white text-lg">{selectedApparatus.name} - Check Items</h4>
                          <p className="text-sm text-slate-400">Organize checks by category type</p>
                        </div>
                        <div className="flex gap-2">
                          {categoryGroups.length > 0 && (
                            <Button
                              size="sm"
                              onClick={() => setShowCopyCategoryModal(true)}
                              className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 h-9"
                            >
                              <Copy className="w-4 h-4 mr-1" />
                              Copy Category
                            </Button>
                          )}
                          <Button
                            size="sm"
                            onClick={() => {
                              setEditingCheckItem(null);
                              setCheckItemForm({ 
                                name: '', label: '', description: '', category_type: 'mechanical',
                                input_type: 'pass_fail', unit: '', check_frequency: 'daily', order: 0
                              });
                              setShowCheckItemModal(true);
                            }}
                            className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 h-9"
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add Check Item
                          </Button>
                        </div>
                      </div>

                      <div className="mb-4">
                        <Select value={selectedCategoryType} onValueChange={setSelectedCategoryType}>
                          <SelectTrigger className="w-full sm:w-64 bg-slate-700 border-slate-600">
                            <SelectValue placeholder="Filter by category..." />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-800 border-slate-700 text-white">
                            <SelectItem value={null} className="text-white">All Categories</SelectItem>
                            {CATEGORY_TYPES.map(ct => (
                              <SelectItem key={ct.value} value={ct.value} className="text-white">
                                {ct.icon} {ct.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {!selectedCategoryType ? (
                        <div className="space-y-6">
                          {categoryGroups.map(group => (
                            <div key={group.value} className="bg-slate-800/30 rounded-xl p-4 border border-slate-700/50">
                              <h5 className="font-semibold text-white mb-3 flex items-center gap-2">
                                <span className="text-2xl">{group.icon}</span>
                                {group.label}
                                <span className="text-sm text-slate-400">({group.items.length})</span>
                              </h5>
                              <div className="space-y-2">
                                {group.items.map(item => (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg border border-slate-600/50 hover:bg-slate-700/50 transition-all"
                                  >
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2">
                                        <span className="font-medium text-white">{item.label || item.name}</span>
                                        <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 capitalize">
                                          {item.input_type.replace('_', ' ')}
                                        </span>
                                        {item.unit && (
                                          <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                                            {item.unit}
                                          </span>
                                        )}
                                      </div>
                                      {item.description && (
                                        <p className="text-xs text-slate-400 mt-1">{item.description}</p>
                                      )}
                                    </div>
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleEditCheckItem(item)}
                                        className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                                      >
                                        <Edit2 className="w-4 h-4" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                          if (confirm('Delete this check item?')) {
                                            deleteCheckItemMutation.mutate(item.id);
                                          }
                                        }}
                                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {groupedItems.map(item => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between p-3 bg-slate-700/30 rounded-lg border border-slate-600/50 hover:bg-slate-700/50 transition-all"
                            >
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-white">{item.label || item.name}</span>
                                  <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 capitalize">
                                    {item.input_type.replace('_', ' ')}
                                  </span>
                                  {item.unit && (
                                    <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                                      {item.unit}
                                    </span>
                                  )}
                                </div>
                                {item.description && (
                                  <p className="text-xs text-slate-400 mt-1">{item.description}</p>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleEditCheckItem(item)}
                                  className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    if (confirm('Delete this check item?')) {
                                      deleteCheckItemMutation.mutate(item.id);
                                    }
                                  }}
                                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </GlassCard>
        </TabsContent>

        <TabsContent value="narcotics">
          <NarcoticsAdmin stations={stations} currentUser={currentUser} />
        </TabsContent>

        <TabsContent value="alerts">
          <AlertRecipientManager collapsed={false} onToggle={() => {}} />
        </TabsContent>
        </Tabs>

      {/* Add Apparatus Modal */}
      <Dialog open={showApparatusModal} onOpenChange={setShowApparatusModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Apparatus</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Apparatus Name</Label>
              <Input
                value={apparatusForm.name}
                onChange={(e) => setApparatusForm({ ...apparatusForm, name: e.target.value })}
                placeholder="e.g., Engine 1, Truck 1, Ambulance 1"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>Check Frequency</Label>
              <Select value={apparatusForm.check_frequency} onValueChange={(value) => setApparatusForm({ ...apparatusForm, check_frequency: value })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="daily" className="text-white">Daily</SelectItem>
                  <SelectItem value="weekly" className="text-white">Weekly (Mondays Only)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => createApparatusMutation.mutate(apparatusForm)}
              disabled={!apparatusForm.name}
              className="w-full bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700"
            >
              Create Apparatus
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Check Item Modal */}
      <Dialog open={showCheckItemModal} onOpenChange={setShowCheckItemModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>{editingCheckItem ? 'Edit Check Item' : 'Add Check Item'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Item Name</Label>
              <Input
                value={checkItemForm.name}
                onChange={(e) => setCheckItemForm({ ...checkItemForm, name: e.target.value })}
                placeholder="e.g., Odometer, Fuel Level"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>Display Label</Label>
              <Input
                value={checkItemForm.label}
                onChange={(e) => setCheckItemForm({ ...checkItemForm, label: e.target.value })}
                placeholder="How it appears on the form"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>Category Type</Label>
              <Select value={checkItemForm.category_type} onValueChange={(value) => setCheckItemForm({ ...checkItemForm, category_type: value })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {CATEGORY_TYPES.map(ct => (
                    <SelectItem key={ct.value} value={ct.value} className="text-white">
                      {ct.icon} {ct.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Input Type</Label>
              <Select value={checkItemForm.input_type} onValueChange={(value) => setCheckItemForm({ ...checkItemForm, input_type: value })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="pass_fail" className="text-white">Pass/Fail</SelectItem>
                  <SelectItem value="numeric" className="text-white">Numeric Value</SelectItem>
                  <SelectItem value="text" className="text-white">Text Value</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {checkItemForm.input_type === 'numeric' && (
              <div>
                <Label>Unit (Optional)</Label>
                <Input
                  value={checkItemForm.unit}
                  onChange={(e) => setCheckItemForm({ ...checkItemForm, unit: e.target.value })}
                  placeholder="e.g., PSI, miles, %"
                  className="bg-slate-800/50 border-slate-700/50 mt-1"
                />
              </div>
            )}
            <div>
              <Label>Description (Optional)</Label>
              <Textarea
                value={checkItemForm.description}
                onChange={(e) => setCheckItemForm({ ...checkItemForm, description: e.target.value })}
                placeholder="Brief description..."
                className="bg-slate-800/50 border-slate-700/50 mt-1"
                rows={2}
              />
            </div>
            <div>
              <Label>Check Frequency</Label>
              <Select value={checkItemForm.check_frequency} onValueChange={(value) => setCheckItemForm({ ...checkItemForm, check_frequency: value })}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  <SelectItem value="daily" className="text-white">Daily</SelectItem>
                  <SelectItem value="weekly" className="text-white">Weekly (Mondays Only)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Display Order</Label>
              <Input
                type="number"
                value={checkItemForm.order}
                onChange={(e) => setCheckItemForm({ ...checkItemForm, order: parseInt(e.target.value) || 0 })}
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <Button
              onClick={handleSaveCheckItem}
              disabled={!checkItemForm.name}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
            >
              {editingCheckItem ? 'Update Check Item' : 'Create Check Item'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Copy All Checks Modal */}
      <Dialog open={showCopyModal} onOpenChange={setShowCopyModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Copy All Checks</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-400">Copy all check items from one apparatus to another</p>
            <div>
              <Label>Copy From</Label>
              <Select value={copySourceApparatus} onValueChange={setCopySourceApparatus}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select source apparatus..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {stationApparatus.map(app => (
                    <SelectItem key={app.id} value={app.id} className="text-white">
                      {app.name} ({checkItems.filter(i => i.category_id === app.id).length} checks)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Copy To</Label>
              <Select value={copyTargetApparatus} onValueChange={setCopyTargetApparatus}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select target apparatus..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {stationApparatus
                    .filter(app => app.id !== copySourceApparatus)
                    .map(app => (
                      <SelectItem key={app.id} value={app.id} className="text-white">
                        {app.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => copyChecksMutation.mutate({ 
                sourceId: copySourceApparatus, 
                targetId: copyTargetApparatus 
              })}
              disabled={!copySourceApparatus || !copyTargetApparatus || copyChecksMutation.isPending}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700"
            >
              {copyChecksMutation.isPending ? 'Copying...' : 'Copy Checks'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Copy Category Modal */}
      <Dialog open={showCopyCategoryModal} onOpenChange={setShowCopyCategoryModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Copy Category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-400">Copy all check items from a specific category to another apparatus</p>
            <div>
              <Label>Category Type</Label>
              <Select value={copyCategoryType} onValueChange={setCopyCategoryType}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select category..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {CATEGORY_TYPES.map(ct => (
                    <SelectItem key={ct.value} value={ct.value} className="text-white">
                      {ct.icon} {ct.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Copy From Apparatus</Label>
              <Select value={copyCategorySource} onValueChange={setCopyCategorySource}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select source..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {stationApparatus.map(app => (
                    <SelectItem key={app.id} value={app.id} className="text-white">
                      {app.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Copy To Apparatus</Label>
              <Select value={copyCategoryTarget} onValueChange={setCopyCategoryTarget}>
                <SelectTrigger className="bg-slate-700 border-slate-600 mt-1">
                  <SelectValue placeholder="Select target..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {stationApparatus
                    .filter(app => app.id !== copyCategorySource)
                    .map(app => (
                      <SelectItem key={app.id} value={app.id} className="text-white">
                        {app.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            {copyCategoryType && copyCategorySource && (
              <p className="text-sm text-slate-400">
                Will copy {checkItems.filter(i => i.category_id === copyCategorySource && i.category_type === copyCategoryType).length} items
              </p>
            )}
            <Button
              onClick={() => copyCategoryMutation.mutate({ 
                sourceId: copyCategorySource, 
                targetId: copyCategoryTarget,
                categoryType: copyCategoryType
              })}
              disabled={!copyCategorySource || !copyCategoryTarget || !copyCategoryType || copyCategoryMutation.isPending}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700"
            >
              {copyCategoryMutation.isPending ? 'Copying...' : 'Copy Category'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}