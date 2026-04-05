import React from 'react';
import { Award, TrendingUp, AlertTriangle, Clock, Calendar, CheckCircle, ChevronRight } from 'lucide-react';
import { Button } from '../ui/button';
import GlassCard from '../ui/GlassCard';
import AssignedPathProgress from './AssignedPathProgress';
import { format, differenceInDays, isBefore } from 'date-fns';
import { useEMSCertificationCycle } from '../../hooks/useEMSCertificationCycle';

export default function CEUDashboard({ 
  currentUser, 
  ceuRecords, 
  certifications, 
  categories, 
  myAssignments,
  onAddCEU,
  onCompleteAssignment,
  onSelectCertification
}) {
  const { cycleInfo, filterCEUsByCurrentCycle } = useEMSCertificationCycle(currentUser?.email);
  const now = new Date();
  const totalHours = ceuRecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);
  const { current: currentCycleCEUs } = filterCEUsByCurrentCycle(ceuRecords);
  const currentCycleHours = currentCycleCEUs.reduce((s, ceu) => s + (ceu.ceu_hours || 0), 0);
  
  // Calculate hours by category
  const byCategory = {};
  categories.forEach(cat => {
    const catHours = ceuRecords
      .filter(r => r.training_type === cat.name)
      .reduce((s, r) => s + r.ceu_hours, 0);
    byCategory[cat.name] = { earned: catHours, required: cat.required_hours || 0 };
  });

  // Find alerts
  const expiredCerts = certifications.filter(c => c.expiration_date && isBefore(new Date(c.expiration_date), now));
  const expiringSoon = certifications.filter(c => {
    if (!c.expiration_date) return false;
    const d = differenceInDays(new Date(c.expiration_date), now);
    return d >= 0 && d <= 60;
  });
  const needsCompletion = certifications.filter(c => c.needs_completion);
  const pendingAssignments = myAssignments.filter(a => a.status === 'pending');

  // Get EMS category for recert chart
  const emsCategory = categories.find(c => c.name === 'EMS');

  return (
    <div className="space-y-5">
      {/* Alerts */}
      {(needsCompletion.length > 0 || pendingAssignments.length > 0 || expiredCerts.length > 0) && (
        <div className="space-y-2">
          {needsCompletion.map(c => (
            <div key={c.id} className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-amber-300 font-semibold text-xs">Action Required</p>
                <p className="text-white text-sm">{c.certification_name} — add cert number, issue & expiration dates.</p>
              </div>
            </div>
          ))}
          {expiredCerts.length > 0 && (
            <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <div className="text-white text-sm">{expiredCerts.length} certification(s) have expired</div>
            </div>
          )}
          {pendingAssignments.length > 0 && (
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-blue-400 flex-shrink-0" />
                <p className="text-blue-300 font-semibold text-xs uppercase tracking-wide">{pendingAssignments.length} Training Assignment{pendingAssignments.length > 1 ? 's' : ''} Pending</p>
              </div>
              {pendingAssignments.map(a => (
                <div key={a.id} className="flex items-center justify-between gap-2 bg-blue-900/20 rounded-lg px-3 py-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{a.training_title}</p>
                    <p className="text-slate-400 text-xs">{a.training_type} · {a.required_hours}h required{a.due_date ? ` · Due ${a.due_date}` : ''}</p>
                    {a.notes && <p className="text-slate-500 text-xs italic mt-0.5">{a.notes}</p>}
                  </div>
                  <button
                    onClick={() => onCompleteAssignment(a)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors flex-shrink-0"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    Complete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Summary Cards - Clickable */}
      <div className="grid grid-cols-2 gap-3">
        <button 
          onClick={() => expiringSoon.length > 0 && onSelectCertification(expiringSoon[0])}
          className={`${expiringSoon.length > 0 ? 'cursor-pointer hover:opacity-80 transition-opacity' : 'cursor-default'}`}
          disabled={expiringSoon.length === 0}
        >
          <GlassCard padding="p-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-yellow-400 flex-shrink-0" />
              <div>
                <p className="text-xl font-bold text-white">{expiringSoon.length}</p>
                <p className="text-xs text-slate-400">Expiring Soon</p>
              </div>
            </div>
          </GlassCard>
        </button>
        <button 
          onClick={() => expiredCerts.length > 0 && onSelectCertification(expiredCerts[0])}
          className={`${expiredCerts.length > 0 ? 'cursor-pointer hover:opacity-80 transition-opacity' : 'cursor-default'}`}
          disabled={expiredCerts.length === 0}
        >
          <GlassCard padding="p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <div>
                <p className="text-xl font-bold text-white">{expiredCerts.length}</p>
                <p className="text-xs text-slate-400">Expired</p>
              </div>
            </div>
          </GlassCard>
        </button>
      </div>

      {/* Recertification Cycle Info */}
      {cycleInfo && (
        <GlassCard padding="p-4" className="bg-gradient-to-r from-indigo-600/10 to-blue-600/10 border border-indigo-500/30">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className={`w-5 h-5 ${
                  cycleInfo.isExpired ? 'text-red-400' : cycleInfo.isExpiringSoon ? 'text-yellow-400' : 'text-indigo-400'
                }`} />
                <div>
                  <p className="text-white font-semibold text-sm">{cycleInfo.nremtLevel} Recert Cycle</p>
                  <p className="text-slate-400 text-xs">
                    {format(new Date(cycleInfo.cycleStart), 'MMM d')} - {format(new Date(cycleInfo.cycleEnd), 'MMM d, yyyy')}
                  </p>
                </div>
              </div>
              <div className="text-right">
                {cycleInfo.isExpired ? (
                  <p className="text-red-400 text-xs font-bold">EXPIRED</p>
                ) : (
                  <p className={`text-xs font-semibold ${
                    cycleInfo.isExpiringSoon ? 'text-yellow-400' : 'text-green-400'
                  }`}>
                    {cycleInfo.daysRemaining} days left
                  </p>
                )}
              </div>
            </div>
            
            {/* CEU Progress */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">CEU Progress (Current Cycle)</span>
                <span className="text-slate-400">{currentCycleHours.toFixed(1)}/{cycleInfo.ceuRequired} hrs</span>
              </div>
              <div className="h-2 bg-slate-700/50 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    currentCycleHours >= cycleInfo.ceuRequired ? 'bg-green-500' :
                    currentCycleHours >= (cycleInfo.ceuRequired * 0.6) ? 'bg-yellow-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${Math.min((currentCycleHours / cycleInfo.ceuRequired) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>
        </GlassCard>
      )}

      {/* Career Paths */}
      <AssignedPathProgress userEmail={currentUser?.email} />



      {/* CEU by Category */}
      {Object.keys(byCategory).length > 0 && (
        <GlassCard padding="p-5">
          <h3 className="text-white font-semibold mb-4">CEU Hours by Category</h3>
          <div className="space-y-3">
            {Object.entries(byCategory)
              .filter(([_, { earned }]) => earned > 0)
              .map(([catName, { earned, required }]) => (
                <div key={catName}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-medium">{catName}</span>
                    <span className="text-slate-400">{earned.toFixed(1)}/{required}h</span>
                  </div>
                  <div className="w-full h-2 bg-slate-700/50 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        earned >= required ? 'bg-emerald-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${Math.min((earned / Math.max(required, 1)) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </GlassCard>
      )}

      {/* Quick Add Button */}
      <Button onClick={onAddCEU} className="w-full bg-emerald-600 hover:bg-emerald-700 h-10">
        + Log Training
      </Button>
    </div>
  );
}