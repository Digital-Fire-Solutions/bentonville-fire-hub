import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Check, Trash2 } from 'lucide-react';
import { Input } from '../../ui/input';
import { Button } from '../../ui/button';
import { toast } from 'sonner';
import { format } from 'date-fns';

const CONDITION_STYLES = {
  ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  issue: 'bg-red-500/15 text-red-300 border-red-500/30',
  missing: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

const CONDITION_LABELS = {
  ok: 'OK',
  issue: 'Issue',
  missing: 'Missing',
};

export default function GearItemRow({ type, item, category, currentUser }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(null);
  const queryClient = useQueryClient();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['gear-items', currentUser.email] });
    queryClient.invalidateQueries({ queryKey: ['gear-all-items'] });
  };

  const saveMutation = useMutation({
    mutationFn: (values) => {
      const payload = {
        ...values,
        employee_email: currentUser.email,
        employee_name: currentUser.full_name || currentUser.email,
        category_id: category.id,
        item_type_id: type.id,
        item_name: type.name,
        checked_date: format(new Date(), 'yyyy-MM-dd'),
      };
      return item
        ? base44.entities.GearItem.update(item.id, payload)
        : base44.entities.GearItem.create(payload);
    },
    onSuccess: () => {
      refresh();
      setOpen(false);
      toast.success(`${type.name} saved`);
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => base44.entities.GearItem.delete(item.id),
    onSuccess: () => {
      refresh();
      setOpen(false);
      toast.success('Entry cleared');
    },
  });

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setForm({
      serial_number: item?.serial_number || '',
      size: item?.size || '',
      expiration_date: item?.expiration_date || '',
      condition: item?.condition || 'ok',
      notes: item?.notes || '',
    });
    setOpen(true);
  };

  const summary = [
    item?.serial_number && `SN ${item.serial_number}`,
    item?.size && `Size ${item.size}`,
    item?.expiration_date && `Exp ${item.expiration_date}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="rounded-lg border border-slate-700/40 bg-slate-800/20">
      <button onClick={toggle} className="w-full flex items-center gap-2 p-2.5 text-left">
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-white font-medium truncate">{type.name}</p>
          <p className="text-[11px] text-slate-400 truncate">
            {item ? summary || 'Recorded' : 'Not on file'}
          </p>
        </div>
        {item && (
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full border flex-shrink-0 ${
              CONDITION_STYLES[item.condition] || CONDITION_STYLES.ok
            }`}
          >
            {CONDITION_LABELS[item.condition] || 'OK'}
          </span>
        )}
      </button>

      {open && form && (
        <div className="border-t border-slate-700/40 p-3 space-y-2">
          {type.description && <p className="text-[11px] text-slate-500">{type.description}</p>}

          <div className="grid grid-cols-2 gap-2">
            {type.track_serial && (
              <Input
                placeholder="Serial / ID"
                value={form.serial_number}
                onChange={e => setForm(p => ({ ...p, serial_number: e.target.value }))}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8"
              />
            )}
            {type.track_size && (
              <Input
                placeholder="Size"
                value={form.size}
                onChange={e => setForm(p => ({ ...p, size: e.target.value }))}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8"
              />
            )}
            {type.track_expiration && (
              <Input
                type="date"
                value={form.expiration_date}
                onChange={e => setForm(p => ({ ...p, expiration_date: e.target.value }))}
                className="bg-slate-700 border-slate-600 text-white text-xs h-8"
              />
            )}
            <select
              value={form.condition}
              onChange={e => setForm(p => ({ ...p, condition: e.target.value }))}
              className="bg-slate-700 border border-slate-600 text-white rounded-md px-2 h-8 text-xs"
            >
              <option value="ok">In service / OK</option>
              <option value="issue">Needs attention</option>
              <option value="missing">Missing</option>
            </select>
          </div>

          <Input
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white text-xs h-8"
          />

          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => saveMutation.mutate(form)}
              disabled={saveMutation.isPending}
              className="bg-emerald-600 hover:bg-emerald-700 h-8"
            >
              <Check className="w-3.5 h-3.5 mr-1" />
              {saveMutation.isPending ? 'Saving...' : 'Save'}
            </Button>
            {item && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => clearMutation.mutate()}
                disabled={clearMutation.isPending}
                className="h-8 text-red-400 hover:text-red-300"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" /> Clear
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}