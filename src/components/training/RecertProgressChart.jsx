import React, { useMemo } from 'react';
import { useCEUCategories } from './useCEUCategories';
import GlassCard from '../ui/GlassCard';
import { TrendingUp, AlertTriangle } from 'lucide-react';

export default function RecertProgressChart({ userCerts, userCEUs, emsCategory }) {
  const { getSubTypes } = useCEUCategories();
  
  // Determine user level (Paramedic or EMT)
  const userLevel = useMemo(() => {
    const hasParamedic = userCerts.some(c => 
      c.certification_name?.toLowerCase().includes('paramedic') && c.training_type === 'EMS'
    );
    return hasParamedic ? 'Paramedic' : 'EMT';
  }, [userCerts]);

  // Get subcategories and calculate requirements
  const subTypes = getSubTypes('EMS');
  const emsSettings = emsCategory?.sub_types || [];

  const recertData = subTypes.map(st => {
    // Extract the actual subtype name (could be string or object)
    const subType = typeof st === 'string' ? st : st.name;
    const settings = emsSettings.find(s => (typeof s === 'string' ? s : s.name) === subType);
    const isObjSettings = settings && typeof settings === 'object';
    
    // Get required hours based on user level
    const requiredHours = userLevel === 'Paramedic'
      ? (isObjSettings ? settings.paramedic_hours || 0 : 0)
      : (isObjSettings ? settings.emt_hours || 0 : 0);

    // Get earned hours
    const earnedHours = userCEUs
      .filter(r => r.training_sub_type === subType && r.training_type === 'EMS')
      .reduce((sum, r) => sum + r.ceu_hours, 0);

    const remaining = Math.max(0, requiredHours - earnedHours);
    const progress = requiredHours > 0 ? (earnedHours / requiredHours) * 100 : 0;

    return { subType, requiredHours, earnedHours, remaining, progress };
  }).filter(d => d.requiredHours > 0);

  if (recertData.length === 0) {
    return null;
  }

  const totalRequired = recertData.reduce((s, d) => s + d.requiredHours, 0);
  const totalEarned = recertData.reduce((s, d) => s + d.earnedHours, 0);
  const totalRemaining = recertData.reduce((s, d) => s + d.remaining, 0);
  const overallProgress = (totalEarned / totalRequired) * 100;
  const isOnTrack = totalRemaining <= 5; // Consider on track if <= 5 hours remaining

  return (
    <GlassCard padding="p-5" className="border border-emerald-500/20">
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" /> {userLevel} Recertification Progress
          </h3>
          <span className={`text-sm font-bold px-3 py-1 rounded-full ${
            isOnTrack 
              ? 'bg-emerald-500/20 text-emerald-400' 
              : 'bg-amber-500/20 text-amber-400'
          }`}>
            {totalRemaining}h remaining
          </span>
        </div>
        
        {/* Overall Progress */}
        <div className="mb-4">
          <div className="flex justify-between text-xs text-slate-400 mb-1">
            <span>Overall Progress</span>
            <span>{totalEarned.toFixed(1)}/{totalRequired}h</span>
          </div>
          <div className="w-full h-3 bg-slate-700/50 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                overallProgress >= 100 ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' :
                overallProgress >= 75 ? 'bg-gradient-to-r from-blue-400 to-emerald-400' :
                overallProgress >= 50 ? 'bg-gradient-to-r from-yellow-400 to-blue-400' :
                'bg-gradient-to-r from-orange-400 to-yellow-400'
              }`}
              style={{ width: `${Math.min(overallProgress, 100)}%` }}
            />
          </div>
        </div>

        {/* Subcategory Breakdown */}
        <div className="space-y-2.5">
          {recertData.map(({ subType, requiredHours, earnedHours, remaining, progress }) => (
            <div key={subType} className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">{subType}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">{earnedHours.toFixed(1)}/{requiredHours}h</span>
                  {remaining > 0 && (
                    <span className={`text-xs font-semibold ${remaining <= 2 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {remaining.toFixed(1)}h
                    </span>
                  )}
                </div>
              </div>
              <div className="w-full h-2 bg-slate-700/40 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    progress >= 100 ? 'bg-emerald-500' :
                    progress >= 75 ? 'bg-blue-500' :
                    progress >= 50 ? 'bg-yellow-500' :
                    'bg-orange-500'
                  }`}
                  style={{ width: `${Math.min(progress, 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {!isOnTrack && totalRemaining > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5 flex items-start gap-2 text-xs text-amber-400">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>You need {totalRemaining.toFixed(1)} more hours to complete your {userLevel} recertification.</span>
        </div>
      )}

      {overallProgress >= 100 && (
        <div className="mt-4 pt-4 border-t border-white/5 text-xs text-emerald-400">
          ✓ {userLevel} recertification requirements met!
        </div>
      )}
    </GlassCard>
  );
}