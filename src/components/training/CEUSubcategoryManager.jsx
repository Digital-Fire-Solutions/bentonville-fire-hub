import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, X, Pencil } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';

export default function CEUSubcategoryManager() {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    training_type: 'EMS',
    cert_level: 'Both',
    required_hours: '',
    keywords: ''
  });
  const queryClient = useQueryClient();

  const { data: subcategories = [] } = useQuery({
    queryKey: ['ceu-subcategories'],
    queryFn: () => base44.entities.CEUSubcategory.list()
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      const keywordsArray = data.keywords.split(',').map(k => k.trim()).filter(k => k);
      if (editing) {
        return base44.entities.CEUSubcategory.update(editing.id, {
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
      setShowModal(false);
      setEditing(null);
      setForm({ name: '', description: '', training_type: 'EMS', cert_level: 'Both', required_hours: '', keywords: '' });
      toast.success(editing ? 'Subcategory updated' : 'Subcategory created');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.CEUSubcategory.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ceu-subcategories'] });
      toast.success('Subcategory deleted');
    }
  });

  const handleEdit = (sub) => {
    setEditing(sub);
    setForm({
      name: sub.name,
      description: sub.description || '',
      training_type: sub.training_type,
      cert_level: sub.cert_level,
      required_hours: String(sub.required_hours),
      keywords: (sub.keywords || []).join(', ')
    });
    setShowModal(true);
  };

  const handleAdd = () => {
    setEditing(null);
    setForm({ name: '', description: '', training_type: 'EMS', cert_level: 'Both', required_hours: '', keywords: '' });
    setShowModal(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-white font-semibold">CEU Subcategories</h3>
        <Button size="sm" onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-1" /> Add Subcategory
        </Button>
      </div>

      {subcategories.length === 0 ? (
        <GlassCard padding="p-6" className="text-center">
          <p className="text-slate-400">No subcategories configured yet. Create one to get started.</p>
        </GlassCard>
      ) : (
        <div className="space-y-2">
          {subcategories.map(sub => (
            <GlassCard key={sub.id} padding="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold text-white">{sub.name}</p>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">{sub.cert_level}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">{sub.required_hours}h</span>
                  </div>
                  {sub.description && <p className="text-xs text-slate-400 mb-2">{sub.description}</p>}
                  {sub.keywords?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {sub.keywords.map(kw => (
                        <span key={kw} className="text-xs bg-slate-700/50 text-slate-300 px-2 py-0.5 rounded">{kw}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <button onClick={() => handleEdit(sub)} className="text-slate-500 hover:text-blue-400 p-1">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => deleteMutation.mutate(sub.id)} className="text-slate-600 hover:text-red-400 p-1">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-md w-[95vw]">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Subcategory' : 'Add Subcategory'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="e.g., Cardiac Management"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Input
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="Optional details"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Training Type</Label>
                <Select value={form.training_type} onValueChange={v => setForm({ ...form, training_type: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {['EMS', 'Fire', 'General'].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Cert Level</Label>
                <Select value={form.cert_level} onValueChange={v => setForm({ ...form, cert_level: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {['EMT', 'Paramedic', 'Both'].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Required Hours/Year</Label>
              <Input
                type="number"
                step="0.5"
                min="0"
                value={form.required_hours}
                onChange={e => setForm({ ...form, required_hours: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
              />
            </div>
            <div>
              <Label>Keywords (comma-separated)</Label>
              <Input
                value={form.keywords}
                onChange={e => setForm({ ...form, keywords: e.target.value })}
                className="bg-slate-800 border-slate-700 text-white mt-1"
                placeholder="cardiac, heart, STEMI, ACS"
              />
            </div>
            <Button
              onClick={() => saveMutation.mutate(form)}
              disabled={!form.name || !form.required_hours || saveMutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}