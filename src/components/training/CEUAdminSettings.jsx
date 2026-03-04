import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Plus, Trash2, Save, ChevronDown, ChevronRight, Pencil } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';

const DEFAULT_HOUR_REQUIREMENTS = {
  EMS: 24,
  Fire: 12,
  HazMat: 8,
  TRT: 8,
  General: 4,
  Leadership: 4,
  total: 48,
};

const DEFAULT_CATEGORIES = [
  { name: 'EMS', color: 'blue', description: 'Emergency Medical Services training', sub_types: [] },
  { name: 'Fire', color: 'red', description: 'Firefighting and suppression', sub_types: [] },
  { name: 'HazMat', color: 'yellow', description: 'Hazardous Materials operations', sub_types: [] },
  { name: 'TRT', color: 'purple', description: 'Technical Rescue Team training', sub_types: [] },
  { name: 'General', color: 'slate', description: 'General department training', sub_types: [] },
  { name: 'Leadership', color: 'green', description: 'Leadership and command development', sub_types: [] },
];

export default function CEUAdminSettings() {
  const queryClient = useQueryClient();
  const [newCategory, setNewCategory] = useState({ name: '', description: '', color: 'blue', sub_types: [] });
  const [newSubType, setNewSubType] = useState({});  // { [catName]: string }
  const [expandedCat, setExpandedCat] = useState(null);
  const [hourReqs, setHourReqs] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [showSubcatModal, setShowSubcatModal] = useState(false);
  const [editingSubcat, setEditingSubcat] = useState(null);
  const [subcatForm, setSubcatForm] = useState({ name: '', description: '', training_type: 'EMS', cert_level: 'Both', required_hours: '', keywords: '' });

  const { data: settingsList = [], isLoading } = useQuery({
    queryKey: ['ceu-settings'],
    queryFn: () => base44.entities.CEUSettings.list(),
    onSuccess: (data) => {
      const hourSetting = data.find(s => s.setting_key === 'hour_requirements');
      if (hourSetting && !dirty) {
        setHourReqs(hourSetting.setting_value);
      }
    }
  });

  const { data: subcategories = [] } = useQuery({
    queryKey: ['ceu-subcategories'],
    queryFn: () => base44.entities.CEUSubcategory.list()
  });

  const hourSetting = settingsList.find(s => s.setting_key === 'hour_requirements');
  const categorySetting = settingsList.find(s => s.setting_key === 'categories');

  const currentHours = hourReqs || hourSetting?.setting_value || DEFAULT_HOUR_REQUIREMENTS;
  const currentCategories = categorySetting?.setting_value?.list || DEFAULT_CATEGORIES;

  const saveMutation = useMutation({
    mutationFn: async ({ key, value }) => {
      const existing = settingsList.find(s => s.setting_key === key);
      if (existing) {
        return base44.entities.CEUSettings.update(existing.id, { setting_value: value });
      } else {
        return base44.entities.CEUSettings.create({ setting_key: key, setting_value: value });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['ceu-settings']);
      toast.success('Settings saved');
      setDirty(false);
    }
  });

  const saveSubcatMutation = useMutation({
    mutationFn: async (data) => {
      const keywordsArray = data.keywords.split(',').map(k => k.trim()).filter(k => k);
      if (editingSubcat) {
        return base44.entities.CEUSubcategory.update(editingSubcat.id, {
          ...data,
          keywords: keywordsArray,
          required_hours: parseFloat(data.required_hours)
        });
      }
      return base44.entities.CEUSubcategory.create({
        ...data,
        keywords: keywordsArray,
        required_hours: parseFloat(data.required_hours)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ceu-subcategories'] });
      setShowSubcatModal(false);
      setEditingSubcat(null);
      setSubcatForm({ name: '', description: '', training_type: 'EMS', cert_level: 'Both', required_hours: '', keywords: '' });
      toast.success(editingSubcat ? 'Subcategory updated' : 'Subcategory created');
    }
  });

  const deleteSubcatMutation = useMutation({
    mutationFn: (id) => base44.entities.CEUSubcategory.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ceu-subcategories'] });
      toast.success('Subcategory deleted');
    }
  });

  const handleEditSubcat = (sub) => {
    setEditingSubcat(sub);
    setSubcatForm({
      name: sub.name,
      description: sub.description || '',
      training_type: sub.training_type,
      cert_level: sub.cert_level,
      required_hours: String(sub.required_hours),
      keywords: (sub.keywords || []).join(', ')
    });
    setShowSubcatModal(true);
  };

  const handleAddSubcat = () => {
    setEditingSubcat(null);
    setSubcatForm({ name: '', description: '', training_type: 'EMS', cert_level: 'Both', required_hours: '', keywords: '' });
    setShowSubcatModal(true);
  };

  const handleSaveHours = () => {
    saveMutation.mutate({ key: 'hour_requirements', value: currentHours });
  };

  const handleAddCategory = () => {
    if (!newCategory.name.trim()) return;
    const updated = [...currentCategories, { ...newCategory, name: newCategory.name.trim(), sub_types: [] }];
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
    setNewCategory({ name: '', description: '', color: 'blue', sub_types: [] });
  };

  const handleAddSubType = (catName) => {
    const val = (newSubType[catName] || '').trim();
    if (!val) return;
    const updated = currentCategories.map(c =>
      c.name === catName
        ? { ...c, sub_types: [...(c.sub_types || []), val] }
        : c
    );
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
    setNewSubType(prev => ({ ...prev, [catName]: '' }));
  };

  const handleRemoveSubType = (catName, subType) => {
    const updated = currentCategories.map(c =>
      c.name === catName
        ? { ...c, sub_types: (c.sub_types || []).filter(s => s !== subType) }
        : c
    );
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
  };

  const handleRemoveCategory = (name) => {
    const updated = currentCategories.filter(c => c.name !== name);
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
  };

  const updateHour = (key, val) => {
    setHourReqs(prev => ({ ...(prev || currentHours), [key]: parseFloat(val) || 0 }));
    setDirty(true);
  };

  const colorOptions = ['blue', 'red', 'yellow', 'purple', 'slate', 'green', 'orange', 'pink', 'teal', 'indigo'];

  const colorPreview = {
    blue: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    red: 'bg-red-500/20 text-red-300 border-red-500/30',
    yellow: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
    purple: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    slate: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
    green: 'bg-green-500/20 text-green-300 border-green-500/30',
    orange: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
    pink: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
    teal: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
    indigo: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  };

  return (
    <div className="space-y-6">
      {/* Subcategories for Hour Tracking */}
      <GlassCard padding="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <Settings className="w-4 h-4 text-cyan-400" /> CEU Subcategories
          </h3>
          <Button size="sm" onClick={handleAddSubcat} className="bg-cyan-600 hover:bg-cyan-700">
            <Plus className="w-3.5 h-3.5 mr-1" /> Add
          </Button>
        </div>
        <p className="text-slate-400 text-sm mb-4">Define subcategories for tracking hours (e.g., Cardiac, Trauma). Keywords auto-assign training to these categories.</p>
        
        {subcategories.length === 0 ? (
          <p className="text-slate-500 italic text-sm">No subcategories yet.</p>
        ) : (
          <div className="space-y-2">
            {subcategories.map(sub => (
              <div key={sub.id} className="bg-slate-800/50 rounded-lg p-3 border border-white/5 flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold text-white text-sm">{sub.name}</p>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">{sub.cert_level}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">{sub.required_hours}h</span>
                  </div>
                  {sub.description && <p className="text-xs text-slate-400 mb-1">{sub.description}</p>}
                  {sub.keywords?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {sub.keywords.map(kw => (
                        <span key={kw} className="text-xs bg-slate-700/50 text-slate-400 px-1.5 py-0.5 rounded">{kw}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-1 flex-shrink-0 ml-2">
                  <button onClick={() => handleEditSubcat(sub)} className="text-slate-500 hover:text-cyan-400 p-1">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteSubcatMutation.mutate(sub.id)} className="text-slate-600 hover:text-red-400 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Hour Requirements */}
      <GlassCard padding="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <Settings className="w-4 h-4 text-amber-400" /> Annual Hour Requirements
          </h3>
          <Button
            size="sm"
            onClick={handleSaveHours}
            disabled={!dirty || saveMutation.isPending}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Save className="w-3.5 h-3.5 mr-1" /> {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
        <p className="text-slate-400 text-sm mb-4">Set the minimum required CEU hours per category per year. Members below these thresholds will be flagged.</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-slate-300 text-xs">Total Hours (all categories)</Label>
            <Input
              type="number"
              min="0"
              step="1"
              value={currentHours.total ?? 48}
              onChange={e => updateHour('total', e.target.value)}
              className="bg-slate-800 border-slate-700 text-white mt-1"
            />
          </div>
          {currentCategories.map(cat => (
            <div key={cat.name}>
              <Label className="text-slate-300 text-xs">{cat.name} Hours</Label>
              <Input
                type="number"
                min="0"
                step="0.5"
                value={currentHours[cat.name] ?? 0}
                onChange={e => updateHour(cat.name, e.target.value)}
                className="bg-slate-800 border-slate-700 text-white mt-1"
              />
            </div>
          ))}
        </div>
        {dirty && <p className="text-amber-400 text-xs mt-3">* You have unsaved changes</p>}
      </GlassCard>

      {/* CEU Categories */}
      <GlassCard padding="p-5">
        <h3 className="text-white font-semibold flex items-center gap-2 mb-4">
          <Settings className="w-4 h-4 text-amber-400" /> CEU Categories
        </h3>
        <p className="text-slate-400 text-sm mb-4">Manage the training categories available when logging CEUs.</p>

        <div className="space-y-2 mb-4">
          {currentCategories.map(cat => (
            <div key={cat.name} className="bg-slate-800/50 rounded-lg overflow-hidden border border-white/5">
              <div className="flex items-center gap-3 px-3 py-2.5">
                <button onClick={() => setExpandedCat(expandedCat === cat.name ? null : cat.name)} className="text-slate-400 hover:text-white">
                  {expandedCat === cat.name ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
                <span className={`text-xs px-2 py-0.5 rounded border font-medium ${colorPreview[cat.color] || colorPreview.slate}`}>{cat.name}</span>
                <span className="text-slate-300 text-sm flex-1">{cat.description || '—'}</span>
                <span className="text-xs text-slate-500">{(cat.sub_types || []).length} sub</span>
                <button onClick={() => handleRemoveCategory(cat.name)} className="text-slate-600 hover:text-red-400 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {expandedCat === cat.name && (
                <div className="px-3 pb-3 border-t border-white/5 pt-2 space-y-2">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest">Sub-categories</p>
                  {(cat.sub_types || []).length === 0 && <p className="text-xs text-slate-500 italic">No sub-categories yet.</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {(cat.sub_types || []).map(st => (
                      <span key={st} className="flex items-center gap-1 text-xs bg-slate-700 text-slate-300 px-2 py-1 rounded-full border border-white/10">
                        {st}
                        <button onClick={() => handleRemoveSubType(cat.name, st)} className="text-slate-500 hover:text-red-400 ml-0.5">
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-2">
                    <Input
                      value={newSubType[cat.name] || ''}
                      onChange={e => setNewSubType(prev => ({ ...prev, [cat.name]: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && handleAddSubType(cat.name)}
                      className="bg-slate-700 border-slate-600 text-white text-xs h-8"
                      placeholder="e.g., Cardiac, Trauma…"
                    />
                    <Button size="sm" onClick={() => handleAddSubType(cat.name)} disabled={!newSubType[cat.name]?.trim()} className="bg-slate-600 hover:bg-slate-500 h-8 px-3">
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-white/5 pt-4">
          <p className="text-xs text-slate-400 uppercase font-semibold mb-3">Add New Category</p>
          <div className="grid grid-cols-1 gap-2">
            <div>
              <Label className="text-slate-300 text-xs">Category Name</Label>
              <Input
                value={newCategory.name}
                onChange={e => setNewCategory({ ...newCategory, name: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="e.g., Wildland"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Description</Label>
              <Input
                value={newCategory.description}
                onChange={e => setNewCategory({ ...newCategory, description: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="Short description"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Color</Label>
              <Select value={newCategory.color} onValueChange={v => setNewCategory({ ...newCategory, color: v })}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {colorOptions.map(c => (
                    <SelectItem key={c} value={c} className="text-white capitalize">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            onClick={handleAddCategory}
            disabled={!newCategory.name.trim() || saveMutation.isPending}
            className="mt-3 bg-amber-600 hover:bg-amber-700 text-white"
            size="sm"
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> Add Category
          </Button>
        </div>
      </GlassCard>

      {/* Subcategory Modal */}
      <Dialog open={showSubcatModal} onOpenChange={setShowSubcatModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md w-[95vw]">
          <DialogHeader>
            <DialogTitle>{editingSubcat ? 'Edit Subcategory' : 'Add Subcategory'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-slate-300">Name</Label>
              <Input
                value={subcatForm.name}
                onChange={e => setSubcatForm({ ...subcatForm, name: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="e.g., Cardiac Management"
              />
            </div>
            <div>
              <Label className="text-slate-300">Description</Label>
              <Input
                value={subcatForm.description}
                onChange={e => setSubcatForm({ ...subcatForm, description: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="Optional details"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Training Type</Label>
                <Select value={subcatForm.training_type} onValueChange={v => setSubcatForm({ ...subcatForm, training_type: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {['EMS', 'Fire', 'General'].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Cert Level</Label>
                <Select value={subcatForm.cert_level} onValueChange={v => setSubcatForm({ ...subcatForm, cert_level: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {['EMT', 'Paramedic', 'Both'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-slate-300">Required Hours/Year</Label>
              <Input
                type="number"
                step="0.5"
                min="0"
                value={subcatForm.required_hours}
                onChange={e => setSubcatForm({ ...subcatForm, required_hours: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
              />
            </div>
            <div>
              <Label className="text-slate-300">Keywords (comma-separated)</Label>
              <Input
                value={subcatForm.keywords}
                onChange={e => setSubcatForm({ ...subcatForm, keywords: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="cardiac, heart, STEMI, ACS"
              />
            </div>
            <Button
              onClick={() => saveSubcatMutation.mutate(subcatForm)}
              disabled={!subcatForm.name || !subcatForm.required_hours || saveSubcatMutation.isPending}
              className="w-full bg-cyan-600 hover:bg-cyan-700"
            >
              {saveSubcatMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}