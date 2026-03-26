import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import HourPicker from '../HourPicker';
import { MOVE_PRESETS, getStationName } from '../../../constants/scheduler';

export default function MoveDialog({ isOpen, onClose, shift, targetStation, stations, isSaving, onConfirm }) {
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('19:00');
  const [selectedStation, setSelectedStation] = useState(targetStation || '');

  // Reset when opened
  React.useEffect(() => {
    if (isOpen) { setStartTime(shift?.start_time || '07:00'); setEndTime(shift?.end_time || '19:00'); setSelectedStation(targetStation || ''); }
  }, [isOpen, shift, targetStation]);

  const isManual = !targetStation; // manual mode = no preset target, show station selector

  const handleConfirm = () => {
    if (isManual && !selectedStation) return;
    onConfirm({ shift, targetStation: isManual ? selectedStation : targetStation, moveStart: startTime, moveEnd: endTime });
    onClose();
  };

  if (!shift) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-sm">
        <DialogHeader><DialogTitle className="text-base">Move Personnel</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="bg-slate-800/60 rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-300 font-bold text-sm flex-shrink-0">
              {shift.employee_name?.split(' ').pop()?.charAt(0)}
            </div>
            <div>
              <p className="text-white font-semibold text-sm">{shift.employee_name}</p>
              <p className="text-slate-400 text-xs capitalize">{shift.role} · {getStationName(stations, shift.station)}</p>
            </div>
          </div>

          {isManual && (
            <div className="space-y-1">
              <Label className="text-xs text-slate-400 uppercase tracking-wide">Move To</Label>
              <Select value={selectedStation} onValueChange={setSelectedStation}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-10"><SelectValue placeholder="Select station" /></SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  {stations.filter(s => s.id !== shift.station).map(s => (
                    <SelectItem key={s.id} value={s.id} className="text-white">Station {s.number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wide mb-2">Quick Select</p>
            <div className="grid grid-cols-2 gap-2">
              {MOVE_PRESETS.map(p => {
                const active = startTime === p.start && endTime === p.end;
                return (
                  <button key={p.label} onClick={() => { setStartTime(p.start); setEndTime(p.end); }} className={`rounded-xl p-3 text-left border transition-all ${active ? 'bg-indigo-500/25 border-indigo-500/60 text-white' : 'bg-slate-800/50 border-slate-700/50 text-slate-300 hover:bg-slate-700/50'}`}>
                    <p className="text-xs font-semibold">{p.label}</p>
                    <p className="text-[10px] opacity-70 mt-0.5">{p.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <HourPicker label="Start Time" value={startTime} onChange={setStartTime} />
          <HourPicker label="End Time" value={endTime} onChange={setEndTime} />

          <Button onClick={handleConfirm} disabled={isSaving || (isManual && !selectedStation)} className="w-full bg-indigo-600 hover:bg-indigo-700 font-semibold h-10">
            {isSaving ? 'Moving...' : `Move to ${getStationName(stations, isManual ? selectedStation : targetStation)}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}