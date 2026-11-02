import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ScbaFillForm from './ScbaFillForm';
import { DEFAULT_FILL_PSI, LOG_TYPE_META } from './scbaUtils';

export const formatStamp = ts => {
  if (!ts) return '—';
  const d = new Date(ts);
  return isNaN(d.getTime()) ? '—' : format(d, 'MMM d, yyyy · h:mm a');
};

export default function ScbaBottleDetail({ bottle, logs = [], canLog = true }) {
  const [showForm, setShowForm] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const queryClient = useQueryClient();

  const lastFill = logs.find(l => l.log_type === 'fill');

  const saveMutation = useMutation({
    mutationFn: async data => {
      const me = await base44.auth.me();
      const created = await base44.entities.ScbaFillLog.create({
        ...data,
        bottle_id: bottle.id,
        bottle_number: bottle.bottle_number,
        performed_by_name: me?.full_name,
        performed_by_email: me?.email,
      });

      // A logged hydro test also refreshes the bottle's test date
      if (data.log_type === 'hydro_test') {
        const testDate = new Date(data.filled_at).toISOString().slice(0, 10);
        await base44.entities.ScbaBottle.update(bottle.id, { hydro_test_date: testDate });
      }

      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scba-fill-logs'] });
      queryClient.invalidateQueries({ queryKey: ['scba-bottles'] });
      setShowForm(false);
      setShowHistory(true);
      toast.success('Log saved');
    },
  });

  return (
    <div className="px-2.5 pb-2.5 pt-1.5 space-y-2 border-t border-slate-700/40">
      <div className="grid grid-cols-2 gap-2">
        <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Current PSI</p>
          <p className="text-white font-bold text-sm">
            {lastFill?.psi ? `${lastFill.psi.toLocaleString()} PSI` : '—'}
          </p>
        </div>
        <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Last filled</p>
          <p className="text-white font-semibold text-[11px]">
            {lastFill ? formatStamp(lastFill.filled_at) : 'No fills logged'}
          </p>
        </div>
      </div>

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
        {logs.length > 0 && (
          <button
            onClick={() => setShowHistory(h => !h)}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-1"
          >
            {showHistory ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            {showHistory ? 'Hide' : 'Show'} history ({logs.length})
          </button>
        )}
      </div>

      {showForm && (
        <ScbaFillForm
          defaultPsi={lastFill?.psi || DEFAULT_FILL_PSI}
          onSave={data => saveMutation.mutate(data)}
          onCancel={() => setShowForm(false)}
          saving={saveMutation.isPending}
        />
      )}

      {showHistory && logs.length > 0 && (
        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
          {logs.map(log => (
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
                {log.performed_by_name ? ` · ${log.performed_by_name}` : ''}
              </p>
              {log.notes && <p className="text-[11px] text-slate-500">{log.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}