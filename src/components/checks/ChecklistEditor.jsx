import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Label } from '../ui/label';
import { toast } from 'sonner';

export default function ChecklistEditor({ station }) {
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [showLineModal, setShowLineModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [categoryName, setCategoryName] = useState('');
  const [itemName, setItemName] = useState('');
  const [lineName, setLineName] = useState('');
  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: ['check-categories', station.id],
    queryFn: () => base44.entities.CheckCategory.filter({ station_id: station.id }, 'order')
  });

  const { data: items = [] } = useQuery({
    queryKey: ['check-items', station.id],
    queryFn: async () => {
      if (categories.length === 0) return [];
      const categoryIds = categories.map(c => c.id);
      const allItems = await base44.entities.CheckItem.list('-order', 500);
      return allItems.filter(item => categoryIds.includes(item.category_id));
    },
    enabled: categories.length > 0
  });

  const { data: lineItems = [] } = useQuery({
    queryKey: ['check-line-items', station.id],
    queryFn: async () => {
      if (items.length === 0) return [];
      const itemIds = items.map(i => i.id);
      const allLineItems = await base44.entities.CheckLineItem.list('-order', 1000);
      return allLineItems.filter(line => itemIds.includes(line.item_id));
    },
    enabled: items.length > 0
  });

  const createCategoryMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckCategory.create({ ...data, station_id: station.id }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories']);
      toast.success('Category created');
      setShowCategoryModal(false);
      setCategoryName('');
    }
  });

  const createItemMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckItem.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-items']);
      toast.success('Item created');
      setShowItemModal(false);
      setItemName('');
    }
  });

  const createLineMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckLineItem.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-line-items']);
      toast.success('Line item created');
      setShowLineModal(false);
      setLineName('');
    }
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckCategory.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-categories']);
      toast.success('Category deleted');
    }
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckItem.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-items']);
      toast.success('Item deleted');
    }
  });

  const deleteLineMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckLineItem.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-line-items']);
      toast.success('Line item deleted');
    }
  });

  return (
    <div className="space-y-4">
      <GlassCard className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white">Checklist Configuration</h3>
          <Button
            size="sm"
            onClick={() => setShowCategoryModal(true)}
            className="bg-gradient-to-r from-emerald-500 to-teal-600"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Category
          </Button>
        </div>

        <div className="space-y-4">
          {categories.map(category => {
            const categoryItems = items.filter(i => i.category_id === category.id);
            return (
              <div key={category.id} className="border border-slate-700/50 rounded-lg overflow-hidden">
                <div className="bg-slate-800/50 p-3 flex items-center justify-between">
                  <h4 className="font-semibold text-white">{category.name}</h4>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedCategory(category.id);
                        setShowItemModal(true);
                      }}
                      className="border-slate-600 text-slate-400 text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Add Item
                    </Button>
                    <button
                      onClick={() => {
                        if (confirm('Delete this category and all its items?')) {
                          deleteCategoryMutation.mutate(category.id);
                        }
                      }}
                      className="p-1.5 hover:bg-slate-700/50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </button>
                  </div>
                </div>

                <div className="p-3 space-y-2">
                  {categoryItems.map(item => {
                    const itemLines = lineItems.filter(l => l.item_id === item.id);
                    return (
                      <div key={item.id} className="bg-slate-900/50 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-slate-300">{item.name}</span>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedItem(item.id);
                                setShowLineModal(true);
                              }}
                              className="border-slate-600 text-slate-400 text-xs h-7 px-2"
                            >
                              <Plus className="w-3 h-3 mr-1" />
                              Line
                            </Button>
                            <button
                              onClick={() => {
                                if (confirm('Delete this item?')) {
                                  deleteItemMutation.mutate(item.id);
                                }
                              }}
                              className="p-1 hover:bg-slate-700/50 rounded"
                            >
                              <Trash2 className="w-3 h-3 text-red-400" />
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1 ml-4">
                          {itemLines.map(line => (
                            <div key={line.id} className="flex items-center justify-between text-xs text-slate-400 py-1">
                              <span>• {line.name}</span>
                              <button
                                onClick={() => deleteLineMutation.mutate(line.id)}
                                className="opacity-0 hover:opacity-100 p-1 hover:bg-slate-700/50 rounded"
                              >
                                <Trash2 className="w-3 h-3 text-red-400" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Add Category Modal */}
      <Dialog open={showCategoryModal} onOpenChange={setShowCategoryModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white">
          <DialogHeader>
            <DialogTitle>Add Category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Category Name</Label>
              <Input
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="e.g., Apparatus, Equipment, Station"
                className="bg-slate-800/50 border-slate-700/50"
              />
            </div>
            <Button
              onClick={() => createCategoryMutation.mutate({ name: categoryName })}
              disabled={!categoryName}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              Create Category
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Item Modal */}
      <Dialog open={showItemModal} onOpenChange={setShowItemModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white">
          <DialogHeader>
            <DialogTitle>Add Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Item Name</Label>
              <Input
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., Engine 1, SCBA"
                className="bg-slate-800/50 border-slate-700/50"
              />
            </div>
            <Button
              onClick={() => createItemMutation.mutate({ category_id: selectedCategory, name: itemName })}
              disabled={!itemName}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              Create Item
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Line Item Modal */}
      <Dialog open={showLineModal} onOpenChange={setShowLineModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white">
          <DialogHeader>
            <DialogTitle>Add Line Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Line Item Name</Label>
              <Input
                value={lineName}
                onChange={(e) => setLineName(e.target.value)}
                placeholder="e.g., Oil level, Battery charge"
                className="bg-slate-800/50 border-slate-700/50"
              />
            </div>
            <Button
              onClick={() => createLineMutation.mutate({ item_id: selectedItem, name: lineName })}
              disabled={!lineName}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              Create Line Item
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}