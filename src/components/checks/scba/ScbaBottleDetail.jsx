import React, { useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ScbaFillForm from './ScbaFillForm';
import ScbaHydroControl from './ScbaHydroControl';
import ScbaOutOfServiceControl from './ScbaOutOfServiceControl';
import { DEFAULT_FILL_PSI, LOG_TYPE_META, cylinderType, fillInfo, hydroInfo, lifeInfo } from './scbaUtils';

export const formatStamp = ts => {
  if (!ts) return '—';
  const d = new Date(ts);
  return isNaN(d.getTime()) ? '—' : format(d, 'MMM d, yyyy · h:mm a');
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'fill', label: 'Fills' },
  { id: 'hydro_test', label: 'Hydro tests' },
];

export default function ScbaBottleDetail({ bottle, logs = [], canLog = true }) {
  const [showForm, setShowForm] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [filter, setFilter] = useState('all');
  const queryClient = useQueryClient();

  const fill = fillInfo(bottle, logs);
  const hydro = hydroInfo(bottle);
  const life = lifeInfo(bottle);
  const typeMeta = cylinderType(bottle);

  // Include the bottle's recorded hydro date even if no log exists for it yet
  const history = useMemo(() => {
    const entries = [...logs];
    if (bottle.hydro_test_date) {
      const hasLog = logs.some(
        l => l.log_type === 'hydro_test' && String(l.filled_at).slice(0, 10) === bottle.hydro_test_date
      );
      if (!hasLog) {
        entries.push({
          id: `bottle-hydro-${bottle.id}`,
          log_type: 'hydro_test',
          filled_at: new Date(`${bottle.hydro_test_date}T12:00:00`).toISOString(),
        });
      }
    }
    return entries.sort((a, b) => new Date(b.filled_at) - new Date(a.filled_at));
  }, [logs, bottle.hydro_test_date, bottle.id]);

  const visibleHistory = filter === 'all' ? history : history.filter(l => l.log_type === filter);

  const saveMutation = useMutation({
    mutationFn: async data => {
      const me = await base44.auth.me();
      return base44.entities.ScbaFillLog.create({
        ...data,
        bottle_id: bottle.id,
        bottle_number: bottle.bottle_number,
        performed_by_name: me?.full_name,
        performed_by_email: me?.email,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scba-fill-logs'] });
      setShowForm(false);
      setShowHistory(true);
      toast.success('Fill logged');
    },
  });

  return (
    <div className="px-2.5 pb-2.5 pt-1.5 space-y-2 border-t border-slate-700/40">
      <div className="grid grid-cols-2 gap-2">
        <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Current PSI</p>
          <p className={`font-bold text-sm ${fill.low ? 'text-amber-300' : 'text-white'}`}>
            {fill.psi ? `${fill.psi.toLocaleString()} PSI` : '—'}
          </p>
          {fill.percent !== null && (
            <p className={`text-[10px] ${fill.low ? 'text-amber-300' : 'text-slate-500'}`}>
              {fill.percent}% of {fill.rated.toLocaleString()}
              {fill.low ? ` · needs fill (min ${fill.threshold.toLocaleString()})` : ''}
            </p>
          )}
        </div>
        <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Last filled</p>
          <p className="text-white font-semibold text-[11px]">
            {fill.lastFill ? formatStamp(fill.lastFill.filled_at) : 'No fills logged'}
          </p>
          {fill.lastFill?.fill_location && (
            <p className="text-[10px] text-slate-500 truncate">{fill.lastFill.fill_location}</p>
          )}
        </div>
      </div>

      <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Cylinder</p>
          {life.status === 'expired' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-red-500/15 text-red-300 border-red-500/40">
              Past {life.lifeYears}-yr life
            </span>
          )}
          {life.status === 'retiring' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/40">
              Retires in {life.daysUntil} days
            </span>
          )}
        </div>
        <p className="text-white font-semibold text-[11px]">
          {typeMeta.label} · Mfr {bottle.manufacture_date || '—'} ·{' '}
          {life.retireLabel !== '—' ? `Retires ${life.retireLabel}` : `${hydro.years}-yr hydro, no life limit`}
        </p>
      </div>

      <ScbaHydroControl bottle={bottle} />
      <ScbaOutOfServiceControl record={bottle} label={bottle.bottle_number} />

      <div className="flex items-center gap-2 flex-wrap">
        {canLog && !showForm && (
          <Button
            size="sm"
            onClick={() => setShowForm(true)}
            className="bg-sky-600 hover:bg-sky-700 h-7 text-xs"
          >
            <Plus className="w-3.5 h-3.5 mr-1" /> Log fill
          </Button>
        )}
        {history.length > 0 && (
          <button
            onClick={() => setShowHistory(h => !h)}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-1"
          >
            {showHistory ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            {showHistory ? 'Hide' : 'Show'} history ({history.length})
          </button>
        )}
      </div>

      {showForm && (
        <ScbaFillForm
          defaultPsi={fill.psi || DEFAULT_FILL_PSI}
          defaultLocation={fill.lastFill?.fill_location || ''}
          onSave={data => saveMutation.mutate(data)}
          onCancel={() => setShowForm(false)}
          saving={saveMutation.isPending}
        />
      )}

      {showHistory && history.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1">
            {FILTERS.map(f => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-2 py-0.5 rounded-full text-[10px] border ${
                  filter === f.id
                    ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                    : 'bg-slate-800/60 text-slate-400 border-slate-700/50 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
            {visibleHistory.length === 0 && (
              <p className="text-[11px] text-slate-500 px-1 py-1">No entries for this filter.</p>
            )}
            {visibleHistory.map(log => (
              <div key={log.id} className="px-2 py-1.5 rounded-md bg-slate-800/50 border border-slate-700/40">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border ${LOG_TYPE_META[log.log_type]?.chip}`}>
                    {LOG_TYPE_META[log.log_type]?.label}
                  </span>
                  <span className="text-[11px] text-slate-300 font-medium">
                    {log.psi ? `${log.psi.toLocaleString()} PSI` : ''}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {formatStamp(log.filled_at)}
                  {log.fill_location ? ` · ${log.fill_location}` : ''}
                  {log.performed_by_name ? ` · ${log.performed_by_name}` : ''}
                </p>
                {log.notes && <p className="text-[11px] text-slate-500">{log.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}