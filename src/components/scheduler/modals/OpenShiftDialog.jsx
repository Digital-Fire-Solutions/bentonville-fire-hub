import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getStationName, ROLE_ORDER } from '../../../constants/scheduler';

export default function OpenShiftDialog({ isOpen, onClose, stationId, stations, onConfirm }) {
  const [role, setRole] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('19:00');

  const handleConfirm = () => {
    if (!role) return;
    onConfirm({ stationId, role, startTime, endTime });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-md">
        <DialogHeader><DialogTitle>Sign Up for Open Shift</DialogTitle></DialogHeader>
        <div className="space-y-4 py-4">
          <p className="text-sm text-slate-300">Station: <span className="font-semibold text-white">{getStationName(stations, stationId)}</span></p>
          <div className="space-y-1">
            <Label className="text-xs">Your Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white"><SelectValue placeholder="Select role" /></SelectTrigger>
              <SelectContent className="bg-slate-700 border-slate-600">
                {ROLE_ORDER.map(r => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Start Time</Label>
              <Input type="time" step="3600" value={startTime} onChange={e => setStartTime(e.target.value)} className="bg-slate-700 border-slate-600 text-white" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Time</Label>
              <Input type="time" step="3600" value={endTime} onChange={e => setEndTime(e.target.value)} className="bg-slate-700 border-slate-600 text-white" />
            </div>
          </div>
          <Button onClick={handleConfirm} disabled={!role} className="w-full bg-green-600 hover:bg-green-700 font-semibold">Sign Up</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}