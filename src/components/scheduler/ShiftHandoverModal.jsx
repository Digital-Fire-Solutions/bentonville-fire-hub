import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Save, Trash2, FileText, Package, AlertTriangle, Wrench, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';

export default function ShiftHandoverModal({ isOpen, onClose, stationId, stationName, date, currentUser }) {
  const queryClient = useQueryClient();
  const dateStr = date ? date.toISOString().split('T')[0] : '';

  const { data: handovers = [] } = useQuery({
    queryKey: ['shift-handovers', stationId, dateStr],
    queryFn: () => base44.entities.ShiftHandover.filter({ station_id: stationId, date: dateStr }),
    enabled: !!stationId && !!dateStr
  });

  const latestHandover = handovers.length > 0 ? handovers[handovers.length - 1] : null;

  const [formData, setFormData] = useState({
    general_notes: '',
    equipment_status: '',
    ongoing_incidents: '',
    apparatus_status: '',
    supply_needs: ''
  });

  React.useEffect(() => {
    if (latestHandover) {
      setFormData({
        general_notes: latestHandover.general_notes || '',
        equipment_status: latestHandover.equipment_status || '',
        ongoing_incidents: latestHandover.ongoing_incidents || '',
        apparatus_status: latestHandover.apparatus_status || '',
        supply_needs: latestHandover.supply_needs || ''
      });
    }
  }, [latestHandover]);

  const createHandoverMutation = useMutation({
    mutationFn: (data) => base44.entities.ShiftHandover.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-handovers']);
      toast.success('Handover notes saved');
      onClose();
    }
  });

  const updateHandoverMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.ShiftHandover.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-handovers']);
      toast.success('Handover notes updated');
      onClose();
    }
  });

  const deleteHandoverMutation = useMutation({
    mutationFn: (id) => base44.entities.ShiftHandover.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['shift-handovers']);
      toast.success('Handover deleted');
      setFormData({
        general_notes: '',
        equipment_status: '',
        ongoing_incidents: '',
        apparatus_status: '',
        supply_needs: ''
      });
    }
  });

  const handleSave = () => {
    if (!currentUser) return;

    const handoverData = {
      station_id: stationId,
      date: dateStr,
      shift_type: currentUser.assigned_shift || 'A',
      author_name: currentUser.full_name,
      author_email: currentUser.email,
      ...formData
    };

    if (latestHandover) {
      updateHandoverMutation.mutate({ id: latestHandover.id, data: handoverData });
    } else {
      createHandoverMutation.mutate(handoverData);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl max-h-[90vh] overflow-hidden !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="text-sm flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Shift Handover - {stationName}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="general" className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="bg-slate-800/50 border-b border-slate-700 grid grid-cols-5 w-full flex-shrink-0">
            <TabsTrigger value="general" className="text-xs flex items-center gap-1">
              <FileText className="w-3 h-3" />
              General
            </TabsTrigger>
            <TabsTrigger value="equipment" className="text-xs flex items-center gap-1">
              <Wrench className="w-3 h-3" />
              Equipment
            </TabsTrigger>
            <TabsTrigger value="incidents" className="text-xs flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              Incidents
            </TabsTrigger>
            <TabsTrigger value="apparatus" className="text-xs flex items-center gap-1">
              <Package className="w-3 h-3" />
              Apparatus
            </TabsTrigger>
            <TabsTrigger value="supplies" className="text-xs flex items-center gap-1">
              <ShoppingCart className="w-3 h-3" />
              Supplies
            </TabsTrigger>
          </TabsList>

          <div className="overflow-y-auto flex-1 py-4">
            <TabsContent value="general" className="mt-0 space-y-2">
              <Label className="text-xs text-slate-300">General Shift Notes</Label>
              <Textarea
                value={formData.general_notes}
                onChange={(e) => setFormData({ ...formData, general_notes: e.target.value })}
                placeholder="General information, important events, shift highlights..."
                className="bg-slate-800/50 border-slate-700 text-white min-h-[200px] text-sm"
              />
            </TabsContent>

            <TabsContent value="equipment" className="mt-0 space-y-2">
              <Label className="text-xs text-slate-300">Equipment Status</Label>
              <Textarea
                value={formData.equipment_status}
                onChange={(e) => setFormData({ ...formData, equipment_status: e.target.value })}
                placeholder="Equipment condition, maintenance needed, issues found..."
                className="bg-slate-800/50 border-slate-700 text-white min-h-[200px] text-sm"
              />
            </TabsContent>

            <TabsContent value="incidents" className="mt-0 space-y-2">
              <Label className="text-xs text-slate-300">Ongoing Incidents & Follow-ups</Label>
              <Textarea
                value={formData.ongoing_incidents}
                onChange={(e) => setFormData({ ...formData, ongoing_incidents: e.target.value })}
                placeholder="Ongoing situations, follow-up needed, patient reports..."
                className="bg-slate-800/50 border-slate-700 text-white min-h-[200px] text-sm"
              />
            </TabsContent>

            <TabsContent value="apparatus" className="mt-0 space-y-2">
              <Label className="text-xs text-slate-300">Apparatus Status</Label>
              <Textarea
                value={formData.apparatus_status}
                onChange={(e) => setFormData({ ...formData, apparatus_status: e.target.value })}
                placeholder="Vehicle status, fuel levels, mechanical issues..."
                className="bg-slate-800/50 border-slate-700 text-white min-h-[200px] text-sm"
              />
            </TabsContent>

            <TabsContent value="supplies" className="mt-0 space-y-2">
              <Label className="text-xs text-slate-300">Supply Needs</Label>
              <Textarea
                value={formData.supply_needs}
                onChange={(e) => setFormData({ ...formData, supply_needs: e.target.value })}
                placeholder="Items needed, inventory status, supplies to order..."
                className="bg-slate-800/50 border-slate-700 text-white min-h-[200px] text-sm"
              />
            </TabsContent>
          </div>
        </Tabs>

        <div className="flex gap-2 pt-4 border-t border-slate-700 flex-shrink-0">
          <Button onClick={handleSave} className="flex-1 bg-indigo-600 hover:bg-indigo-700">
            <Save className="w-4 h-4 mr-2" />
            Save Handover
          </Button>
          {latestHandover && (
            <Button
              variant="outline"
              className="border-red-500/50 text-red-400 hover:bg-red-500/10"
              onClick={() => deleteHandoverMutation.mutate(latestHandover.id)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>

        {latestHandover && (
          <div className="text-xs text-slate-500 flex-shrink-0">
            Last updated by {latestHandover.author_name}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}