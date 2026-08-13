import React, { useState, useMemo } from 'react';
import { STAFFING_ROLES, ROLE_ABBR, ROLE_LABELS } from '../../constants/scheduler';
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
import { getRoleMinimums, getTotalMinimum, hasOnlyTotal } from '../../utils/stationStaffing';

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
    const mins = getRoleMinimums(station);
    const maxes = hasOnlyTotal(station) ? {} : (station.max_staffing || {});
    STAFFING_ROLES.forEach(r => {
      form[`min_${r}`] = mins[r] || 0;
      form[`max_${r}`] = maxes[r] || (r === 'firefighter' ? 4 : 2);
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

  // Cover every staffed rank — battalion chiefs and EMTs were previously invisible here,
  // so a station short a BC or EMT still showed as fully staffed.
  const staffingByStation = useMemo(() => [...stations].sort((a, b) => parseInt(a.number) - parseInt(b.number)).map(station => {
    const stationShifts = dateShifts.filter(s => s.station === station.id);
    // A station with only a legacy total minimum is checked on head count rather than
    // being shown as having no requirements at all.
    if (hasOnlyTotal(station)) {
      const min = getTotalMinimum(station);
      const rows = [{ role: 'any', count: stationShifts.length, min }];
      return { station, rows, isFullyStaffed: stationShifts.length >= min, totalOnly: true };
    }
    const mins = getRoleMinimums(station);
    const rows = STAFFING_ROLES.map(role => ({
      role,
      count: stationShifts.filter(s => s.role === role).length,
      min: mins[role] || 0,
    })).filter(r => r.min > 0 || r.count > 0);
    const isFullyStaffed = rows.every(r => r.count >= r.min);
    return { station, rows, isFullyStaffed, totalOnly: false };
  }), [dateShifts, stations]);

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-5 h-5 text-blue-400" />
        <h3 className="text-white font-semibold">Staffing Matrix - {format(date, 'MMM d')}</h3>
      </div>
      <div className="space-y-3">
        {staffingByStation.map(({ station, rows, isFullyStaffed, totalOnly }) => (
          <div key={station.id} className="bg-slate-800/50 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white font-medium text-sm">
                Station {station.number}
                {totalOnly && <span className="ml-2 text-[10px] text-amber-400/80">total only — set per-role minimums</span>}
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
            {rows.length === 0 ? (
              <p className="text-xs text-slate-500">No staffing minimums set</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {rows.map(r => (
                  <div key={r.role} className={r.count >= r.min ? 'text-green-400' : 'text-red-400'} title={ROLE_LABELS[r.role] || r.role}>
                    {ROLE_ABBR[r.role] || r.role}: {r.count}/{r.min}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <Dialog open={!!editingStation} onOpenChange={(open) => !open && setEditingStation(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle>Edit Staffing Requirements - Station {editingStation?.number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4 max-h-[60vh] overflow-y-auto pr-1">
              {STAFFING_ROLES.map(role => (
                <React.Fragment key={role}>
                  <div>
                    <Label className="text-xs text-slate-400">{ROLE_LABELS[role]} Min</Label>
                    <Input type="number" min="0" value={staffingForm[`min_${role}`] || 0}
                      onChange={e => setStaffingForm({ ...staffingForm, [`min_${role}`]: parseInt(e.target.value) })}
                      className="bg-slate-800 border-slate-700 text-white h-9" />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-400">{ROLE_LABELS[role]} Max</Label>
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