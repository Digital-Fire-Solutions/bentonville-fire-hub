import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, ChevronDown, ChevronRight, FolderOpen } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';

const DEFAULT_RESOURCE_CATEGORIES = [
  { name: 'EMS', color: 'blue', subcategories: ['Airway', 'Cardiac', 'Trauma', 'Pediatrics', 'OB/GYN', 'Medical'] },
  { name: 'Fire', color: 'red', subcategories: ['Suppression', 'Rescue', 'Overhaul', 'Ventilation'] },
  { name: 'HazMat', color: 'yellow', subcategories: ['Operations', 'Awareness', 'Technician'] },
  { name: 'TRT', color: 'purple', subcategories: ['Rope Rescue', 'Confined Space', 'Vehicle Extrication'] },
  { name: 'Leadership', color: 'green', subcategories: ['Command', 'Management'] },
  { name: 'General', color: 'slate', subcategories: [] },
];

const COLOR_PREVIEW = {
  blue: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  red: 'bg-red-500/20 text-red-300 border-red-500/30',
  yellow: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  purple: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  slate: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  green: 'bg-green-500/20 text-green-300 border-green-500/30',
  orange: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  teal: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
};

const COLOR_OPTIONS = Object.keys(COLOR_PREVIEW);

export function useResourceCategories() {
  const { data: settingsList = [] } = useQuery({
    queryKey: ['resource-category-settings'],
    queryFn: () => base44.entities.CEUSettings.filter({ setting_key: 'resource_categories' }),
    staleTime: 5 * 60 * 1000,
  });
  const setting = settingsList[0];
  return {
    categories: setting?.setting_value?.list || DEFAULT_RESOURCE_CATEGORIES,
    settingId: setting?.id,
  };
}

export default function ResourceCategorySettings() {
  const queryClient = useQueryClient();
  const [expandedCat, setExpandedCat] = useState(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('blue');
  const [newSubInputs, setNewSubInputs] = useState({});

  const { data: settingsList = [] } = useQuery({
    queryKey: ['resource-category-settings'],
    queryFn: () => base44.entities.CEUSettings.filter({ setting_key: 'resource_categories' }),
  });

  const setting = settingsList[0];
  const categories = setting?.setting_value?.list || DEFAULT_RESOURCE_CATEGORIES;

  const saveMutation = useMutation({
    mutationFn: async (newList) => {
      if (setting?.id) {
        return base44.entities.CEUSettings.update(setting.id, { setting_value: { list: newList } });
      } else {
        return base44.entities.CEUSettings.create({ setting_key: 'resource_categories', setting_value: { list: newList } });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['resource-category-settings']);
      toast.success('Resource categories saved');
    }
  });

  const addCategory = () => {
    if (!newCatName.trim()) return;
    saveMutation.mutate([...categories, { name: newCatName.trim(), color: newCatColor, subcategories: [] }]);
    setNewCatName('');
    setNewCatColor('blue');
  };

  const removeCategory = (name) => {
    saveMutation.mutate(categories.filter(c => c.name !== name));
  };

  const addSubcategory = (catName) => {
    const val = (newSubInputs[catName] || '').trim();
    if (!val) return;
    const updated = categories.map(c =>
      c.name === catName ? { ...c, subcategories: [...(c.subcategories || []), val] } : c
    );
    saveMutation.mutate(updated);
    setNewSubInputs(p => ({ ...p, [catName]: '' }));
  };

  const removeSubcategory = (catName, sub) => {
    const updated = categories.map(c =>
      c.name === catName ? { ...c, subcategories: (c.subcategories || []).filter(s => s !== sub) } : c
    );
    saveMutation.mutate(updated);
  };

  return (
    <GlassCard padding="p-5">
      <h3 className="text-white font-semibold flex items-center gap-2 mb-1">
        <FolderOpen className="w-4 h-4 text-emerald-400" /> Resource Library Categories
      </h3>
      <p className="text-slate-400 text-sm mb-4">Define categories and subcategories for organizing training resources.</p>

      <div className="space-y-2 mb-4">
        {categories.map(cat => (
          <div key={cat.name} className="bg-slate-800/50 rounded-lg overflow-hidden border border-white/5">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <button onClick={() => setExpandedCat(expandedCat === cat.name ? null : cat.name)} className="text-slate-400 hover:text-white">
                {expandedCat === cat.name ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
              <span className={`text-xs px-2 py-0.5 rounded border font-medium ${COLOR_PREVIEW[cat.color] || COLOR_PREVIEW.slate}`}>{cat.name}</span>
              <span className="text-slate-500 text-xs flex-1">{(cat.subcategories || []).length} subcategories</span>
              <button onClick={() => removeCategory(cat.name)} className="text-slate-600 hover:text-red-400 transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {expandedCat === cat.name && (
              <div className="px-3 pb-3 border-t border-white/5 pt-3 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(cat.subcategories || []).map(sub => (
                    <span key={sub} className="flex items-center gap-1 text-xs bg-slate-700 text-slate-300 px-2 py-1 rounded border border-white/10">
                      {sub}
                      <button onClick={() => removeSubcategory(cat.name, sub)} className="text-slate-500 hover:text-red-400 ml-0.5">
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                  {(cat.subcategories || []).length === 0 && <p className="text-xs text-slate-500 italic">No subcategories yet.</p>}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newSubInputs[cat.name] || ''}
                    onChange={e => setNewSubInputs(p => ({ ...p, [cat.name]: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && addSubcategory(cat.name)}
                    className="bg-slate-700 border-slate-600 text-white text-xs h-8 flex-1"
                    placeholder="New subcategory name…"
                  />
                  <Button size="sm" onClick={() => addSubcategory(cat.name)} disabled={!newSubInputs[cat.name]?.trim()} className="bg-slate-600 hover:bg-slate-500 h-8">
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
        <div className="flex gap-2 flex-wrap">
          <Input
            value={newCatName}
            onChange={e => setNewCatName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addCategory()}
            className="bg-slate-800 border-slate-700 text-white flex-1 min-w-32"
            placeholder="Category name…"
          />
          <select
            value={newCatColor}
            onChange={e => setNewCatColor(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-white rounded-md px-2 text-sm capitalize"
          >
            {COLOR_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <Button onClick={addCategory} disabled={!newCatName.trim() || saveMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="w-3.5 h-3.5 mr-1" /> Add
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}