import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { TrendingUp } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';

export default function CEUProgressWidget({ currentUser }) {
  const { data: settings = [] } = useQuery({
    queryKey: ['ceu-settings'],
    queryFn: () => base44.entities.CEUSettings.filter({ setting_key: 'hour_requirements' })
  });

  const { data: records = [] } = useQuery({
    queryKey: ['ceu-records-widget', currentUser?.email],
    queryFn: () => base44.entities.CEURecord.filter({ user_email: currentUser?.email }),
    enabled: !!currentUser?.email
  });

  const hourRequirements = settings[0]?.setting_value?.total_hours || 20;
  const totalCEUs = records.reduce((sum, r) => sum + (r.ceu_hours || 0), 0);
  const progress = Math.min((totalCEUs / hourRequirements) * 100, 100);
  const remaining = Math.max(hourRequirements - totalCEUs, 0);

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-green-500/20 flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-green-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">CEU Progress</h3>
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative h-2 bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-green-400 to-emerald-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="bg-slate-800/40 rounded-lg p-2 border border-slate-700/50">
            <p className="text-[9px] text-slate-400">Earned</p>
            <p className="text-sm font-bold text-green-400">{totalCEUs}h</p>
          </div>
          <div className="bg-slate-800/40 rounded-lg p-2 border border-slate-700/50">
            <p className="text-[9px] text-slate-400">Needed</p>
            <p className={`text-sm font-bold ${remaining > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{remaining}h</p>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}