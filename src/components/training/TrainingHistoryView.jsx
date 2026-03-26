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
        <GlassCard padding="p-6" className="text-center">
          <p className="text-slate-400">No matching records</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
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

                <div className="flex flex-wrap gap-2 items-center">
                  <span className={`text-xs px-2 py-0.5 rounded border ${getColor(rec.training_type)}`}>
                    {rec.training_type}
                  </span>
                  {rec.training_sub_type && (
                    <span className="text-xs px-2 py-0.5 rounded border border-slate-600 text-slate-300 bg-slate-700/50">
                      {rec.training_sub_type}
                    </span>
                  )}
                  {rec.is_capce_verified && (
                    <div className="flex items-center gap-1 ml-auto">
                      <CheckCircle className="w-3 h-3 text-emerald-400" />
                      <span className="text-xs text-emerald-300 font-semibold">CAPCE Verified</span>
                    </div>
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
                    className="flex-1 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 h-8 text-xs"
                  >
                    <Edit2 className="w-3 h-3 mr-1" />
                    <span className="hidden sm:inline">Edit</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(rec.id)}
                    className="flex-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 h-8 text-xs"
                  >
                    <Trash2 className="w-3 h-3 mr-1" />
                    <span className="hidden sm:inline">Delete</span>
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