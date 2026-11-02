import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, Undo2, Check, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function ScbaOutOfServiceControl({ bottle }) {
  const isOOS = bottle.condition === 'out_of_service';
  const [tagging, setTagging] = useState(false);
  const [reason, setReason] = useState(bottle.oos_reason || '');
  const queryClient = useQueryClient();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['scba-bottles'] });

  const tagMutation = useMutation({
    mutationFn: async () => {
      const me = await base44.auth.me();
      return base44.entities.ScbaBottle.update(bottle.id, {
        condition: 'out_of_service',
        oos_reason: reason.trim() || null,
        oos_since: new Date().toISOString().slice(0, 10),
        oos_by: me?.full_name || null,
      });
    },
    onSuccess: () => {
      invalidate();
      setTagging(false);
      toast.success(`${bottle.bottle_number} tagged out of service`);
    },
  });

  const returnMutation = useMutation({
    mutationFn: () =>
      base44.entities.ScbaBottle.update(bottle.id, {
        condition: 'ok',
        oos_reason: null,
        oos_since: null,
        oos_by: null,
      }),
    onSuccess: () => {
      invalidate();
      toast.success(`${bottle.bottle_number} returned to service`);
    },
  });

  if (isOOS) {
    return (
      <div className="px-2.5 py-2 rounded-lg bg-red-500/10 border border-red-500/30 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-widest text-red-300 flex items-center gap-1">
              <Ban className="w-3 h-3" /> Out of service
            </p>
            <p className="text-[11px] text-slate-300">
              {bottle.oos_since || 'Date not recorded'}
              {bottle.oos_by ? ` · ${bottle.oos_by}` : ''}
            </p>
            {bottle.oos_reason && <p className="text-[11px] text-slate-400">{bottle.oos_reason}</p>}
          </div>
          <Button
            size="sm"
            disabled={returnMutation.isPending}
            onClick={() => returnMutation.mutate()}
            className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700 flex-shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5 mr-1" /> Return
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {!tagging ? (
        <button
          onClick={() => setTagging(true)}
          className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300 px-1"
        >
          <Ban className="w-3.5 h-3.5" /> Tag out of service
        </button>
      ) : (
        <div className="p-2 rounded-lg bg-slate-900/70 border border-red-500/30 space-y-1.5">
          <Input
            autoFocus
            placeholder="Reason (damage, failed test, expired life)"
            value={reason}
            onChange={e => setReason(e.target.value)}
            className="bg-slate-700 border-slate-600 text-white text-sm h-8"
          />
          <div className="flex gap-1.5">
            <Button
              size="sm"
              disabled={tagMutation.isPending}
              onClick={() => tagMutation.mutate()}
              className="h-7 text-xs bg-red-600 hover:bg-red-700"
            >
              <Check className="w-3.5 h-3.5 mr-1" /> Tag out
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setTagging(false)}
              className="h-7 text-xs text-slate-400"
            >
              <X className="w-3.5 h-3.5 mr-1" /> Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}