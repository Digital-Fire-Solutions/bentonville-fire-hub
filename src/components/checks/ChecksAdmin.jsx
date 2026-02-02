import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit2, GripVertical, Shield, Settings } from 'lucide-react';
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

export default function ChecksAdmin({ stations }) {
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [showLineItemModal, setShowLineItemModal] = useState(false);
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedItem, setSelectedItem] = useState('');
  
  const [categoryForm, setCategoryForm] = useState({ name: '', station_id: '', check_frequency: 'daily' });
  const [itemForm, setItemForm] = useState({ name: '', description: '', category_id: '', station_id: '', check_frequency: 'daily' });
  const [lineItemForm, setLineItemForm] = useState({ label: '', item_id: '', station_id: '' });

  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: ['check-categories-all'],
    queryFn: () => base44.entities.CheckCategory.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000
  });

  const { data: items = [] } = useQuery({
    queryKey: ['check-items-all'],
    queryFn: () => base44.entities.CheckItem.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000
  });

  const { data: lineItems = [] } = useQuery({
    queryKey: ['check-line-items-all'],
    queryFn: () => base44.entities.CheckLineItem.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000
  });

  const createCategoryMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckCategory.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories-all']);
      setShowCategoryModal(false);
      setCategoryForm({ name: '', station_id: '', check_frequency: 'daily' });
      toast.success('Category created');
    }
  });

  const createItemMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckItem.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-items-all']);
      setShowItemModal(false);
      setItemForm({ name: '', description: '', category_id: '', station_id: '', check_frequency: 'daily' });
      toast.success('Item created');
    }
  });

  const createLineItemMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckLineItem.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-line-items-all']);
      setShowLineItemModal(false);
      setLineItemForm({ label: '', item_id: '', station_id: '' });
      toast.success('Line item created');
    }
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckItem.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-items-all']);
      toast.success('Item deleted');
    }
  });

  const deleteLineItemMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckLineItem.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-line-items-all']);
      toast.success('Line item deleted');
    }
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckCategory.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories-all']);
      setSelectedCategory('');
      toast.success('Category deleted');
    }
  });

  const stationCategories = selectedStation
    ? categories.filter(c => c.station_id === selectedStation)
    : [];

  const categoryItems = selectedCategory
    ? items.filter(i => i.category_id === selectedCategory)
    : [];

  const itemLineItems = selectedItem
    ? lineItems.filter(li => li.item_id === selectedItem)
    : [];

  return (
    <div className="space-y-4 sm:space-y-6">
      <Tabs defaultValue="setup" className="space-y-4">
        <TabsList className="bg-slate-900/40 p-1">
          <TabsTrigger value="setup">Station Setup</TabsTrigger>
          <TabsTrigger value="narcotics">
            <Shield className="w-4 h-4 mr-2" />
            Narcotics Admin
          </TabsTrigger>
        </TabsList>

        <TabsContent value="setup">
          <GlassCard className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className="text-lg sm:text-xl font-bold text-white">Station Setup</h3>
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

        {selectedStation && (
          <>
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-white">Categories</h4>
                <Button
                  size="sm"
                  onClick={() => {
                    setCategoryForm({ ...categoryForm, station_id: selectedStation });
                    setShowCategoryModal(true);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 h-8"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Category
                </Button>
              </div>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
                {stationCategories.map(category => (
                  <div
                    key={category.id}
                    className={`p-3 sm:p-4 rounded-lg border transition-all flex items-center justify-between ${
                      selectedCategory === category.id
                        ? 'bg-indigo-500/20 border-indigo-500/50'
                        : 'bg-slate-700/30 border-slate-600/50 hover:bg-slate-700/50'
                    }`}
                  >
                    <button
                      onClick={() => setSelectedCategory(category.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm sm:text-base font-medium text-white">{category.name}</span>
                        {category.check_frequency === 'weekly' && (
                          <span className="text-xs text-amber-400">📅 Mon</span>
                        )}
                      </div>
                    </button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm('Delete this category and all its items?')) {
                          deleteCategoryMutation.mutate(category.id);
                        }
                      }}
                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10 ml-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {selectedCategory && (
              <>
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-white">Items</h4>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (!confirm('Clear ALL check items from ALL apparatus?')) return;
                          try {
                            await base44.functions.invoke('clearAllCheckItems');
                            queryClient.invalidateQueries(['check-items-all']);
                            toast.success('All check items cleared');
                          } catch (error) {
                            toast.error(error.message || 'Failed to clear checks');
                          }
                        }}
                        className="bg-red-600 hover:bg-red-700 h-8"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Clear All
                      </Button>
                      <Button
                        size="sm"
                        onClick={async () => {
                          try {
                            await base44.functions.invoke('initializeMechanicalChecks', {
                              category_id: selectedCategory,
                              station_id: selectedStation
                            });
                            queryClient.invalidateQueries(['check-items-all']);
                            toast.success('Mechanical checks initialized');
                          } catch (error) {
                            toast.error(error.message || 'Failed to initialize checks');
                          }
                        }}
                        className="bg-blue-600 hover:bg-blue-700 h-8"
                      >
                        <Settings className="w-4 h-4 mr-1" />
                        Init Mechanical
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setItemForm({ ...itemForm, category_id: selectedCategory, station_id: selectedStation });
                          setShowItemModal(true);
                        }}
                        className="bg-green-600 hover:bg-green-700 h-8"
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Add Item
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {categoryItems.map(item => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedItem(item.id)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all ${
                          selectedItem === item.id
                            ? 'bg-green-500/20 border-green-500/50'
                            : 'bg-slate-700/30 border-slate-600/50 hover:bg-slate-700/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">{item.name}</span>
                              {item.check_frequency === 'weekly' && (
                                <span className="text-xs text-amber-400">📅 Mon</span>
                              )}
                            </div>
                            {item.description && (
                              <p className="text-xs text-slate-400 mt-1">{item.description}</p>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm('Delete this item?')) {
                                deleteItemMutation.mutate(item.id);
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

                {selectedItem && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-white">Line Items</h4>
                      <Button
                        size="sm"
                        onClick={() => {
                          setLineItemForm({ ...lineItemForm, item_id: selectedItem, station_id: selectedStation });
                          setShowLineItemModal(true);
                        }}
                        className="bg-purple-600 hover:bg-purple-700 h-8"
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Add Line Item
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {itemLineItems.map(lineItem => (
                        <div
                          key={lineItem.id}
                          className="flex items-center justify-between p-3 bg-slate-700/30 border border-slate-600/50 rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <GripVertical className="w-4 h-4 text-slate-500" />
                            <span className="text-white">{lineItem.label}</span>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (confirm('Delete this line item?')) {
                                deleteLineItemMutation.mutate(lineItem.id);
                              }
                            }}
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}
          </GlassCard>
        </TabsContent>

        <TabsContent value="narcotics">
          <NarcoticsAdmin stations={stations} />
        </TabsContent>
      </Tabs>

      <Dialog open={showCategoryModal} onOpenChange={setShowCategoryModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Category Name</Label>
              <Input
                value={categoryForm.name}
                onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                placeholder="e.g., Apparatus, Equipment, Station"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>Check Frequency</Label>
              <Select value={categoryForm.check_frequency} onValueChange={(value) => setCategoryForm({ ...categoryForm, check_frequency: value })}>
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
              onClick={() => createCategoryMutation.mutate(categoryForm)}
              disabled={!categoryForm.name}
              className="w-full bg-gradient-to-r from-indigo-500 to-purple-600"
            >
              Create Category
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showItemModal} onOpenChange={setShowItemModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Item Name</Label>
              <Input
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                placeholder="e.g., Engine 1, SCBA 1"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>Description (Optional)</Label>
              <Textarea
                value={itemForm.description}
                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                placeholder="Brief description..."
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <div>
              <Label>Check Frequency</Label>
              <Select value={itemForm.check_frequency} onValueChange={(value) => setItemForm({ ...itemForm, check_frequency: value })}>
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
              onClick={() => createItemMutation.mutate(itemForm)}
              disabled={!itemForm.name}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-600"
            >
              Create Item
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showLineItemModal} onOpenChange={setShowLineItemModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Add Line Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Line Item Label</Label>
              <Input
                value={lineItemForm.label}
                onChange={(e) => setLineItemForm({ ...lineItemForm, label: e.target.value })}
                placeholder="e.g., Oil Level, Tire Pressure"
                className="bg-slate-800/50 border-slate-700/50 mt-1"
              />
            </div>
            <Button
              onClick={() => createLineItemMutation.mutate(lineItemForm)}
              disabled={!lineItemForm.label}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-600"
            >
              Create Line Item
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}