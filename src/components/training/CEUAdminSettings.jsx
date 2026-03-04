import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Plus, Trash2, ChevronDown, ChevronRight, Award, X } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';

const DEFAULT_CATEGORIES = [
  { name: 'EMS', color: 'blue', description: 'Emergency Medical Services training', uses_cert_levels: true, sub_types: [] },
  { name: 'Fire', color: 'red', description: 'Firefighting and suppression', uses_cert_levels: false, required_hours: 8, sub_types: [] },
  { name: 'HazMat', color: 'yellow', description: 'Hazardous Materials operations', uses_cert_levels: false, required_hours: 4, sub_types: [] },
  { name: 'TRT', color: 'purple', description: 'Technical Rescue Team training', uses_cert_levels: false, required_hours: 4, sub_types: [] },
  { name: 'General', color: 'slate', description: 'General department training', uses_cert_levels: false, required_hours: 2, sub_types: [] },
  { name: 'Leadership', color: 'green', description: 'Leadership and command development', uses_cert_levels: false, required_hours: 4, sub_types: [] },
];

export default function CEUAdminSettings() {
  const queryClient = useQueryClient();
  const [newCategory, setNewCategory] = useState({ name: '', description: '', color: 'blue', uses_cert_levels: false, required_hours: 0, sub_types: [] });
  const [newSubType, setNewSubType] = useState({});
  const [subTypeHours, setSubTypeHours] = useState({});
  const [subTypeCertLevel, setSubTypeCertLevel] = useState({});
  const [expandedCat, setExpandedCat] = useState(null);
  const [newGroup, setNewGroup] = useState({ name: '', description: '', required_certifications: [] });
  const [newGroupCert, setNewGroupCert] = useState({});

  const { data: settingsList = [], isLoading } = useQuery({
    queryKey: ['ceu-settings'],
    queryFn: () => base44.entities.CEUSettings.list(),
  });

  const { data: careerGroups = [] } = useQuery({
    queryKey: ['career-development-groups'],
    queryFn: () => base44.entities.CareerDevelopmentGroup.list(),
  });

  const categorySetting = settingsList.find(s => s.setting_key === 'categories');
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

  const handleAddCategory = () => {
    if (!newCategory.name.trim()) {
      toast.error('Please enter category name');
      return;
    }
    if (!newCategory.uses_cert_levels && newCategory.required_hours <= 0) {
      toast.error('Please enter required hours (or enable cert levels)');
      return;
    }
    const updated = [...currentCategories, { ...newCategory, name: newCategory.name.trim(), sub_types: [] }];
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
    setNewCategory({ name: '', description: '', color: 'blue', uses_cert_levels: false, required_hours: 0, sub_types: [] });
  };

  const addGroupMutation = useMutation({
    mutationFn: async (data) => {
      return base44.entities.CareerDevelopmentGroup.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career-development-groups'] });
      setNewGroup({ name: '', description: '', required_certifications: [] });
      setNewGroupCert({});
      toast.success('Career development group created');
    }
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (id) => base44.entities.CareerDevelopmentGroup.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career-development-groups'] })
  });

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

  const handleRemoveSubType = (catName, subTypeName) => {
    const updated = currentCategories.map(c =>
      c.name === catName
        ? { ...c, sub_types: (c.sub_types || []).filter(s => (typeof s === 'string' ? s : s.name) !== subTypeName) }
        : c
    );
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
  };

  const handleRemoveCategory = (name) => {
    const updated = currentCategories.filter(c => c.name !== name);
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
  };

  const handleUpdateCategoryHours = (catName, hours) => {
    const updated = currentCategories.map(c =>
      c.name === catName ? { ...c, required_hours: parseFloat(hours) || 0 } : c
    );
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
  };

  const handleToggleCertLevels = (catName) => {
    const updated = currentCategories.map(c =>
      c.name === catName ? { ...c, uses_cert_levels: !c.uses_cert_levels } : c
    );
    saveMutation.mutate({ key: 'categories', value: { list: updated } });
  };

  const handleAddSubTypeWithHours = (catName) => {
    const val = (newSubType[catName] || '').trim();
    const cat = currentCategories.find(c => c.name === catName);
    if (!val) {
      toast.error('Please enter subcategory name');
      return;
    }
    
    if (cat?.uses_cert_levels) {
      // For cert level categories, split EMT/Paramedic
      const emtHours = parseFloat(subTypeHours[`${catName}-emt`] || 0);
      const pmHours = parseFloat(subTypeHours[`${catName}-pm`] || 0);
      if (emtHours <= 0 && pmHours <= 0) {
        toast.error('Please enter at least one hour requirement');
        return;
      }
      const updated = currentCategories.map(c =>
        c.name === catName
          ? { ...c, sub_types: [...(c.sub_types || []), { name: val, emt_hours: emtHours, paramedic_hours: pmHours }] }
          : c
      );
      saveMutation.mutate({ key: 'categories', value: { list: updated } });
      setNewSubType(prev => ({ ...prev, [catName]: '' }));
      setSubTypeHours(prev => ({ ...prev, [`${catName}-emt`]: 0, [`${catName}-pm`]: 0 }));
    } else {
      const hours = parseFloat(subTypeHours[catName] || 0);
      if (hours <= 0) {
        toast.error('Please enter required hours');
        return;
      }
      const updated = currentCategories.map(c =>
        c.name === catName
          ? { ...c, sub_types: [...(c.sub_types || []), { name: val, required_hours: hours }] }
          : c
      );
      saveMutation.mutate({ key: 'categories', value: { list: updated } });
      setNewSubType(prev => ({ ...prev, [catName]: '' }));
      setSubTypeHours(prev => ({ ...prev, [catName]: 0 }));
    }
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
       {/* CEU Categories */}
      <GlassCard padding="p-5">
        <h3 className="text-white font-semibold flex items-center gap-2 mb-4">
          <Settings className="w-4 h-4 text-amber-400" /> CEU Categories & Hour Requirements
        </h3>
        <p className="text-slate-400 text-sm mb-4">Manage training categories, set required hours, and define subcategories with individual hour requirements.</p>

        <div className="space-y-2 mb-4">
          {currentCategories.map(cat => {
            const totalEMT = (cat.sub_types || []).reduce((sum, st) => sum + (st.emt_hours || 0), 0);
            const totalPM = (cat.sub_types || []).reduce((sum, st) => sum + (st.paramedic_hours || 0), 0);
            return (
            <div key={cat.name} className="bg-slate-800/50 rounded-lg overflow-hidden border border-white/5">
              <div className="flex items-center gap-3 px-3 py-2.5">
                <button onClick={() => setExpandedCat(expandedCat === cat.name ? null : cat.name)} className="text-slate-400 hover:text-white">
                  {expandedCat === cat.name ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
                <span className={`text-xs px-2 py-0.5 rounded border font-medium ${colorPreview[cat.color] || colorPreview.slate}`}>{cat.name}</span>
                <div className="flex-1 flex items-center justify-between">
                  <div>
                    <span className="text-slate-300 text-sm">{cat.description || '—'}</span>
                    {cat.uses_cert_levels ? (
                      <span className="text-xs text-slate-500 ml-2">• EMT: {totalEMT}h / PM: {totalPM}h {cat.sub_types?.length > 0 ? '(from subtypes)' : ''}</span>
                    ) : (
                      <span className="text-xs text-slate-500 ml-2">• {cat.required_hours || 0}h</span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500">{(cat.sub_types || []).length} sub</span>
                </div>
                <button onClick={() => handleRemoveCategory(cat.name)} className="text-slate-600 hover:text-red-400 transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {expandedCat === cat.name && (
                <div className="px-3 pb-3 border-t border-white/5 pt-3 space-y-4">
                  {!cat.uses_cert_levels && (
                    <div>
                      <Label className="text-slate-300 text-xs">Required Hours</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={cat.required_hours || 0}
                        onChange={e => handleUpdateCategoryHours(cat.name, e.target.value)}
                        className="bg-slate-700 border-slate-600 text-white mt-1 text-sm"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2 p-2 bg-slate-700/50 rounded border border-slate-600">
                    <input
                      type="checkbox"
                      id={`cert-level-${cat.name}`}
                      checked={cat.uses_cert_levels}
                      onChange={() => handleToggleCertLevels(cat.name)}
                      className="w-4 h-4"
                    />
                    <label htmlFor={`cert-level-${cat.name}`} className="text-xs text-slate-300 cursor-pointer">
                      Split by Certification Level (EMT/Paramedic)
                    </label>
                  </div>

                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">Sub-categories</p>
                    {(cat.sub_types || []).length === 0 && <p className="text-xs text-slate-500 italic">No sub-categories yet.</p>}
                    <div className="space-y-1.5">
                      {(cat.sub_types || []).map((st, idx) => {
                        const subName = typeof st === 'string' ? st : st.name;
                        const isEmtLevel = cat.uses_cert_levels && st.emt_hours !== undefined;
                        const emtHours = isEmtLevel ? st.emt_hours : 0;
                        const pmHours = isEmtLevel ? st.paramedic_hours : 0;
                        const simpleHours = isEmtLevel ? 0 : st.required_hours;
                        return (
                          <div key={idx} className="flex items-center gap-2 text-xs bg-slate-700 text-slate-300 px-2 py-1.5 rounded border border-white/10">
                            <span className="flex-1">{subName}</span>
                            {isEmtLevel ? (
                              <span className="text-slate-400">EMT: {emtHours}h / PM: {pmHours}h</span>
                            ) : (
                              <span className="text-slate-400">{simpleHours}h</span>
                            )}
                            <button onClick={() => handleRemoveSubType(cat.name, subName)} className="text-slate-500 hover:text-red-400">
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <p className="text-xs text-slate-400 font-semibold">Add Sub-category</p>
                    <Input
                      value={newSubType[cat.name] || ''}
                      onChange={e => setNewSubType(prev => ({ ...prev, [cat.name]: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && handleAddSubTypeWithHours(cat.name)}
                      className="bg-slate-700 border-slate-600 text-white text-xs h-8"
                      placeholder="e.g., Cardiac, Trauma…"
                    />
                    {cat.uses_cert_levels ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          min="0"
                          step="0.5"
                          value={subTypeHours[`${cat.name}-emt`] || 0}
                          onChange={e => setSubTypeHours(prev => ({ ...prev, [`${cat.name}-emt`]: e.target.value }))}
                          className="bg-slate-700 border-slate-600 text-white text-xs h-8"
                          placeholder="EMT hours"
                        />
                        <Input
                          type="number"
                          min="0"
                          step="0.5"
                          value={subTypeHours[`${cat.name}-pm`] || 0}
                          onChange={e => setSubTypeHours(prev => ({ ...prev, [`${cat.name}-pm`]: e.target.value }))}
                          className="bg-slate-700 border-slate-600 text-white text-xs h-8"
                          placeholder="PM hours"
                        />
                      </div>
                    ) : (
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={subTypeHours[cat.name] || 0}
                        onChange={e => setSubTypeHours(prev => ({ ...prev, [cat.name]: e.target.value }))}
                        className="bg-slate-700 border-slate-600 text-white text-xs h-8"
                        placeholder="Required hours"
                      />
                    )}
                    <Button size="sm" onClick={() => handleAddSubTypeWithHours(cat.name)} disabled={!newSubType[cat.name]?.trim()} className="w-full bg-slate-600 hover:bg-slate-500 h-8">
                      <Plus className="w-3 h-3 mr-1" /> Add Sub-category
                    </Button>
                  </div>
                </div>
              )}
            </div>
            );
          })}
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
             <div className="flex items-center gap-2 p-2 bg-slate-700/50 rounded border border-slate-600">
               <input
                 type="checkbox"
                 id="new-cert-level"
                 checked={newCategory.uses_cert_levels}
                 onChange={e => setNewCategory({ ...newCategory, uses_cert_levels: e.target.checked })}
                 className="w-4 h-4"
               />
               <label htmlFor="new-cert-level" className="text-xs text-slate-300 cursor-pointer">
                 Split by Certification Level
               </label>
             </div>
             {!newCategory.uses_cert_levels && (
               <div>
                 <Label className="text-slate-300 text-xs">Required Hours</Label>
                 <Input
                   type="number"
                   min="0"
                   step="0.5"
                   value={newCategory.required_hours}
                   onChange={e => setNewCategory({ ...newCategory, required_hours: e.target.value })}
                   className="bg-slate-800 border-slate-700 text-white mt-1"
                   placeholder="e.g., 8"
                 />
               </div>
             )}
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
             disabled={!newCategory.name.trim() || (newCategory.emt_hours <= 0 && newCategory.paramedic_hours <= 0) || saveMutation.isPending}
             className="mt-3 bg-amber-600 hover:bg-amber-700 text-white"
             size="sm"
           >
             <Plus className="w-3.5 h-3.5 mr-1" /> Add Category
           </Button>
           </div>
           </GlassCard>

           {/* Career Development Groups */}
           <GlassCard padding="p-5">
           <h3 className="text-white font-semibold flex items-center gap-2 mb-4">
           <Award className="w-4 h-4 text-emerald-400" /> Career Development Paths
           </h3>
           <p className="text-slate-400 text-sm mb-4">Create certification groups to track career progression (e.g., Captain Promotion, Paramedic Certification).</p>

           <div className="space-y-2 mb-4">
           {careerGroups.map(group => (
             <div key={group.id} className="bg-slate-800/50 rounded-lg overflow-hidden border border-white/5 p-3">
               <div className="flex items-center justify-between mb-2">
                 <div className="flex-1">
                   <p className="font-semibold text-white">{group.name}</p>
                   <p className="text-xs text-slate-400">{group.description}</p>
                 </div>
                 <button onClick={() => deleteGroupMutation.mutate(group.id)} className="text-slate-600 hover:text-red-400 transition-colors">
                   <Trash2 className="w-3.5 h-3.5" />
                 </button>
               </div>
               {group.required_certifications?.length > 0 && (
                 <div className="flex flex-wrap gap-1">
                   {group.required_certifications.map((cert, idx) => (
                     <span key={idx} className="text-xs bg-slate-700 text-slate-200 px-2 py-1 rounded">{cert.certification_name}</span>
                   ))}
                 </div>
               )}
             </div>
           ))}
           </div>

           <div className="border-t border-white/5 pt-4">
           <p className="text-xs text-slate-400 uppercase font-semibold mb-3">Create New Group</p>
           <div className="grid grid-cols-1 gap-2">
             <div>
               <Label className="text-slate-300 text-xs">Group Name</Label>
               <Input
                 value={newGroup.name}
                 onChange={e => setNewGroup({ ...newGroup, name: e.target.value })}
                 className="bg-slate-800 border-slate-700 text-white mt-1"
                 placeholder="e.g., Captain Promotion, Paramedic Certification"
               />
             </div>
             <div>
               <Label className="text-slate-300 text-xs">Description</Label>
               <Input
                 value={newGroup.description}
                 onChange={e => setNewGroup({ ...newGroup, description: e.target.value })}
                 className="bg-slate-800 border-slate-700 text-white mt-1"
                 placeholder="What is the purpose of this group?"
               />
             </div>
             <div>
               <Label className="text-slate-300 text-xs">Add Required Certification</Label>
               <div className="flex gap-2 mt-1">
                 <Input
                   value={newGroupCert.name || ''}
                   onChange={e => setNewGroupCert({ ...newGroupCert, name: e.target.value })}
                   className="bg-slate-800 border-slate-700 text-white text-xs flex-1"
                   placeholder="Certification name"
                 />
                 <Input
                   value={newGroupCert.body || ''}
                   onChange={e => setNewGroupCert({ ...newGroupCert, body: e.target.value })}
                   className="bg-slate-800 border-slate-700 text-white text-xs flex-1"
                   placeholder="Certifying body (optional)"
                 />
                 <Button
                   size="sm"
                   onClick={() => {
                     if (!newGroupCert.name?.trim()) return;
                     setNewGroup(prev => ({
                       ...prev,
                       required_certifications: [
                         ...prev.required_certifications,
                         { certification_name: newGroupCert.name, certifying_body: newGroupCert.body || '' }
                       ]
                     }));
                     setNewGroupCert({});
                   }}
                   className="bg-slate-600 hover:bg-slate-500 h-8"
                 >
                   <Plus className="w-3 h-3" />
                 </Button>
               </div>
             </div>
             {newGroup.required_certifications.length > 0 && (
               <div className="bg-slate-700/50 rounded p-2 space-y-1">
                 {newGroup.required_certifications.map((cert, idx) => (
                   <div key={idx} className="flex items-center justify-between text-xs bg-slate-700 px-2 py-1 rounded">
                     <span>{cert.certification_name}</span>
                     <button
                       onClick={() => setNewGroup(prev => ({
                         ...prev,
                         required_certifications: prev.required_certifications.filter((_, i) => i !== idx)
                       }))}
                       className="text-slate-500 hover:text-red-400"
                     >
                       <X className="w-2.5 h-2.5" />
                     </button>
                   </div>
                 ))}
               </div>
             )}
           </div>
           <Button
             onClick={() => {
               if (!newGroup.name.trim()) {
                 toast.error('Please enter a group name');
                 return;
               }
               addGroupMutation.mutate(newGroup);
             }}
             disabled={!newGroup.name.trim() || addGroupMutation.isPending}
             className="mt-3 bg-emerald-600 hover:bg-emerald-700 text-white"
             size="sm"
           >
             <Plus className="w-3.5 h-3.5 mr-1" /> Create Group
           </Button>
           </div>
           </GlassCard>
           </div>
           );
           }