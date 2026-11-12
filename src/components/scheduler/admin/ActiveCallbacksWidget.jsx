import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { Phone, Plus, Pencil, Clock, MapPin, CircleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';
import { getRoleLabel } from '@/constants/scheduler';
import { parseDateOnly, todayStr } from '../../../utils/dateUtils';
import CallbackFormDialog from './CallbackFormDialog';

const PRIORITY_RANK = { critical: 3, urgent: 2, routine: 1 };
const PRIORITY_STYLE = {
  critical: 'bg-red-500/20 text-red-300 border-red-500/40',
  urgent: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  routine: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
};
const isStandby = (c) => (c.shift_type || '').toLowerCase().includes('standby');

/** Open callbacks, soonest shift first, filterable by platoon or standby. */
export default function ActiveCallbacksWidget({ stations = [], currentUser }) {
  const { platoons } = usePlatoonOptions();
  const [filter, setFilter] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const { data: callbacks = [], isLoading } = useQuery({
    queryKey: ['callback-requests', 'open'],
    queryFn: async () => {
      const res = await base44.entities.CallbackRequest.filter({ status: 'open' }, { limit: 100 });
      return res?.items || res || [];
    },
    staleTime: 60 * 1000,
  });

  const stationName = (id) => stations.find(s => s.id === id)?.name || '—';

  const counts = useMemo(() => {
    const map = { all: callbacks.length, standby: 0 };
    platoons.forEach(p => { map[p] = 0; });
    callbacks.forEach(c => {
      if (isStandby(c)) map.standby += 1;
      else if (map[c.shift_type] !== undefined) map[c.shift_type] += 1;
    });
    return map;
  }, [callbacks, platoons]);

  const rows = useMemo(() => {
    const scoped = callbacks.filter(c => filter === 'all' ? true : filter === 'standby' ? isStandby(c) : c.shift_type === filter);
    return scoped.sort((a, b) =>
      (a.shift_date || '9999-12-31').localeCompare(b.shift_date || '9999-12-31') ||
      (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0)
    );
  }, [callbacks, filter]);

  const openCreate = () => { setEditing(null); setDialogOpen(true); };
  const openEdit = (callback) => { setEditing(callback); setDialogOpen(true); };

  const chips = [{ id: 'all', label: 'All' }, ...platoons.map(p => ({ id: p, label: p })), { id: 'standby', label: 'Standby' }];

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-red-500/15 flex items-center justify-center shrink-0">
            <Phone className="w-4 h-4 text-red-400" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white">Active Callbacks</h3>
            <p className="text-[11px] text-slate-500">{callbacks.length} open · soonest shift first</p>
          </div>
        </div>
        <Button size="sm" onClick={openCreate} className="bg-red-600 hover:bg-red-700 h-8 px-3 text-xs font-semibold shrink-0">
          <Plus className="w-3.5 h-3.5 mr-1" />New Callback
        </Button>
      </div>

      <div className="flex items-center gap-1.5 px-4 py-2.5 overflow-x-auto roller-scroll border-b border-zinc-800/70">
        {chips.map(chip => {
          const active = filter === chip.id;
          const count = counts[chip.id] || 0;
          return (
            <button
              key={chip.id}
              onClick={() => setFilter(chip.id)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors ${active
                ? chip.id === 'standby' ? 'bg-orange-500/25 border-orange-500/50 text-orange-200' : 'bg-red-500/25 border-red-500/50 text-red-200'
                : 'bg-zinc-800/60 border-zinc-700/60 text-slate-400 hover:text-slate-200'}`}
            >
              {chip.label}<span className="ml-1 opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="max-h-[260px] overflow-y-auto p-2 space-y-1.5">
        {isLoading ? (
          <p className="text-xs text-slate-500 text-center py-6">Loading callbacks...</p>
        ) : rows.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">No active callbacks</p>
        ) : (
          rows.map(cb => {
            const overdue = (cb.shift_date || '') < todayStr();
            const parsed = parseDateOnly(cb.shift_date);
            return (
              <div key={cb.id} className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 ${overdue ? 'border-red-500/30 bg-red-500/5' : 'border-zinc-800 bg-zinc-950/40'}`}>
                <div className="w-14 shrink-0 text-center">
                  <div className="text-xs font-bold text-white">{parsed ? format(parsed, 'MMM d') : '—'}</div>
                  <div className="text-[10px] text-slate-500">{parsed ? format(parsed, 'EEE') : ''}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${PRIORITY_STYLE[cb.priority] || PRIORITY_STYLE.routine}`}>
                      {(cb.priority || 'routine').toUpperCase()}
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isStandby(cb) ? 'bg-orange-500/20 text-orange-300' : 'bg-slate-700/70 text-slate-200'}`}>
                      {isStandby(cb) ? 'STANDBY' : `${cb.shift_type}-SHIFT`}
                    </span>
                    {overdue && (
                      <span className="text-[10px] font-bold text-red-300 flex items-center gap-0.5"><CircleAlert className="w-3 h-3" />Overdue</span>
                    )}
                  </div>
                  <p className="text-xs text-white mt-1 truncate">
                    {[cb.required_rank, cb.required_ems_level].filter(Boolean).join(' · ') || getRoleLabel(cb.role || '') || 'Any personnel'}
                    <span className="text-slate-500"> · </span><span className="text-slate-300">{stationName(cb.station)}</span>
                  </p>
                  <p className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />
                      {cb.start_time && cb.end_time ? `${cb.start_time}–${cb.end_time}` : `${cb.hours || 24}h`}
                      {cb.hours ? ` (${cb.hours}h)` : ''}
                    </span>
                    <span className="flex items-center gap-1 capitalize"><MapPin className="w-3 h-3" />{(cb.reason || '').replace('_', ' ')}</span>
                  </p>
                  {cb.notes && <p className="text-[10px] text-orange-300/80 mt-0.5 truncate">{cb.notes}</p>}
                </div>
                <button
                  onClick={() => openEdit(cb)}
                  title="Edit callback"
                  className="shrink-0 w-7 h-7 rounded-lg border border-zinc-700 text-slate-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <CallbackFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        callback={editing}
        stations={stations}
        currentUser={currentUser}
      />
    </div>
  );
}