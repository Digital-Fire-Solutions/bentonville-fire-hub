import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Palette, Save } from 'lucide-react';
import { toast } from 'sonner';

export default function StationColorManager({ defaultCollapsed = false }) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [editingColors, setEditingColors] = useState({});
  const queryClient = useQueryClient();

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number')
  });

  const updateStationMutation = useMutation({
    mutationFn: ({ stationId, color }) => 
      base44.entities.Station.update(stationId, { color }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries(['stations']);
      setEditingColors(prev => ({ ...prev, [variables.stationId]: undefined }));
      toast.success('Station color updated');
    }
  });

  const handleColorChange = (stationId, value) => {
    setEditingColors(prev => ({ ...prev, [stationId]: value }));
  };

  const handleSaveColor = (station) => {
    const newColor = editingColors[station.id];
    if (newColor !== undefined) {
      updateStationMutation.mutate({ stationId: station.id, color: newColor });
    }
  };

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
        <p className="text-sm text-slate-400 mb-4">Enter a Tailwind color name for each station (e.g., blue, red, emerald, indigo, purple, orange)</p>
        
        <div className="space-y-3">
          {stations.map(station => {
            const currentColor = editingColors[station.id] !== undefined ? editingColors[station.id] : (station.color || 'blue');
            const hasChanges = editingColors[station.id] !== undefined && editingColors[station.id] !== station.color;
            
            const colorMap = {
              blue: 'from-blue-500 to-blue-600',
              red: 'from-red-500 to-red-600',
              green: 'from-green-500 to-green-600',
              purple: 'from-purple-500 to-purple-600',
              orange: 'from-orange-500 to-orange-600',
              pink: 'from-pink-500 to-pink-600',
              cyan: 'from-cyan-500 to-cyan-600',
              indigo: 'from-indigo-500 to-indigo-600',
              emerald: 'from-emerald-500 to-emerald-600',
              amber: 'from-amber-500 to-amber-600',
              teal: 'from-teal-500 to-teal-600',
              rose: 'from-rose-500 to-rose-600',
              yellow: 'from-yellow-500 to-yellow-600',
              lime: 'from-lime-500 to-lime-600',
              sky: 'from-sky-500 to-sky-600',
              violet: 'from-violet-500 to-violet-600',
              fuchsia: 'from-fuchsia-500 to-fuchsia-600',
              slate: 'from-slate-500 to-slate-600'
            };
            
            const gradientClass = colorMap[currentColor] || 'from-blue-500 to-blue-600';
            
            return (
              <div key={station.id} className="bg-slate-800/50 rounded-lg p-4 border border-white/5">
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h5 className="text-white font-medium text-sm">{station.name}</h5>
                      <span className="text-xs text-slate-500">Station {station.number}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        value={currentColor}
                        onChange={(e) => handleColorChange(station.id, e.target.value)}
                        placeholder="blue"
                        className="bg-slate-900/50 border-white/10 text-white h-9 text-sm"
                      />
                      {hasChanges && (
                        <Button
                          onClick={() => handleSaveColor(station)}
                          size="sm"
                          disabled={updateStationMutation.isPending}
                          className="bg-green-600 hover:bg-green-700 h-9"
                        >
                          <Save className="w-3.5 h-3.5 mr-1.5" />
                          Save
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${gradientClass} shadow-lg border border-white/10`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}