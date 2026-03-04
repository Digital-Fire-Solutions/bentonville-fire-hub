import React, { useState } from 'react';
import { Award, Plus, X, Pencil, AlertTriangle, Clock, CheckCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import GlassCard from '../ui/GlassCard';
import { format, differenceInDays, isBefore } from 'date-fns';
import { useCEUCategories } from './useCEUCategories';

export default function CEUCertifications({ 
  certifications, 
  categories,
  onAdd,
  onEdit,
  onDelete
}) {
  const { getColor } = useCEUCategories();
  const [typeFilter, setTypeFilter] = useState('all');
  const now = new Date();

  const categoryNames = categories.map(c => c.name);

  const filteredCerts = typeFilter === 'all'
    ? certifications
    : certifications.filter(c => c.training_type === typeFilter);

  if (certifications.length === 0) {
    return (
      <div className="space-y-4">
        <GlassCard padding="p-8" className="text-center">
          <Award className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 mb-4">No certifications added yet</p>
          <Button onClick={onAdd} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" /> Add Your First Cert
          </Button>
        </GlassCard>
      </div>
    );
  }

  return (
     <div className="space-y-4">
       {/* Controls */}
       <div className="flex flex-wrap items-center justify-between gap-3">
         <div className="flex items-center gap-2 flex-wrap">
           <span className="text-xs text-slate-400 font-semibold uppercase">Filter:</span>
           {['all', ...categoryNames].map(cat => (
             <button
               key={cat}
               onClick={() => setTypeFilter(cat)}
               className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                 typeFilter === cat
                   ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                   : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'
               }`}
             >
               {cat === 'all' ? 'All' : cat}
             </button>
           ))}
         </div>
         <Button onClick={onAdd} size="sm" className="bg-blue-600 hover:bg-blue-700">
           <Plus className="w-4 h-4 mr-1" /> Add Cert
         </Button>
       </div>

      {/* Certifications Grid */}
      {filteredCerts.length === 0 ? (
        <GlassCard padding="p-6" className="text-center">
          <p className="text-slate-400">No certifications in this category</p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredCerts.map(cert => {
            const hasExpDate = !!cert.expiration_date;
            const daysLeft = hasExpDate ? differenceInDays(new Date(cert.expiration_date), now) : null;
            const isExpired = daysLeft !== null && daysLeft < 0;
            const isWarning = !isExpired && daysLeft !== null && daysLeft <= 60;

            return (
              <GlassCard 
                key={cert.id} 
                padding="p-4" 
                className={`border ${
                  cert.needs_completion ? 'border-amber-500/30' :
                  isExpired ? 'border-red-500/30' :
                  isWarning ? 'border-yellow-500/30' :
                  'border-white/5'
                }`}
              >
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white truncate">{cert.certification_name}</p>
                      <p className="text-xs text-slate-400">{cert.certifying_body}</p>
                      {cert.training_type && (
                        <span className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded border ${getColor(cert.training_type)}`}>
                          {cert.training_type}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button 
                        onClick={() => onEdit(cert)} 
                        className="text-slate-500 hover:text-blue-400 transition-colors p-1"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => onDelete(cert.id)} 
                        className="text-slate-600 hover:text-red-400 transition-colors p-1"
                        title="Delete"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Cert Number */}
                  {cert.certification_number && (
                    <p className="text-xs text-slate-500">#{cert.certification_number}</p>
                  )}

                  {/* Expiration Status */}
                  {hasExpDate ? (
                    <div className="text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-slate-400">Expires</span>
                        <span className={`font-semibold ${
                          isExpired ? 'text-red-400' :
                          isWarning ? 'text-yellow-400' :
                          'text-green-400'
                        }`}>
                          {isExpired ? `Expired ${Math.abs(daysLeft)}d ago` : `${daysLeft}d remaining`}
                        </span>
                      </div>
                      <p className="text-slate-500">{format(new Date(cert.expiration_date), 'MMM d, yyyy')}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-400">⚠ No expiration date set</p>
                  )}

                  {/* Status Indicators */}
                  <div className="flex flex-wrap gap-1 pt-2 border-t border-white/5">
                    {cert.needs_completion && (
                      <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-1 rounded border border-amber-500/30 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Incomplete
                      </span>
                    )}
                    {isExpired && !cert.needs_completion && (
                      <span className="text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded border border-red-500/30 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Expired
                      </span>
                    )}
                    {isWarning && !cert.needs_completion && (
                      <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded border border-yellow-500/30 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Renew Soon
                      </span>
                    )}
                    {!isExpired && !isWarning && !cert.needs_completion && (
                      <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" /> Valid
                      </span>
                    )}
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}