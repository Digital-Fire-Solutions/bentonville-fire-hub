import React, { useState, useMemo } from 'react';
import { STAFFING_ROLES } from '../../constants/scheduler';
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
import { filterActiveShifts } from '../../utils/shiftUtils';
import { toDateStr, dateInRange } from '../../utils/dateUtils';

export default function StaffingMatrix({ date, shifts, stations, roles }) {
  const [editingStation, setEditingStation] = useState(null);
  const [staffingForm, setStaffingForm] = useState({});
  const queryClient = useQueryClient();
  const dateStr = toDateStr(date);
  // Match on the date string range so multi-day shifts count on every day they cover.
  const dateShifts = useMemo(
    () => filterActiveShifts(shifts).filter(s => dateInRange(dateStr, s.start_date, s.end_date)),
    [shifts, dateStr]
  );

  const updateStationMutation = useMutation({
    mutationFn: ({ stationId, data }) => base44.entities.Station.update(stationId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stations'] });
      toast.success('Staffing requirements updated');
      setEditingStation(null);
    },
    onError: () => toast.error('Could not save staffing requirements. Please try again.')
  });

  const handleEditStation = (station) => {
    setEditingStation(station);
    const form = {};
    STAFFING_ROLES.forEach(r => {
      form[`min_${r}`] = station.min_staffing?.[r] || 0;
      form[`max_${r}`] = station.max_staffing?.[r] || (r === 'firefighter' ? 4 : 2);
    });
    setStaffingForm(form);
  };

  const handleSaveStaffing = () => {
    const min_staffing = {}, max_staffing = {};
    // Guard against an empty/NaN input being written to the station record.
    STAFFING_ROLES.forEach(r => {
      min_staffing[r] = Number(staffingForm[`min_${r}`]) || 0;
      max_staffing[r] = Number(staffingForm[`max_${r}`]) || 0;
    });
    updateStationMutation.mutate({ stationId: editingStation.id, data: { min_staffing, max_staffing } });
  };

  const staffingByStation = useMemo(() => [...stations].sort((a, b) => parseInt(a.number) - parseInt(b.number)).map(station => {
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
  }), [dateShifts, stations]);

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
              {['captain', 'engineer', 'firefighter', 'paramedic'].map(role => (
                <React.Fragment key={role}>
                  <div>
                    <Label className="text-xs text-slate-400 capitalize">{role} Min</Label>
                    <Input type="number" min="0" value={staffingForm[`min_${role}`] || 0}
                      onChange={e => setStaffingForm({ ...staffingForm, [`min_${role}`]: parseInt(e.target.value) })}
                      className="bg-slate-800 border-slate-700 text-white h-9" />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-400 capitalize">{role} Max</Label>
                    <Input type="number" min="0" value={staffingForm[`max_${role}`] || 0}
                      onChange={e => setStaffingForm({ ...staffingForm, [`max_${role}`]: parseInt(e.target.value) })}
                      className="bg-slate-800 border-slate-700 text-white h-9" />
                  </div>
                </React.Fragment>
              ))}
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