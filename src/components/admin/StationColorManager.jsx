import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Palette, Check } from 'lucide-react';
import { toast } from 'sonner';

const COLOR_OPTIONS = [
  { name: 'Blue', value: 'blue', gradient: 'from-blue-500 to-blue-600' },
  { name: 'Red', value: 'red', gradient: 'from-red-500 to-red-600' },
  { name: 'Green', value: 'green', gradient: 'from-green-500 to-green-600' },
  { name: 'Purple', value: 'purple', gradient: 'from-purple-500 to-purple-600' },
  { name: 'Orange', value: 'orange', gradient: 'from-orange-500 to-orange-600' },
  { name: 'Pink', value: 'pink', gradient: 'from-pink-500 to-pink-600' },
  { name: 'Cyan', value: 'cyan', gradient: 'from-cyan-500 to-cyan-600' },
  { name: 'Indigo', value: 'indigo', gradient: 'from-indigo-500 to-indigo-600' },
  { name: 'Emerald', value: 'emerald', gradient: 'from-emerald-500 to-emerald-600' },
  { name: 'Amber', value: 'amber', gradient: 'from-amber-500 to-amber-600' },
  { name: 'Teal', value: 'teal', gradient: 'from-teal-500 to-teal-600' },
  { name: 'Rose', value: 'rose', gradient: 'from-rose-500 to-rose-600' }
];

export default function StationColorManager({ defaultCollapsed = false }) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const queryClient = useQueryClient();

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number')
  });

  const updateStationMutation = useMutation({
    mutationFn: ({ stationId, color }) => 
      base44.entities.Station.update(stationId, { color }),
    onSuccess: () => {
      queryClient.invalidateQueries(['stations']);
      toast.success('Station color updated');
    }
  });

  if (isCollapsed) {
    return (
      <div className="bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden shadow-lg">
        <button
          onClick={() => setIsCollapsed(false)}
          className="w-full p-6 border-b border-white/10 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 hover:from-cyan-500/20 hover:to-blue-500/20 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center">
              <Palette className="w-5 h-5 text-white" />
            </div>
            <h4 className="text-white font-bold text-lg">Station Colors</h4>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden shadow-lg">
      <button
        onClick={() => setIsCollapsed(true)}
        className="w-full p-6 border-b border-white/10 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 hover:from-cyan-500/20 hover:to-blue-500/20 transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center">
            <Palette className="w-5 h-5 text-white" />
          </div>
          <h4 className="text-white font-bold text-lg">Station Colors</h4>
        </div>
      </button>
      
      <div className="p-6">
        <p className="text-sm text-slate-400 mb-6">Customize the color theme for each station</p>
        
        <div className="space-y-6">
          {stations.map(station => (
            <div key={station.id} className="bg-slate-800/50 rounded-lg p-4 border border-white/5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h5 className="text-white font-semibold">{station.name}</h5>
                  <p className="text-xs text-slate-400">Station {station.number}</p>
                </div>
                <div className={`px-3 py-1 rounded-lg bg-gradient-to-r ${COLOR_OPTIONS.find(c => c.value === (station.color || 'blue'))?.gradient} text-white text-xs font-medium`}>
                  {station.color || 'blue'}
                </div>
              </div>
              
              <div className="grid grid-cols-6 gap-2">
                {COLOR_OPTIONS.map(color => (
                  <button
                    key={color.value}
                    onClick={() => updateStationMutation.mutate({ stationId: station.id, color: color.value })}
                    className={`relative h-10 rounded-lg bg-gradient-to-br ${color.gradient} hover:scale-105 transition-transform shadow-lg group`}
                    title={color.name}
                  >
                    {(station.color || 'blue') === color.value && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Check className="w-5 h-5 text-white drop-shadow-lg" />
                      </div>
                    )}
                    <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      {color.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}