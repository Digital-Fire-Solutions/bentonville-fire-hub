import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { AlertTriangle, Cloud } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

export default function WeatherAlertsWidget() {
  const { data: alerts = [] } = useQuery({
    queryKey: ['weather-alerts-widget'],
    queryFn: () => base44.entities.WeatherAlert.filter({ is_active: true })
  });

  const severityConfig = {
    warning: { bg: 'bg-red-500/10', border: 'border-red-500/30', icon: 'text-red-400', text: 'text-red-300' },
    watch: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', icon: 'text-amber-400', text: 'text-amber-300' },
    advisory: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', icon: 'text-blue-400', text: 'text-blue-300' }
  };

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center">
            <Cloud className="w-4 h-4 text-orange-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Weather Alerts</h3>
        </div>
      </div>

      {alerts.length > 0 ? (
        <div className="space-y-2">
          {alerts.map(alert => {
            const config = severityConfig[alert.severity] || severityConfig.advisory;
            return (
              <div key={alert.id} className={`${config.bg} border ${config.border} rounded-lg p-2`}>
                <div className="flex items-start gap-2">
                  <AlertTriangle className={`w-3 h-3 ${config.icon} mt-0.5 flex-shrink-0`} />
                  <p className={`text-[9px] ${config.text} leading-tight`}>{alert.message}</p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="text-[10px] text-emerald-300">No active weather alerts</span>
        </div>
      )}
    </GlassCard>
  );
}