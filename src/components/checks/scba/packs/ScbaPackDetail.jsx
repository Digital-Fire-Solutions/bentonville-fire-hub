import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ClipboardCheck, Gauge, Wrench, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ScbaOutOfServiceControl from '../ScbaOutOfServiceControl';
import ScbaPackInspectionForm from './ScbaPackInspectionForm';
import ScbaPackServiceForm from './ScbaPackServiceForm';
import { READINESS, PACK_LOG_META, flowTestInfo, inspectionInfo, packLifeInfo } from './packUtils';
import { fillInfo, hydroInfo } from '../scbaUtils';

const formatStamp = ts => {
  if (!ts) return '—';
  const d = new Date(ts);
  return isNaN(d.getTime()) ? '—' : format(d, 'MMM d, yyyy · h:mm a');
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'inspection', label: 'Inspections' },
  { id: 'flow_test', label: 'Flow tests' },
  { id: 'repair', label: 'Repairs' },
];

const ACTIONS = [
  { id: 'inspection', label: 'Log inspection', icon: ClipboardCheck, cls: 'bg-sky-600 hover:bg-sky-700' },
  { id: 'flow_test', label: 'Log flow test', icon: Gauge, cls: 'bg-indigo-600 hover:bg-indigo-700' },
  { id: 'repair', label: 'Log repair', icon: Wrench, cls: 'bg-slate-700 hover:bg-slate-600' },
];

export default function ScbaPackDetail({ pack, logs = [], bottle, bottleLogs = [], readiness, canLog = true }) {
  const [form, setForm] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [filter, setFilter] = useState('all');
  const queryClient = useQueryClient();

  const insp = inspectionInfo(logs);
  const flow = flowTestInfo(pack);
  const life = packLifeInfo(pack);
  const readyMeta = READINESS[readiness.state];

  const bottleFill = bottle ? fillInfo(bottle, bottleLogs) : null;
  const bottleHydro = bottle ? hydroInfo(bottle) : null;

  const visibleHistory = filter === 'all' ? logs : logs.filter(l => l.log_type === filter);

  const saveMutation = useMutation({
    mutationFn: async data => {
      const me = await base44.auth.me();
      await base44.entities.ScbaPackLog.create({
        ...data,
        pack_id: pack.id,
        pack_number: pack.pack_number,
        performed_by_name: me?.full_name,
        performed_by_email: me?.email,
      });
      if (data.log_type === 'flow_test' && data.result === 'pass') {
        await base44.entities.ScbaPack.update(pack.id, {
          flow_test_date: format(new Date(data.performed_at), 'yyyy-MM-dd'),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scba-pack-logs'] });
      queryClient.invalidateQueries({ queryKey: ['scba-packs'] });
      setForm(null);
      setShowHistory(true);
      toast.success('Log saved');
    },
  });

  return (
    <div className="px-2.5 pb-2.5 pt-1.5 space-y-2 border-t border-slate-700/40">
      <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40 space-y-1">
        <div className="flex items-center gap-2">
          <span className={`text-[10px] px-1.5 py-0.5 rounded border ${readyMeta.chip}`}>{readyMeta.label}</span>
          <p className="text-[10px] uppercase tracking-widest text-slate-500">{readyMeta.label === 'Ready' ? 'Cleared to ride' : 'Readiness'}</p>
        </div>
        {readiness.reasons.length > 0 && (
          <ul className="space-y-0.5">
            {readiness.reasons.map(reason => (
              <li key={reason} className={`text-[11px] ${readyMeta.tone}`}>· {reason}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Last inspection</p>
          <p className="text-white font-semibold text-[11px]">{insp.lastLabel}</p>
          <p className="text-[10px] text-slate-500">
            {insp.dueLabel === '—' ? '30-day cycle' : `Next due ${insp.dueLabel}`}
          </p>
        </div>
        <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Annual flow test</p>
          <p className="text-white font-semibold text-[11px]">{flow.lastLabel}</p>
          <p className="text-[10px] text-slate-500">
            {flow.dueLabel === '—' ? 'No test on record' : `Next due ${flow.dueLabel}`}
          </p>
        </div>
      </div>

      <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] uppercase tracking-widest text-slate-500">Service life</p>
          {life.status === 'expired' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-red-500/15 text-red-300 border-red-500/40">
              Past 15-yr life
            </span>
          )}
          {life.status === 'retiring' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-amber-500/15 text-amber-300 border-amber-500/40">
              Retires in {life.daysUntil} days
            </span>
          )}
        </div>
        <p className="text-white font-semibold text-[11px]">
          {pack.make_model || 'Pack'} · Mfr {pack.manufacture_date || '—'} ·{' '}
          {life.retireLabel !== '—' ? `Retires ${life.retireLabel}` : 'No retirement date'}
        </p>
      </div>

      <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
        <p className="text-[10px] uppercase tracking-widest text-slate-500">Paired bottle</p>
        {bottle ? (
          <>
            <p className="text-white font-semibold text-[11px]">
              {bottle.bottle_number} · {bottleFill.psi ? `${bottleFill.psi.toLocaleString()} PSI` : 'no fill logged'}
              {bottleFill.low && <span className="text-amber-300"> (low)</span>}
            </p>
            <p className="text-[10px] text-slate-500">Hydro due {bottleHydro.dueLabel}</p>
          </>
        ) : (
          <p className="text-[11px] text-slate-400">No bottle assigned. Pair one when editing the pack.</p>
        )}
      </div>

      <ScbaOutOfServiceControl record={pack} entityName="ScbaPack" queryKey="scba-packs" label={pack.pack_number} />

      <div className="flex items-center gap-1.5 flex-wrap">
        {canLog &&
          ACTIONS.map(action => (
            <Button
              key={action.id}
              size="sm"
              onClick={() => setForm(form === action.id ? null : action.id)}
              className={`h-7 text-xs ${action.cls}`}
            >
              <action.icon className="w-3.5 h-3.5 mr-1" /> {action.label}
            </Button>
          ))}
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

      {form === 'inspection' && (
        <ScbaPackInspectionForm
          onSave={data => saveMutation.mutate(data)}
          onCancel={() => setForm(null)}
          saving={saveMutation.isPending}
        />
      )}
      {(form === 'flow_test' || form === 'repair') && (
        <ScbaPackServiceForm
          type={form}
          onSave={data => saveMutation.mutate(data)}
          onCancel={() => setForm(null)}
          saving={saveMutation.isPending}
        />
      )}

      {showHistory && logs.length > 0 && (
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
            {visibleHistory.map(log => {
              const failedItems = (log.checklist || []).filter(item => item.status === 'fail');
              return (
                <div key={log.id} className="px-2 py-1.5 rounded-md bg-slate-800/50 border border-slate-700/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${PACK_LOG_META[log.log_type]?.chip}`}>
                      {PACK_LOG_META[log.log_type]?.label}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded border ${
                        log.result === 'fail'
                          ? 'bg-red-500/15 text-red-300 border-red-500/40'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {log.result === 'fail' ? 'Fail' : 'Pass'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {formatStamp(log.performed_at)}
                    {log.technician ? ` · ${log.technician}` : ''}
                    {log.performed_by_name ? ` · ${log.performed_by_name}` : ''}
                  </p>
                  {failedItems.length > 0 && (
                    <p className="text-[11px] text-red-300">Failed: {failedItems.map(i => i.label).join(', ')}</p>
                  )}
                  {log.notes && <p className="text-[11px] text-slate-500">{log.notes}</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}