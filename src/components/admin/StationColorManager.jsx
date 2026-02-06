import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Palette, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const COLOR_OPTIONS = [
  { name: 'Blue', class: 'bg-blue-600', hover: 'hover:bg-blue-700' },
  { name: 'Red', class: 'bg-red-600', hover: 'hover:bg-red-700' },
  { name: 'Green', class: 'bg-green-600', hover: 'hover:bg-green-700' },
  { name: 'Yellow', class: 'bg-yellow-600', hover: 'hover:bg-yellow-700' },
  { name: 'Purple', class: 'bg-purple-600', hover: 'hover:bg-purple-700' },
  { name: 'Pink', class: 'bg-pink-600', hover: 'hover:bg-pink-700' },
  { name: 'Indigo', class: 'bg-indigo-600', hover: 'hover:bg-indigo-700' },
  { name: 'Orange', class: 'bg-orange-600', hover: 'hover:bg-orange-700' },
  { name: 'Teal', class: 'bg-teal-600', hover: 'hover:bg-teal-700' },
  { name: 'Cyan', class: 'bg-cyan-600', hover: 'hover:bg-cyan-700' },
  { name: 'Emerald', class: 'bg-emerald-600', hover: 'hover:bg-emerald-700' },
  { name: 'Amber', class: 'bg-amber-600', hover: 'hover:bg-amber-700' },
  { name: 'Black', class: 'bg-black', hover: 'hover:bg-gray-900' },
  { name: 'Neon Green', class: 'bg-lime-400', hover: 'hover:bg-lime-500' },
  { name: 'Navy', class: 'bg-blue-950', hover: 'hover:bg-blue-900' },
  { name: 'Bright Yellow', class: 'bg-yellow-400', hover: 'hover:bg-yellow-500' },
];

export default function StationColorManager({ defaultCollapsed = false }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [selectedColors, setSelectedColors] = useState({});
  const queryClient = useQueryClient();

  const { data: stations = [] } = useQuery({
    queryKey: ['stations-colors'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number'),
  });

  const updateStationMutation = useMutation({
    mutationFn: ({ id, color }) => base44.entities.Station.update(id, { color }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stations-colors'] });
      queryClient.invalidateQueries({ queryKey: ['stations'] });
      toast.success('Station color updated');
    },
    onError: () => {
      toast.error('Failed to update station color');
    },
  });

  const handleColorSelect = (stationId, colorClass) => {
    setSelectedColors(prev => ({ ...prev, [stationId]: colorClass }));
    updateStationMutation.mutate({ id: stationId, color: colorClass });
  };

  return (
    <div className="bg-slate-900/50 backdrop-blur-sm border border-white/10 rounded-xl overflow-hidden shadow-lg">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full p-6 border-b border-white/10 bg-gradient-to-r from-slate-500/10 to-slate-600/10 hover:from-slate-500/15 hover:to-slate-600/15 transition-all flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-slate-500 to-slate-700 rounded-lg flex items-center justify-center">
            <Palette className="w-5 h-5 text-white" />
          </div>
          <h4 className="text-white font-bold text-lg">Station Colors</h4>
        </div>
        <div className="text-slate-400 text-sm">
          {collapsed ? 'Click to expand' : 'Click to collapse'}
        </div>
      </button>

      {!collapsed && (
        <div className="p-6 space-y-6">
          <p className="text-slate-400 text-sm mb-4">
            Assign colors to stations for better visual distinction across the app
          </p>

          {stations.map((station) => {
            const currentColor = selectedColors[station.id] || station.color || 'bg-blue-600';
            
            return (
              <div key={station.id} className="bg-slate-800/50 border border-white/10 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 ${currentColor} rounded-lg shadow-lg`} />
                    <span className="text-white font-semibold">{station.name}</span>
                  </div>
                </div>
                
                <div className="grid grid-cols-6 gap-2">
                  {COLOR_OPTIONS.map((color) => (
                    <button
                      key={color.class}
                      onClick={() => handleColorSelect(station.id, color.class)}
                      className={`relative h-10 ${color.class} ${color.hover} rounded-lg transition-all duration-200 flex items-center justify-center group`}
                      title={color.name}
                    >
                      {currentColor === color.class && (
                        <Check className="w-5 h-5 text-white" />
                      )}
                      <div className="absolute inset-0 border-2 border-white/20 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}