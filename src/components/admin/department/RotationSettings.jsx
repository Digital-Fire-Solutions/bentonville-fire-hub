import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, addDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { normalizeRotationConfig, rotationCycle, getShiftForDate, setActiveRotationConfig } from '@/utils/rotation';
import { SHIFT_COLORS } from '@/utils/shiftUtils';

const SHIFT_OPTIONS = ['A', 'B', 'C'];
const PREVIEW_DAYS = 8;

/**
 * Where the department's shift pattern lives. Whatever is saved here drives the
 * calendar, staffing, payroll, coverage and the assistant — the code no longer
 * carries a hard-coded anchor.
 */
export default function RotationSettings() {
  const queryClient = useQueryClient();
  const { data: config } = useQuery({
    queryKey: ['department-config'],
    queryFn: async () => {
      const rows = await base44.entities.DepartmentConfig.list();
      return rows[0] || null;
    },
    staleTime: 10 * 60 * 1000,
  });

  const saved = normalizeRotationConfig(config || {});
  const [form, setForm] = useState(saved);

  useEffect(() => {
    setForm(saved);
  }, [saved.pattern, saved.anchorShift, saved.anchorDate]);

  const save = useMutation({
    mutationFn: async (values) => {
      const payload = {
        rotation_pattern: values.pattern,
        rotation_anchor_date: values.anchorDate,
        rotation_anchor_shift: values.anchorShift,
      };
      if (config?.id) return base44.entities.DepartmentConfig.update(config.id, payload);
      return base44.entities.DepartmentConfig.create({ ...payload, is_active: true });
    },
    onSuccess: (record, values) => {
      setActiveRotationConfig(record || {
        rotation_pattern: values.pattern,
        rotation_anchor_date: values.anchorDate,
        rotation_anchor_shift: values.anchorShift,
      });
      queryClient.invalidateQueries({ queryKey: ['department-config'] });
      toast.success('Shift pattern saved');
    },
  });

  const typed = String(form.pattern || '').toUpperCase();
  const lettersOnly = typed.replace(/[^ABC]/g, '');
  const valid = lettersOnly.length >= SHIFT_OPTIONS.length;
  const dirty = form.pattern !== saved.pattern
    || form.anchorShift !== saved.anchorShift
    || form.anchorDate !== saved.anchorDate;

  const draft = normalizeRotationConfig({
    rotation_pattern: form.pattern,
    rotation_anchor_date: form.anchorDate,
    rotation_anchor_shift: form.anchorShift,
  });
  const cycle = rotationCycle(draft);
  const preview = Array.from({ length: PREVIEW_DAYS }, (_, i) => {
    const day = addDays(new Date(), i);
    return { day, shift: getShiftForDate(day, draft) };
  });

  return (
    <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4 space-y-4">
      <div>
        <p className="text-white font-semibold text-sm">Shift Rotation</p>
        <p className="text-slate-400 text-xs">
          The pattern every schedule is built from. Each run of the same letter is one tour, so
          CCAABB is a 48/96.
        </p>
      </div>

      <div>
        <label className="text-xs text-slate-400 mb-1 block">Shift Pattern</label>
        <Input
          value={form.pattern}
          onChange={(e) => setForm((f) => ({ ...f, pattern: e.target.value.toUpperCase() }))}
          className="bg-slate-700 border-slate-600 text-white font-mono tracking-widest uppercase"
          placeholder="CCAABB"
        />
        {!valid && (
          <p className="text-[11px] text-amber-400 mt-1">
            Use at least three letters of A, B or C — for example CCAABB.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Date This Pattern Starts</label>
          <Input
            type="date"
            value={form.anchorDate}
            onChange={(e) => setForm((f) => ({ ...f, anchorDate: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Shift Working That Date</label>
          <div className="flex gap-1.5">
            {SHIFT_OPTIONS.map((shift) => (
              <button
                key={shift}
                type="button"
                onClick={() => setForm((f) => ({ ...f, anchorShift: shift }))}
                className={`flex-1 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                  form.anchorShift === shift
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-700 border-slate-600 text-slate-300 hover:text-white'
                }`}
              >
                {shift}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs text-slate-400 mb-1.5">
          Cycle: <span className="font-mono text-slate-300">{cycle.join(' · ')}</span>
          {' — '}
          {cycle.length / (cycle.filter((s, i) => s !== cycle[i - 1]).length || 1) === 2
            ? '48-hour tours'
            : 'one tour per letter run'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {preview.map(({ day, shift }) => (
            <div
              key={format(day, 'yyyy-MM-dd')}
              className={`px-2 py-1 rounded-lg border text-[11px] ${SHIFT_COLORS[shift] || 'bg-slate-700/40 border-slate-600 text-slate-300'}`}
            >
              <span className="opacity-70">{format(day, 'EEE')}</span>
              <span className="font-bold ml-1">{shift}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-slate-500">
          Changing this re-labels every existing schedule day. Past shifts keep their recorded letters.
        </p>
        <Button
          size="sm"
          onClick={() => save.mutate({ ...draft, pattern: lettersOnly })}
          disabled={!valid || !dirty || save.isPending}
          className="bg-blue-600 hover:bg-blue-700 flex-shrink-0"
        >
          Save Pattern
        </Button>
      </div>
    </div>
  );
}