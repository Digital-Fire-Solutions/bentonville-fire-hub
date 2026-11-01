import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Download } from 'lucide-react';
import { Button } from '../../ui/button';
import GlassCard from '../../ui/GlassCard';
import { toast } from 'sonner';
import { GEAR_COLORS, GEAR_STARTER_LIST } from '../../../constants/gearStarterList';
import GearCategoryForm from './GearCategoryForm';
import GearTypeForm from './GearTypeForm';

export default function GearManager() {
  const queryClient = useQueryClient();
  const [newCat, setNewCat] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [addingTypeTo, setAddingTypeTo] = useState(null);
  const [editingType, setEditingType] = useState(null);

  const { data: categories = [] } = useQuery({
    queryKey: ['gear-categories-all'],
    queryFn: () => base44.entities.GearCategory.list('order'),
  });

  const { data: types = [] } = useQuery({
    queryKey: ['gear-types-all'],
    queryFn: () => base44.entities.GearItemType.list('order'),
  });

  const refresh = () => {
    ['gear-categories-all', 'gear-types-all', 'gear-categories', 'gear-item-types'].forEach(k =>
      queryClient.invalidateQueries({ queryKey: [k] })
    );
  };

  const createCategory = useMutation({
    mutationFn: data => base44.entities.GearCategory.create({ ...data, is_active: true, order: categories.length }),
    onSuccess: () => { refresh(); setNewCat(false); toast.success('Category added'); },
  });

  const updateCategory = useMutation({
    mutationFn: ({ id, data }) => base44.entities.GearCategory.update(id, data),
    onSuccess: () => { refresh(); setEditingCat(null); toast.success('Category updated'); },
  });

  const deleteCategory = useMutation({
    mutationFn: async cat => {
      const catTypes = types.filter(t => t.category_id === cat.id);
      await Promise.all(
        catTypes.map(async t => {
          await base44.entities.GearItem.deleteMany({ item_type_id: t.id });
          await base44.entities.GearItemType.delete(t.id);
        })
      );
      return base44.entities.GearCategory.delete(cat.id);
    },
    onSuccess: () => { refresh(); toast.success('Category removed'); },
  });

  const createType = useMutation({
    mutationFn: ({ categoryId, data }) =>
      base44.entities.GearItemType.create({
        ...data,
        category_id: categoryId,
        is_active: true,
        order: types.filter(t => t.category_id === categoryId).length,
      }),
    onSuccess: () => { refresh(); setAddingTypeTo(null); toast.success('Item added'); },
  });

  const updateType = useMutation({
    mutationFn: ({ id, data }) => base44.entities.GearItemType.update(id, data),
    onSuccess: () => { refresh(); setEditingType(null); toast.success('Item updated'); },
  });

  const deleteType = useMutation({
    mutationFn: async type => {
      await base44.entities.GearItem.deleteMany({ item_type_id: type.id });
      return base44.entities.GearItemType.delete(type.id);
    },
    onSuccess: () => { refresh(); toast.success('Item removed'); },
  });

  const loadStarter = useMutation({
    mutationFn: async () => {
      for (const group of GEAR_STARTER_LIST) {
        const cat = await base44.entities.GearCategory.create({
          ...group.category,
          is_active: true,
          order: categories.length,
        });
        await base44.entities.GearItemType.bulkCreate(
          group.items.map((item, idx) => ({ ...item, category_id: cat.id, is_active: true, order: idx }))
        );
      }
    },
    onSuccess: () => { refresh(); toast.success('Starter gear list added'); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-white font-bold text-lg">Gear List Setup</h2>
          <p className="text-slate-400 text-xs">Every crew member fills out the same list. Add or remove anything here.</p>
        </div>
        <div className="flex gap-2">
          {categories.length === 0 && (
            <Button
              size="sm"
              onClick={() => { if (window.confirm('Add the starter list (SCBA, fire gear, EMS equipment)?')) loadStarter.mutate(); }}
              disabled={loadStarter.isPending}
              className="bg-slate-700 hover:bg-slate-600 h-8"
            >
              <Download className="w-4 h-4 mr-1" /> {loadStarter.isPending ? 'Adding...' : 'Starter List'}
            </Button>
          )}
          <Button size="sm" onClick={() => setNewCat(true)} className="bg-cyan-600 hover:bg-cyan-700 h-8">
            <Plus className="w-4 h-4 mr-1" /> Category
          </Button>
        </div>
      </div>

      {newCat && (
        <GearCategoryForm
          onSave={data => createCategory.mutate(data)}
          onCancel={() => setNewCat(false)}
          saving={createCategory.isPending}
        />
      )}

      {categories.map(cat => {
        const catTypes = types.filter(t => t.category_id === cat.id);
        const color = GEAR_COLORS[cat.color] || GEAR_COLORS.sky;

        return (
          <GlassCard key={cat.id} className="p-4 border border-slate-700/50 space-y-3" hover={false} animate={false}>
            {editingCat === cat.id ? (
              <GearCategoryForm
                initial={{ name: cat.name, description: cat.description || '', icon: cat.icon || '🎒', color: cat.color || 'sky' }}
                onSave={data => updateCategory.mutate({ id: cat.id, data })}
                onCancel={() => setEditingCat(null)}
                saving={updateCategory.isPending}
              />
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg leading-none">{cat.icon || '🎒'}</span>
                  <div className="min-w-0">
                    <p className="text-white font-semibold text-sm truncate">{cat.name}</p>
                    <p className="text-slate-500 text-[11px] truncate">{catTypes.length} item{catTypes.length === 1 ? '' : 's'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => setEditingCat(cat.id)} className="p-1.5 hover:bg-blue-500/20 rounded text-blue-400">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Remove "${cat.name}" and all of its items and crew entries?`)) {
                        deleteCategory.mutate(cat);
                      }
                    }}
                    className="p-1.5 hover:bg-red-500/20 rounded text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {catTypes.map(type => (
                <div key={type.id}>
                  {editingType?.id === type.id ? (
                    <GearTypeForm
                      initial={{
                        name: type.name,
                        description: type.description || '',
                        track_serial: !!type.track_serial,
                        track_size: !!type.track_size,
                        track_expiration: !!type.track_expiration,
                      }}
                      onSave={data => updateType.mutate({ id: type.id, data })}
                      onCancel={() => setEditingType(null)}
                      saving={updateType.isPending}
                    />
                  ) : (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-800/30 group">
                      <div className="min-w-0">
                        <p className="text-sm text-slate-200 truncate">{type.name}</p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {[
                            type.track_serial && 'serial',
                            type.track_size && 'size',
                            type.track_expiration && 'expiration',
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'condition only'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <button onClick={() => setEditingType(type)} className="p-1 hover:bg-blue-500/20 rounded text-blue-400">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Remove "${type.name}" and all crew entries for it?`)) {
                              deleteType.mutate(type);
                            }
                          }}
                          className="p-1 hover:bg-red-500/20 rounded text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {addingTypeTo === cat.id ? (
                <GearTypeForm
                  onSave={data => createType.mutate({ categoryId: cat.id, data })}
                  onCancel={() => setAddingTypeTo(null)}
                  saving={createType.isPending}
                />
              ) : (
                <button
                  onClick={() => setAddingTypeTo(cat.id)}
                  className={`w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] border border-dashed ${color.chip} opacity-80 hover:opacity-100`}
                >
                  <Plus className="w-3.5 h-3.5" /> Add item
                </button>
              )}
            </div>
          </GlassCard>
        );
      })}

      {categories.length === 0 && !newCat && (
        <GlassCard className="p-6 text-center" animate={false}>
          <p className="text-slate-300">No categories yet.</p>
          <p className="text-slate-500 text-sm mt-1">
            Use Starter List for a ready-made set, or add your own categories.
          </p>
        </GlassCard>
      )}
    </div>
  );
}