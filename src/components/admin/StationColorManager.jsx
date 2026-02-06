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
              blue: { from: '#3b82f6', to: '#2563eb' },
              red: { from: '#ef4444', to: '#dc2626' },
              green: { from: '#22c55e', to: '#16a34a' },
              purple: { from: '#a855f7', to: '#9333ea' },
              orange: { from: '#f97316', to: '#ea580c' },
              pink: { from: '#ec4899', to: '#db2777' },
              cyan: { from: '#06b6d4', to: '#0891b2' },
              indigo: { from: '#6366f1', to: '#4f46e5' },
              emerald: { from: '#10b981', to: '#059669' },
              amber: { from: '#f59e0b', to: '#d97706' },
              teal: { from: '#14b8a6', to: '#0d9488' },
              rose: { from: '#f43f5e', to: '#e11d48' },
              yellow: { from: '#eab308', to: '#ca8a04' },
              lime: { from: '#84cc16', to: '#65a30d' },
              sky: { from: '#0ea5e9', to: '#0284c7' },
              violet: { from: '#8b5cf6', to: '#7c3aed' },
              fuchsia: { from: '#d946ef', to: '#c026d3' },
              slate: { from: '#64748b', to: '#475569' }
            };
            
            const colors = colorMap[currentColor] || colorMap.blue;
            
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
                  <div 
                    className="w-12 h-12 rounded-lg shadow-lg border border-white/10"
                    style={{ 
                      background: `linear-gradient(to bottom right, ${colors.from}, ${colors.to})` 
                    }} 
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}