import React from 'react';
import { Award, TrendingUp, AlertTriangle, Clock } from 'lucide-react';
import { Button } from '../ui/button';
import GlassCard from '../ui/GlassCard';
import AssignedPathProgress from './AssignedPathProgress';
import RecertProgressChart from './RecertProgressChart';
import { format, differenceInDays, isBefore } from 'date-fns';

export default function CEUDashboard({ 
  currentUser, 
  ceuRecords, 
  certifications, 
  categories, 
  myAssignments,
  onAddCEU 
}) {
  const now = new Date();
  const totalHours = ceuRecords.reduce((s, r) => s + (r.ceu_hours || 0), 0);
  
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
            <div className="flex items-start gap-3 bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
              <Award className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
              <div className="text-white text-sm">{pendingAssignments.length} training assignment(s) pending</div>
            </div>
          )}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <GlassCard padding="p-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            <div>
              <p className="text-xl font-bold text-white">{totalHours.toFixed(1)}</p>
              <p className="text-xs text-slate-400">CEU Hours</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-400 flex-shrink-0" />
            <div>
              <p className="text-xl font-bold text-white">{certifications.length}</p>
              <p className="text-xs text-slate-400">Certifications</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-yellow-400 flex-shrink-0" />
            <div>
              <p className="text-xl font-bold text-white">{expiringSoon.length}</p>
              <p className="text-xs text-slate-400">Expiring Soon</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard padding="p-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <div>
              <p className="text-xl font-bold text-white">{expiredCerts.length}</p>
              <p className="text-xs text-slate-400">Expired</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Career Paths */}
      <AssignedPathProgress userEmail={currentUser?.email} />

      {/* Recert Tracker */}
      {emsCategory && (
        <RecertProgressChart 
          userCerts={certifications} 
          userCEUs={ceuRecords}
          emsCategory={emsCategory}
        />
      )}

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