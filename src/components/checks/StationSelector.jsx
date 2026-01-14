import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, Trash2, Pencil } from 'lucide-react';
import { motion } from 'framer-motion';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { toast } from 'sonner';

export default function StationSelector({ stations, onSelect, isAdmin }) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingStation, setEditingStation] = useState(null);
  const [form, setForm] = useState({ name: '', number: '' });
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckStation.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-stations']);
      toast.success('Station created');
      setShowAddModal(false);
      setForm({ name: '', number: '' });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CheckStation.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-stations']);
      toast.success('Station updated');
      setEditingStation(null);
      setForm({ name: '', number: '' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.CheckStation.update(id, { is_active: false }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-stations']);
      toast.success('Station removed');
    }
  });

  const handleSubmit = () => {
    if (editingStation) {
      updateMutation.mutate({ id: editingStation.id, data: form });
    } else {
      createMutation.mutate(form);
    }
  };

  const handleEdit = (station) => {
    setEditingStation(station);
    setForm({ name: station.name, number: station.number });
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stations.map((station, index) => (
          <motion.div
            key={station.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <GlassCard 
              className="p-6 cursor-pointer hover:border-emerald-500/50 transition-all group"
              onClick={() => onSelect(station)}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                {isAdmin && (
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEdit(station);
                      }}
                      className="p-1.5 hover:bg-slate-700/50 rounded"
                    >
                      <Pencil className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm('Remove this station?')) {
                          deleteMutation.mutate(station.id);
                        }
                      }}
                      className="p-1.5 hover:bg-slate-700/50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </button>
                  </div>
                )}
              </div>
              <h3 className="text-lg font-bold text-white mb-1">{station.name}</h3>
              <p className="text-sm text-slate-400">Station {station.number}</p>
            </GlassCard>
          </motion.div>
        ))}

        {isAdmin && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: stations.length * 0.05 }}
          >
            <GlassCard 
              className="p-6 cursor-pointer hover:border-emerald-500/50 transition-all border-dashed"
              onClick={() => setShowAddModal(true)}
            >
              <div className="flex flex-col items-center justify-center h-full min-h-[120px]">
                <div className="w-12 h-12 rounded-xl bg-slate-700/50 flex items-center justify-center mb-3">
                  <Plus className="w-6 h-6 text-slate-400" />
                </div>
                <p className="text-sm text-slate-400">Add Station</p>
              </div>
            </GlassCard>
          </motion.div>
        )}
      </div>

      <Dialog open={showAddModal || !!editingStation} onOpenChange={(open) => {
        if (!open) {
          setShowAddModal(false);
          setEditingStation(null);
          setForm({ name: '', number: '' });
        }
      }}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white">
          <DialogHeader>
            <DialogTitle>{editingStation ? 'Edit Station' : 'Add Station'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Station Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Headquarters"
                className="bg-slate-800/50 border-slate-700/50"
              />
            </div>
            <div>
              <Label>Station Number</Label>
              <Input
                value={form.number}
                onChange={(e) => setForm({ ...form, number: e.target.value })}
                placeholder="e.g., 1"
                className="bg-slate-800/50 border-slate-700/50"
              />
            </div>
            <Button 
              onClick={handleSubmit}
              disabled={!form.name || !form.number}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              {editingStation ? 'Update' : 'Create'} Station
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}