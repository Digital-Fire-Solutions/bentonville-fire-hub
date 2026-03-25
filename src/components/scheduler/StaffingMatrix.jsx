import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, Users, Settings } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function StaffingMatrix({ date, shifts, stations, roles }) {
  const [editingStation, setEditingStation] = useState(null);
  const [staffingForm, setStaffingForm] = useState({});
  const queryClient = useQueryClient();
  const dateShifts = shifts.filter(s => {
    const shiftDate = new Date(s.start_date);
    return format(shiftDate, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd');
  });

  const updateStationMutation = useMutation({
    mutationFn: ({ stationId, data }) => base44.entities.Station.update(stationId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['stations']);
      toast.success('Staffing requirements updated');
      setEditingStation(null);
    }
  });

  const handleEditStation = (station) => {
    setEditingStation(station);
    setStaffingForm({
      min_captain: station.min_staffing?.captain || 0,
      max_captain: station.max_staffing?.captain || 2,
      min_engineer: station.min_staffing?.engineer || 0,
      max_engineer: station.max_staffing?.engineer || 2,
      min_firefighter: station.min_staffing?.firefighter || 0,
      max_firefighter: station.max_staffing?.firefighter || 4,
      min_paramedic: station.min_staffing?.paramedic || 0,
      max_paramedic: station.max_staffing?.paramedic || 2
    });
  };

  const handleSaveStaffing = () => {
    updateStationMutation.mutate({
      stationId: editingStation.id,
      data: {
        min_staffing: {
          captain: staffingForm.min_captain,
          engineer: staffingForm.min_engineer,
          firefighter: staffingForm.min_firefighter,
          paramedic: staffingForm.min_paramedic
        },
        max_staffing: {
          captain: staffingForm.max_captain,
          engineer: staffingForm.max_engineer,
          firefighter: staffingForm.max_firefighter,
          paramedic: staffingForm.max_paramedic
        }
      }
    });
  };

  const staffingByStation = [...stations].sort((a, b) => parseInt(a.number) - parseInt(b.number)).map(station => {
    const stationShifts = dateShifts.filter(s => s.station === station.id);
    const roleCount = {
      captain: stationShifts.filter(s => s.role === 'captain').length,
      engineer: stationShifts.filter(s => s.role === 'engineer').length,
      firefighter: stationShifts.filter(s => s.role === 'firefighter').length,
      paramedic: stationShifts.filter(s => s.role === 'paramedic').length
    };

    const isFullyStaffed = 
      roleCount.captain >= (station.min_staffing?.captain || 0) &&
      roleCount.engineer >= (station.min_staffing?.engineer || 0) &&
      roleCount.firefighter >= (station.min_staffing?.firefighter || 0) &&
      roleCount.paramedic >= (station.min_staffing?.paramedic || 0);

    return { station, roleCount, isFullyStaffed };
  });

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-5 h-5 text-blue-400" />
        <h3 className="text-white font-semibold">Staffing Matrix - {format(date, 'MMM d')}</h3>
      </div>
      <div className="space-y-3">
        {staffingByStation.map(({ station, roleCount, isFullyStaffed }) => (
          <div key={station.id} className="bg-slate-800/50 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white font-medium text-sm">
                Station {station.number}
              </span>
              <div className="flex items-center gap-2">
                {isFullyStaffed ? (
                  <CheckCircle className="w-4 h-4 text-green-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                )}
                <button
                  onClick={() => handleEditStation(station)}
                  className="p-1 hover:bg-slate-700 rounded transition-colors"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className={roleCount.captain >= (station.min_staffing?.captain || 0) ? 'text-green-400' : 'text-red-400'}>
                Capt: {roleCount.captain}/{station.min_staffing?.captain || 0}
              </div>
              <div className={roleCount.engineer >= (station.min_staffing?.engineer || 0) ? 'text-green-400' : 'text-red-400'}>
                Eng: {roleCount.engineer}/{station.min_staffing?.engineer || 0}
              </div>
              <div className={roleCount.firefighter >= (station.min_staffing?.firefighter || 0) ? 'text-green-400' : 'text-red-400'}>
                FF: {roleCount.firefighter}/{station.min_staffing?.firefighter || 0}
              </div>
              <div className={roleCount.paramedic >= (station.min_staffing?.paramedic || 0) ? 'text-green-400' : 'text-red-400'}>
                PM: {roleCount.paramedic}/{station.min_staffing?.paramedic || 0}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!editingStation} onOpenChange={(open) => !open && setEditingStation(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle>Edit Staffing Requirements - Station {editingStation?.number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-slate-400">Captain Min</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.min_captain}
                  onChange={(e) => setStaffingForm({ ...staffingForm, min_captain: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-400">Captain Max</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.max_captain}
                  onChange={(e) => setStaffingForm({ ...staffingForm, max_captain: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-400">Engineer Min</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.min_engineer}
                  onChange={(e) => setStaffingForm({ ...staffingForm, min_engineer: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-400">Engineer Max</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.max_engineer}
                  onChange={(e) => setStaffingForm({ ...staffingForm, max_engineer: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-400">Firefighter Min</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.min_firefighter}
                  onChange={(e) => setStaffingForm({ ...staffingForm, min_firefighter: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-400">Firefighter Max</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.max_firefighter}
                  onChange={(e) => setStaffingForm({ ...staffingForm, max_firefighter: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-400">Paramedic Min</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.min_paramedic}
                  onChange={(e) => setStaffingForm({ ...staffingForm, min_paramedic: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
              <div>
                <Label className="text-xs text-slate-400">Paramedic Max</Label>
                <Input
                  type="number"
                  min="0"
                  value={staffingForm.max_paramedic}
                  onChange={(e) => setStaffingForm({ ...staffingForm, max_paramedic: parseInt(e.target.value) })}
                  className="bg-slate-800 border-slate-700 text-white h-9"
                />
              </div>
            </div>
            <Button onClick={handleSaveStaffing} className="w-full bg-indigo-600 hover:bg-indigo-700">
              Save Requirements
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </GlassCard>
  );
}