import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { Trash2, Edit2, CheckCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import GlassCard from '../ui/GlassCard';
import { useCEUCategories } from './useCEUCategories';

export default function TrainingHistoryView({ records, onEdit, onDelete }) {
  const { getColor } = useCEUCategories();
  const [typeFilter, setTypeFilter] = useState('all');
  const [subTypeFilter, setSubTypeFilter] = useState('all');

  const typeOptions = useMemo(() => {
    const types = new Set(['all']);
    records.forEach(r => types.add(r.training_type));
    return Array.from(types).sort((a, b) => a === 'all' ? -1 : a.localeCompare(b));
  }, [records]);

  const subTypeOptions = useMemo(() => {
    const types = new Set(['all']);
    records
      .filter(r => typeFilter === 'all' || r.training_type === typeFilter)
      .forEach(r => {
        if (r.training_sub_type) types.add(r.training_sub_type);
      });
    return Array.from(types).sort((a, b) => a === 'all' ? -1 : a.localeCompare(b));
  }, [records, typeFilter]);

  const filteredRecords = useMemo(() => {
    return records
      .filter(r => typeFilter === 'all' || r.training_type === typeFilter)
      .filter(r => subTypeFilter === 'all' || r.training_sub_type === subTypeFilter)
      .sort((a, b) => new Date(b.completion_date) - new Date(a.completion_date));
  }, [records, typeFilter, subTypeFilter]);

  if (records.length === 0) {
    return (
      <GlassCard padding="p-8" className="text-center">
        <p className="text-slate-400">No training records yet</p>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setSubTypeFilter('all'); }}>
          <SelectTrigger className="bg-slate-800 border-slate-700 text-white w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700 text-white">
            {typeOptions.map(t => (
              <SelectItem key={t} value={t} className="text-white">{t === 'all' ? 'All Types' : t}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {subTypeOptions.length > 1 && (
          <Select value={subTypeFilter} onValueChange={setSubTypeFilter}>
            <SelectTrigger className="bg-slate-800 border-slate-700 text-white w-full sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              {subTypeOptions.map(s => (
                <SelectItem key={s} value={s} className="text-white">{s === 'all' ? 'All Sub-categories' : s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Records */}
      {filteredRecords.length === 0 ? (
        <GlassCard padding="p-4" className="text-center">
          <p className="text-slate-400 text-sm">No matching records</p>
        </GlassCard>
      ) : (
        <div className="divide-y divide-white/5 rounded-xl overflow-hidden border border-white/5">
          {filteredRecords.map(rec => (
            <div
              key={rec.id}
              className="flex items-center gap-3 px-3 py-2.5 bg-slate-800/40 hover:bg-slate-800/60 transition-colors"
            >
              {/* Hours badge */}
              <span className="text-sm font-bold text-emerald-400 w-10 text-right flex-shrink-0">{rec.ceu_hours}h</span>

              {/* Main info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-sm font-medium text-white truncate">{rec.training_title}</p>
                  {rec.is_capce_verified && <CheckCircle className="w-3 h-3 text-emerald-400 flex-shrink-0" />}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <span className="text-xs text-slate-500">{format(new Date(rec.completion_date), 'MMM d, yyyy')}</span>
                  {rec.provider_name && <span className="text-xs text-slate-600">· {rec.provider_name}</span>}
                  <span className={`text-xs px-1.5 py-0 rounded border ${getColor(rec.training_type)}`}>{rec.training_type}</span>
                  {rec.training_sub_type && (
                    <span className="text-xs px-1.5 py-0 rounded border border-slate-600 text-slate-400 bg-slate-700/50">{rec.training_sub_type}</span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => onEdit(rec)} className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 rounded transition-colors">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => onDelete(rec.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-slate-500 text-center">
        {filteredRecords.length} record{filteredRecords.length !== 1 ? 's' : ''} total
      </p>
    </div>
  );
}