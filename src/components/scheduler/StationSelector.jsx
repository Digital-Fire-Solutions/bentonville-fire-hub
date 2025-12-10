import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2 } from 'lucide-react';

export default function StationSelector({ stations, selectedStation, onStationChange, showAll = true }) {
  return (
    <div className="flex items-center gap-2">
      <Building2 className="w-4 h-4 text-slate-400" />
      <Select value={selectedStation || 'all'} onValueChange={onStationChange}>
        <SelectTrigger className="w-full sm:w-48 bg-slate-800/50 border-slate-700/50 text-sm">
          <SelectValue placeholder="Select station" />
        </SelectTrigger>
        <SelectContent className="bg-slate-800 border-slate-700">
          {showAll && <SelectItem value="all">All Stations</SelectItem>}
          {stations.map(station => (
            <SelectItem key={station.id} value={station.id}>
              Station {station.number} - {station.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}