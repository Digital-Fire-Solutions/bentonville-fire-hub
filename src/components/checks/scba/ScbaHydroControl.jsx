import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Check, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { HYDRO_STATUS, hydroInfo } from './scbaUtils';

export default function ScbaHydroControl({ bottle }) {
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(bottle.hydro_test_date || '');
  const queryClient = useQueryClient();

  const hydro = hydroInfo(bottle);
  const statusMeta = HYDRO_STATUS[hydro.status];

  const saveMutation = useMutation({
    mutationFn: async () => {
      const me = await base44.auth.me();
      await base44.entities.ScbaBottle.update(bottle.id, { hydro_test_date: date });

      const existing = await base44.entities.ScbaFillLog.filter({
        bottle_id: bottle.id,
        log_type: 'hydro_test',
      });
      const alreadyLogged = existing.some(
        log => String(log.filled_at).slice(0, 10) === date
      );

      if (!alreadyLogged) {
        await base44.entities.ScbaFillLog.create({
          bottle_id: bottle.id,
          bottle_number: bottle.bottle_number,
          log_type: 'hydro_test',
          filled_at: new Date(`${date}T12:00:00`).toISOString(),
          performed_by_name: me?.full_name,
          performed_by_email: me?.email,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scba-fill-logs'] });
      queryClient.invalidateQueries({ queryKey: ['scba-bottles'] });
      setEditing(false);
      toast.success('Hydro test date updated');
    },
  });

  return (
    <div className="px-2.5 py-2 rounded-lg bg-slate-900/60 border border-slate-700/40">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] uppercase tracking-widest text-slate-500">Hydro test</p>
        {!editing && (
          <button
            onClick={() => {
              setDate(bottle.hydro_test_date || '');
              setEditing(true);
            }}
            className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300"
          >
            <Pencil className="w-3 h-3" /> Update
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
        <p className="text-white font-semibold text-[11px]">
          Last {bottle.hydro_test_date || '—'} · Due {hydro.dueLabel} ({hydro.years}-yr)
        </p>
        <span className={`text-[10px] px-1.5 py-0.5 rounded border ${statusMeta.chip}`}>
          {statusMeta.label}
        </span>
      </div>

      {editing && (
        <div className="mt-1.5 flex items-center gap-1.5">
          <Input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="bg-slate-700 border-slate-600 text-white text-xs h-7 flex-1"
          />
          <Button
            size="sm"
            disabled={!date || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            className="h-7 px-2 bg-emerald-600 hover:bg-emerald-700"
          >
            <Check className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setEditing(false)}
            className="h-7 px-2 text-slate-400"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}