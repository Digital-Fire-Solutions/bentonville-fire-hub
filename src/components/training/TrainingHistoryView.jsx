import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { Trash2, Edit2 } from 'lucide-react';
import { Button } from '../ui/button';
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
      <div className="space-y-2">
        <div>
          <p className="text-xs text-slate-400 font-semibold uppercase mb-2">Training Type</p>
          <div className="flex flex-wrap gap-2">
            {typeOptions.map(t => (
              <button
                key={t}
                onClick={() => {
                  setTypeFilter(t);
                  setSubTypeFilter('all');
                }}
                className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                  typeFilter === t
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'
                }`}
              >
                {t === 'all' ? 'All' : t}
              </button>
            ))}
          </div>
        </div>

        {subTypeOptions.length > 1 && (
          <div>
            <p className="text-xs text-slate-400 font-semibold uppercase mb-2">Sub-category</p>
            <div className="flex flex-wrap gap-2">
              {subTypeOptions.map(s => (
                <button
                  key={s}
                  onClick={() => setSubTypeFilter(s)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                    subTypeFilter === s
                      ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                      : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'
                  }`}
                >
                  {s === 'all' ? 'All' : s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Records */}
      {filteredRecords.length === 0 ? (
        <GlassCard padding="p-6" className="text-center">
          <p className="text-slate-400">No matching records</p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredRecords.map(rec => (
            <GlassCard
              key={rec.id}
              padding="p-4"
              className="border border-white/5 hover:border-white/10 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white truncate">{rec.training_title}</p>
                    <p className="text-xs text-slate-400">{rec.provider_name}</p>
                  </div>
                  <span className="text-lg font-bold text-emerald-400 flex-shrink-0">{rec.ceu_hours}h</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded border ${getColor(rec.training_type)}`}>
                    {rec.training_type}
                  </span>
                  {rec.training_sub_type && (
                    <span className="text-xs px-2 py-0.5 rounded border border-slate-600 text-slate-300 bg-slate-700/50">
                      {rec.training_sub_type}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-400 pt-1 border-t border-white/5">
                  <p>{format(new Date(rec.completion_date), 'MMM d, yyyy')}</p>
                  {rec.notes && <p className="line-clamp-1 text-slate-500 mt-1">{rec.notes}</p>}
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit(rec)}
                    className="flex-1 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 h-8"
                  >
                    <Edit2 className="w-3.5 h-3.5 mr-1.5" /> Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(rec.id)}
                    className="flex-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 h-8"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Delete
                  </Button>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <p className="text-xs text-slate-500 text-center">
        {filteredRecords.length} record{filteredRecords.length !== 1 ? 's' : ''} total
      </p>
    </div>
  );
}