import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Activity, AlertTriangle, TrendingDown, Clock } from 'lucide-react';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

const RISK_STYLES = {
  critical: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/40', label: 'Critical' },
  high: { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/40', label: 'High' },
  moderate: { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/40', label: 'Moderate' },
  low: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/40', label: 'Low' },
};

export default function WellnessDashboard({ stations }) {
  const [scores, setScores] = useState(null);

  const calcMutation = useMutation({
    mutationFn: () => base44.functions.invoke('calculateWellnessScores', {}),
    onSuccess: (res) => {
      setScores(res.data.scores);
      toast.success(`Scored ${res.data.scores.length} personnel`);
    },
    onError: (e) => toast.error(e?.response?.data?.error || 'Could not calculate scores'),
  });

  const stationName = (id) => stations?.find(s => s.id === id)?.name || id || '—';

  const atRisk = scores?.filter(s => s.risk_level === 'critical' || s.risk_level === 'high') || [];

  return (
    <div className="space-y-4">
      <GlassCard className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-500/20 flex items-center justify-center">
              <Activity className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h3 className="text-white font-semibold text-sm">Wellness & Burnout Dashboard</h3>
              <p className="text-slate-400 text-xs">Fatigue risk scoring based on OT, consecutive days, and rest periods</p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => calcMutation.mutate()}
            disabled={calcMutation.isPending}
            className="bg-gradient-to-r from-rose-500 to-pink-600 text-xs"
          >
            <Activity className="w-3.5 h-3.5 mr-1.5" />
            {calcMutation.isPending ? 'Scoring...' : 'Calculate Scores'}
          </Button>
        </div>
      </GlassCard>

      {scores && atRisk.length > 0 && (
        <GlassCard className={`p-4 border-orange-500/30`}>
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-orange-400" />
            <span className="text-orange-300 text-sm font-medium">{atRisk.length} personnel at elevated burnout risk</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {atRisk.map(p => (
              <span key={p.email} className={`px-2 py-1 rounded text-xs ${RISK_STYLES[p.risk_level].bg} ${RISK_STYLES[p.risk_level].text}`}>
                {p.name} ({p.score})
              </span>
            ))}
          </div>
        </GlassCard>
      )}

      {scores && (
        <GlassCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-700/50 bg-slate-800/30">
                  <th className="text-left p-3 text-slate-400 font-medium">Personnel</th>
                  <th className="text-left p-3 text-slate-400 font-medium">Station</th>
                  <th className="text-center p-3 text-slate-400 font-medium">Score</th>
                  <th className="text-center p-3 text-slate-400 font-medium">Risk</th>
                  <th className="text-center p-3 text-slate-400 font-medium">OT (28d)</th>
                  <th className="text-center p-3 text-slate-400 font-medium">Hrs (7d)</th>
                  <th className="text-center p-3 text-slate-400 font-medium">Consec.</th>
                  <th className="text-center p-3 text-slate-400 font-medium">Min Rest</th>
                </tr>
              </thead>
              <tbody>
                {scores.map(p => {
                  const style = RISK_STYLES[p.risk_level];
                  return (
                    <tr key={p.email} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="p-3 text-white font-medium">{p.name}</td>
                      <td className="p-3 text-slate-400">{stationName(p.station)}</td>
                      <td className="p-3 text-center">
                        <span className={`font-bold ${style.text}`}>{p.score}</span>
                      </td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs ${style.bg} ${style.text}`}>{style.label}</span>
                      </td>
                      <td className="p-3 text-center text-slate-300">{p.ot_hours_28d}h</td>
                      <td className="p-3 text-center text-slate-300">{p.week_hours}h</td>
                      <td className="p-3 text-center text-slate-300">{p.consecutive_days}d</td>
                      <td className="p-3 text-center text-slate-300">{p.shortest_rest_hours !== null ? `${p.shortest_rest_hours}h` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {scores && scores.length === 0 && (
        <GlassCard className="p-8">
          <p className="text-slate-400 text-center text-sm">No active personnel found to score.</p>
        </GlassCard>
      )}
    </div>
  );
}