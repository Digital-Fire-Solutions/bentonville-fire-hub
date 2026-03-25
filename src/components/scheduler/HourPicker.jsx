import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const HOURS = [];
for (let i = 0; i < 24; i++) {
  HOURS.push(String(i).padStart(2, '0') + ':00');
}

export default function HourPicker({ label, value, onChange }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</p>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-10 font-mono text-sm">
          <SelectValue placeholder="Select hour" />
        </SelectTrigger>
        <SelectContent className="bg-slate-800 border-slate-700 max-h-60">
          {HOURS.map(h => (
            <SelectItem key={h} value={h} className="text-white font-mono">
              {h}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}