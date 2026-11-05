import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ROLE_ORDER, getRoleLabel } from '../../../constants/scheduler';
import usePlatoonOptions from '../../../hooks/usePlatoonOptions';

const INITIAL = { event_name: 'Standby Event', location: '', start_time: '07:00', end_time: '19:00', description: '', personnel_needed: 1, roles_needed: [], send_coverage_alert: false };

export default function StandbyDialog({ isOpen, onClose, onConfirm }) {
  const { platoons } = usePlatoonOptions();
  const [form, setForm] = useState(INITIAL);
  const [alertShifts, setAlertShifts] = useState([]);
  const [alertRoles, setAlertRoles] = useState([]);

  const toggle = (arr, setArr, val) => setArr(prev => prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val]);
  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleConfirm = () => {
    if (!form.event_name) return;
    onConfirm({ ...form, coverageAlertShifts: alertShifts, coverageAlertRoles: alertRoles });
    setForm(INITIAL); setAlertShifts([]); setAlertRoles([]);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0 max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Create Standby Event</DialogTitle></DialogHeader>
        <div className="space-y-3 py-4">
          <div className="space-y-1">
            <Label className="text-xs">Event Name</Label>
            <Input value={form.event_name} onChange={e => set('event_name', e.target.value)} className="bg-slate-700 border-slate-600 text-white" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Location</Label>
            <Input value={form.location} onChange={e => set('location', e.target.value)} className="bg-slate-700 border-slate-600 text-white" placeholder="Event location" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Start Time</Label>
              <Input type="time" step="3600" value={form.start_time} onChange={e => set('start_time', e.target.value)} className="bg-slate-700 border-slate-600 text-white" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Time</Label>
              <Input type="time" step="3600" value={form.end_time} onChange={e => set('end_time', e.target.value)} className="bg-slate-700 border-slate-600 text-white" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Personnel Needed</Label>
            <Input type="number" min="1" value={form.personnel_needed} onChange={e => set('personnel_needed', parseInt(e.target.value))} className="bg-slate-700 border-slate-600 text-white" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Roles Needed</Label>
            <div className="grid grid-cols-2 gap-2">
              {ROLE_ORDER.map(r => (
                <label key={r} className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input type="checkbox" checked={form.roles_needed.includes(r)} onChange={e => set('roles_needed', e.target.checked ? [...form.roles_needed, r] : form.roles_needed.filter(x => x !== r))} className="rounded" />
                  {getRoleLabel(r)}
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Description</Label>
            <Input value={form.description} onChange={e => set('description', e.target.value)} className="bg-slate-700 border-slate-600 text-white" placeholder="Event details" />
          </div>
          <div className="border-t border-slate-700 pt-3">
            <label className="flex items-center gap-2 text-xs text-white cursor-pointer mb-3">
              <input type="checkbox" checked={form.send_coverage_alert} onChange={e => set('send_coverage_alert', e.target.checked)} className="rounded" />
              Send Coverage Alert via SMS
            </label>
            {form.send_coverage_alert && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-400">Shifts</Label>
                  <div className="flex gap-2">
                    {platoons.map(s => (
                      <button key={s} onClick={() => toggle(alertShifts, setAlertShifts, s)} className={`text-[10px] px-2 py-1 rounded ${alertShifts.includes(s) ? 'bg-blue-600 text-white' : 'bg-slate-600 text-slate-300'}`}>{s}</button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-400">Roles</Label>
                  <div className="grid grid-cols-2 gap-1">
                    {ROLE_ORDER.map(r => (
                      <button key={r} onClick={() => toggle(alertRoles, setAlertRoles, r)} className={`text-[9px] px-1.5 py-0.5 rounded capitalize ${alertRoles.includes(r) ? 'bg-indigo-600 text-white' : 'bg-slate-600 text-slate-300'}`}>{r}</button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          <Button onClick={handleConfirm} className="w-full bg-amber-600 hover:bg-amber-700 font-semibold">Create Event</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}