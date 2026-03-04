import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Megaphone, AlertTriangle } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

export default function AnnouncementsWidget() {
  const { data: bulletins = [] } = useQuery({
    queryKey: ['announcements-widget'],
    queryFn: () => base44.entities.Bulletin.filter({ is_active: true })
  });

  const sorted = [...bulletins].sort((a, b) => {
    const priorityOrder = { urgent: 0, important: 1, normal: 2 };
    return (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2);
  }).slice(0, 3);

  const priorityConfig = {
    urgent: { bg: 'bg-red-500/10', border: 'border-red-500/30', icon: '🔴', text: 'text-red-300' },
    important: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', icon: '🟡', text: 'text-amber-300' },
    normal: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', icon: '🔵', text: 'text-blue-300' }
  };

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
            <Megaphone className="w-4 h-4 text-amber-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Announcements</h3>
        </div>
      </div>

      {sorted.length > 0 ? (
        <div className="space-y-2">
          {sorted.map(bulletin => {
            const config = priorityConfig[bulletin.priority] || priorityConfig.normal;
            return (
              <div key={bulletin.id} className={`${config.bg} border ${config.border} rounded-lg p-2`}>
                <div className="flex items-start gap-2">
                  <span className="text-lg flex-shrink-0">{config.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-semibold text-white line-clamp-1">{bulletin.title}</p>
                    <p className={`text-[9px] ${config.text} line-clamp-2 mt-0.5`}>{bulletin.message}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-slate-400 text-xs">No announcements</p>
      )}
    </GlassCard>
  );
}