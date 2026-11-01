import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, ChevronDown, ChevronRight, Download, Settings, Pencil, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';
import { CATEGORY_TYPES, APPARATUS_TEMPLATES } from '../../constants/apparatusCheckTemplates';
import NarcoticsAdmin from './NarcoticsAdmin';
import ChecklistAlertManager from '../admin/ChecklistAlertManager';
import ScbaMasterList from './scba/ScbaMasterList';

export default function ChecksAdmin({ stations, currentUser, onNavigationChange }) {
  const [selectedStation, setSelectedStation] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [expandedCatTypes, setExpandedCatTypes] = useState({});
  const [newItemForm, setNewItemForm] = useState(null);
  const [editingItem, setEditingItem] = useState(null); // { id, ...fields }
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!onNavigationChange) return;
    if (selectedCategory) {
      onNavigationChange({ onBack: () => setSelectedCategory(null) });
    } else if (selectedStation) {
      onNavigationChange({ onBack: () => setSelectedStation(null) });
    } else {
      onNavigationChange({ onBack: null });
    }
  }, [selectedStation, selectedCategory]);

  const { data: categories = [] } = useQuery({
    queryKey: ['check-categories-admin', selectedStation?.id],
    queryFn: () => base44.entities.CheckCategory.filter({ station_id: selectedStation.id, is_active: true }, 'order'),
    enabled: !!selectedStation,
  });

  const { data: items = [] } = useQuery({
    queryKey: ['check-items-admin', selectedCategory?.id],
    queryFn: () => base44.entities.CheckItem.filter({ category_id: selectedCategory.id, is_active: true }, 'order'),
    enabled: !!selectedCategory,
  });

  const { data: apparatusList = [] } = useQuery({
    queryKey: ['apparatus-list'],
    queryFn: () => base44.entities.Apparatus.list('unit_id'),
    staleTime: 5 * 60 * 1000,
  });

  const invalidateItems = () => queryClient.invalidateQueries({ queryKey: ['check-items-admin', selectedCategory?.id] });

  const addItemMutation = useMutation({
    mutationFn: (item) => base44.entities.CheckItem.create({ ...item, category_id: selectedCategory.id, is_active: true }),
    onSuccess: () => { invalidateItems(); setNewItemForm(null); toast.success('Item added'); },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckItem.delete(id),
    onSuccess: () => { invalidateItems(); toast.success('Item deleted'); },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CheckItem.update(id, data),
    onSuccess: () => { invalidateItems(); setEditingItem(null); toast.success('Item updated'); },
  });

  const loadTemplateMutation = useMutation({
    mutationFn: async () => {
      const apparatus = apparatusList.find(a => a.check_category_id === selectedCategory?.id);
      const apparatusType = apparatus?.type || 'Engine';
      const template = APPARATUS_TEMPLATES[apparatusType] || APPARATUS_TEMPLATES['Engine'];

      // Delete existing items first
      await Promise.all(items.map(i => base44.entities.CheckItem.delete(i.id)));

      // Create new items from template
      await Promise.all(template.map(item =>
        base44.entities.CheckItem.create({
          ...item,
          category_id: selectedCategory.id,
          station_id: selectedStation.id,
          is_active: true,
        })
      ));
    },
    onSuccess: () => { invalidateItems(); toast.success('Template loaded successfully'); },
  });

  // Group items by category_type → subcategory
  const groupedItems = items.reduce((acc, item) => {
    const cat = item.category_type || 'other';
    const sub = item.subcategory || 'General';
    if (!acc[cat]) acc[cat] = {};
    if (!acc[cat][sub]) acc[cat][sub] = [];
    acc[cat][sub].push(item);
    return acc;
  }, {});

  const toggleCatType = (ct) => setExpandedCatTypes(prev => ({ ...prev, [ct]: !prev[ct] }));

  if (!selectedStation) {
    return (
      <div className="space-y-6">
        {/* Check Items Setup */}
        <GlassCard className="p-4 border-indigo-500/20 bg-indigo-500/5">
          <div className="flex items-center gap-3">
            <Settings className="w-6 h-6 text-indigo-400" />
            <div>
              <h2 className="text-lg font-bold text-white">Apparatus Check Items</h2>
              <p className="text-slate-400 text-sm">Configure check items for each apparatus</p>
            </div>
          </div>
        </GlassCard>
        <ScbaMasterList editable />

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          {stations.map(s => (
            <GlassCard key={s.id} className="p-4 cursor-pointer hover:bg-slate-800/50 transition-colors border border-slate-700/50" onClick={() => setSelectedStation(s)}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-white font-semibold">{s.name}</p>
                  <p className="text-slate-400 text-xs mt-1">Station {s.number}</p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400" />
              </div>
            </GlassCard>
          ))}
        </div>

        {/* Alerts Manager */}
        <ChecklistAlertManager collapsed={false} onToggle={() => {}} />

        {/* Narcotics Admin */}
        <NarcoticsAdmin stations={stations} currentUser={currentUser} />
      </div>
    );
  }

  if (!selectedCategory) {
    return (
      <div className="space-y-4">
        <h2 className="text-white font-bold text-lg">{selectedStation.name} — Select Apparatus</h2>
        <div className="grid md:grid-cols-2 gap-3">
          {categories.map(cat => (
            <GlassCard key={cat.id} className="p-4 cursor-pointer hover:bg-slate-800/50 transition-colors border border-slate-700/50" onClick={() => setSelectedCategory(cat)}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-white font-semibold">{cat.name}</p>
                  <p className="text-slate-400 text-xs mt-1 capitalize">{cat.check_frequency} checks</p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400" />
              </div>
            </GlassCard>
          ))}
        </div>
        {categories.length === 0 && (
          <p className="text-slate-500 text-sm text-center py-6">No apparatus found. Add apparatus in Admin → Department Setup → Apparatus.</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-white font-bold text-lg">{selectedCategory.name}</h2>
        <Button
          size="sm"
          onClick={() => { if (window.confirm('This will replace ALL existing check items with the standard NFPA template. Continue?')) loadTemplateMutation.mutate(); }}
          disabled={loadTemplateMutation.isPending}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          <Download className="w-4 h-4 mr-1" />
          {loadTemplateMutation.isPending ? 'Loading...' : 'Load NFPA Template'}
        </Button>
      </div>

      {/* Grouped items */}
      {CATEGORY_TYPES.filter(ct => groupedItems[ct.value]).map(ct => (
        <GlassCard key={ct.value} className="overflow-hidden border border-slate-700/50">
          <button
            className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-800/30 transition-colors"
            onClick={() => toggleCatType(ct.value)}
          >
            <div className="flex items-center gap-2">
              <span>{ct.icon}</span>
              <span className="text-white font-semibold">{ct.label}</span>
              <span className="text-xs text-slate-400">
                ({Object.values(groupedItems[ct.value] || {}).flat().length} items)
              </span>
            </div>
            {expandedCatTypes[ct.value] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>

          {expandedCatTypes[ct.value] && (
            <div className="border-t border-slate-700/50 divide-y divide-slate-700/30">
              {Object.entries(groupedItems[ct.value] || {}).map(([sub, subItems]) => (
                <div key={sub} className="px-4 py-3">
                  <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">{sub}</p>
                  <div className="space-y-1">
                    {subItems.map(item => (
                      editingItem?.id === item.id ? (
                        <div key={item.id} className="p-2 rounded-lg bg-slate-800/60 border border-blue-500/30 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <Input placeholder="Label" value={editingItem.label || ''} onChange={e => setEditingItem(p => ({ ...p, label: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-xs h-7" />
                            <Input placeholder="Name (key)" value={editingItem.name || ''} onChange={e => setEditingItem(p => ({ ...p, name: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-xs h-7" />
                            <select value={editingItem.category_type || ''} onChange={e => setEditingItem(p => ({ ...p, category_type: e.target.value }))} className="bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-7 text-xs">
                              {CATEGORY_TYPES.map(ct => <option key={ct.value} value={ct.value}>{ct.label}</option>)}
                            </select>
                            <Input placeholder="Subcategory" value={editingItem.subcategory || ''} onChange={e => setEditingItem(p => ({ ...p, subcategory: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-xs h-7" />
                            <select value={editingItem.input_type || 'pass_fail'} onChange={e => setEditingItem(p => ({ ...p, input_type: e.target.value }))} className="bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-7 text-xs">
                              <option value="pass_fail">Pass / Fail</option>
                              <option value="numeric">Numeric</option>
                              <option value="text">Text</option>
                            </select>
                            {editingItem.input_type === 'numeric' && (
                              <Input placeholder="Unit (PSI, mi...)" value={editingItem.unit || ''} onChange={e => setEditingItem(p => ({ ...p, unit: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-xs h-7" />
                            )}
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => updateItemMutation.mutate({ id: editingItem.id, data: editingItem })} className="flex items-center gap-1 px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs rounded-md">
                              <Check className="w-3 h-3" /> Save
                            </button>
                            <button onClick={() => setEditingItem(null)} className="flex items-center gap-1 px-2 py-1 bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs rounded-md">
                              <X className="w-3 h-3" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div key={item.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800/30 group">
                          <div className="flex-1">
                            <span className="text-sm text-slate-200">{item.label}</span>
                            {item.unit && <span className="text-xs text-slate-500 ml-2">({item.unit})</span>}
                            <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${item.input_type === 'numeric' ? 'bg-blue-500/20 text-blue-300' : 'bg-green-500/20 text-green-300'}`}>
                              {item.input_type}
                            </span>
                            <span className="ml-1 text-xs text-slate-600">{item.subcategory}</span>
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                            <button onClick={() => setEditingItem({ ...item })} className="p-1 hover:bg-blue-500/20 rounded text-blue-400">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => deleteItemMutation.mutate(item.id)} className="p-1 hover:bg-red-500/20 rounded text-red-400">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      ))}

      {/* Add custom item */}
      {newItemForm ? (
        <GlassCard className="p-4 border border-blue-500/30 space-y-3">
          <p className="text-blue-300 text-sm font-semibold">New Check Item</p>
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Label (displayed to user)" value={newItemForm.label || ''} onChange={e => setNewItemForm(p => ({ ...p, label: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
            <Input placeholder="Name (internal key)" value={newItemForm.name || ''} onChange={e => setNewItemForm(p => ({ ...p, name: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
            <select value={newItemForm.category_type || ''} onChange={e => setNewItemForm(p => ({ ...p, category_type: e.target.value }))} className="bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
              <option value="">Select Category</option>
              {CATEGORY_TYPES.map(ct => <option key={ct.value} value={ct.value}>{ct.label}</option>)}
            </select>
            <Input placeholder="Subcategory" value={newItemForm.subcategory || ''} onChange={e => setNewItemForm(p => ({ ...p, subcategory: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
            <select value={newItemForm.input_type || 'pass_fail'} onChange={e => setNewItemForm(p => ({ ...p, input_type: e.target.value }))} className="bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-sm">
              <option value="pass_fail">Pass / Fail</option>
              <option value="numeric">Numeric</option>
              <option value="text">Text</option>
            </select>
            {newItemForm.input_type === 'numeric' && (
              <Input placeholder="Unit (PSI, mi, %...)" value={newItemForm.unit || ''} onChange={e => setNewItemForm(p => ({ ...p, unit: e.target.value }))} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
            )}
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => addItemMutation.mutate(newItemForm)} disabled={!newItemForm.label || !newItemForm.name || !newItemForm.category_type} className="bg-emerald-600 hover:bg-emerald-700 h-8">Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setNewItemForm(null)} className="h-8 text-slate-400">Cancel</Button>
          </div>
        </GlassCard>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setNewItemForm({ input_type: 'pass_fail' })} className="border-slate-700 text-slate-300">
          <Plus className="w-4 h-4 mr-1" /> Add Custom Item
        </Button>
      )}

      {items.length === 0 && !loadTemplateMutation.isPending && (
        <GlassCard className="p-6 text-center">
          <p className="text-slate-400 mb-3">No check items yet.</p>
          <p className="text-slate-500 text-sm">Use "Load NFPA Template" to get started quickly.</p>
        </GlassCard>
      )}
    </div>
  );
}