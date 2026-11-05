import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, addDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  cleanPattern, isValidPattern, isDarkDay, platoonsOf, normalizeRotationConfig, rotationCycle,
  getShiftForDate, setActiveRotationConfig, ROTATION_PRESETS, DARK_LABEL, DARK,
} from '@/utils/rotation';
import { SHIFT_COLORS } from '@/utils/shiftUtils';

const PREVIEW_DAYS = 14;

/**
 * Where the department's shift pattern lives. The pattern is one character per day:
 * A–F are platoons, anything else is a day nobody works (Kelly / off). That covers
 * 24/48, 24/72, 48/96, modified Kelly and any other cycle, and it drives the calendar,
 * staffing, payroll, coverage and the assistant.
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
  const [form, setForm] = useState({
    pattern: saved.pattern,
    anchorShift: saved.anchorShift,
    anchorDate: saved.anchorDate,
  });

  useEffect(() => {
    setForm({ pattern: saved.pattern, anchorShift: saved.anchorShift, anchorDate: saved.anchorDate });
  }, [saved.pattern, saved.anchorShift, saved.anchorDate]);

  const typed = cleanPattern(form.pattern);
  const valid = isValidPattern(typed);

  const draft = useMemo(() => (valid ? normalizeRotationConfig({
    rotation_pattern: typed,
    rotation_anchor_date: form.anchorDate,
    rotation_anchor_shift: form.anchorShift,
  }) : null), [typed, form.anchorDate, form.anchorShift, valid]);

  const cycle = draft ? rotationCycle(draft) : [];
  const platoons = draft ? platoonsOf(draft.pattern) : [];
  const darkDays = cycle.filter(isDarkDay).length;
  const perPlatoon = platoons.map((p) => [p, cycle.filter((d) => d === p).length]);
  const uneven = perPlatoon.length > 0 && perPlatoon.some(([, n]) => n !== perPlatoon[0][1]);

  const preview = draft
    ? Array.from({ length: PREVIEW_DAYS }, (_, i) => {
      const day = addDays(new Date(), i);
      return { day, shift: getShiftForDate(day, draft) };
    })
    : [];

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
      rebuildSchedule();
    },
  });

  // A new pattern makes the rotation shifts already written out wrong, so rebuild the
  // next 120 days: stale days are cancelled and the correct ones written.
  const rebuildSchedule = async () => {
    try {
      await base44.functions.invoke('generateRotation', {
        start_date: format(new Date(), 'yyyy-MM-dd'),
        end_date: format(addDays(new Date(), 120), 'yyyy-MM-dd'),
      });
      queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
      queryClient.invalidateQueries({ queryKey: ['scheduler-shifts'] });
      toast.success('Upcoming schedule rebuilt for the new cycle');
    } catch (e) {
      toast.error('Pattern saved, but the upcoming schedule could not be rebuilt. Review the calendar before publishing changes.');
    }
  };

  const applyPreset = (preset) => {
    const cleaned = cleanPattern(preset.pattern);
    const presetPlatoons = platoonsOf(cleaned);
    setForm((f) => ({
      ...f,
      pattern: cleaned,
      anchorShift: presetPlatoons.includes(f.anchorShift) ? f.anchorShift : presetPlatoons[0],
    }));
  };

  const dirty = form.pattern !== saved.pattern
    || form.anchorShift !== saved.anchorShift
    || form.anchorDate !== saved.anchorDate;

  return (
    <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4 space-y-4">
      <div>
        <p className="text-white font-semibold text-sm">Shift Rotation</p>
        <p className="text-slate-400 text-xs">
          One character per day: A–F are platoons, anything else is a day nobody works.
          Build any cycle from it.
        </p>
      </div>

      <div>
        <p className="text-[11px] text-slate-500 uppercase tracking-wide mb-1.5">Presets</p>
        <div className="flex flex-wrap gap-1.5">
          {ROTATION_PRESETS.map((preset) => {
            const presetPattern = cleanPattern(preset.pattern);
            const active = presetPattern === typed;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.note}
                onClick={() => applyPreset(preset)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-700/60 border-slate-600 text-slate-300 hover:text-white hover:border-blue-500/50'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        {(() => {
          const activePreset = ROTATION_PRESETS.find((p) => cleanPattern(p.pattern) === typed);
          return activePreset ? <p className="text-[11px] text-slate-500 mt-1.5">{activePreset.note}</p> : null;
        })()}
      </div>

      <div>
        <label className="text-xs text-slate-400 mb-1 block">Pattern</label>
        <Input
          value={form.pattern}
          onChange={(e) => setForm((f) => ({ ...f, pattern: e.target.value.toUpperCase() }))}
          className="bg-slate-700 border-slate-600 text-white font-mono tracking-widest uppercase"
          placeholder="ABC"
        />
        <p className="text-[11px] text-slate-500 mt-1">
          Letters work a platoon; type <span className="font-mono text-slate-400">-</span> for a
          Kelly/off day. Example: <span className="font-mono text-slate-400">ABC</span> is 24/48,
          <span className="font-mono text-slate-400"> ABCD</span> is 24/72,
          <span className="font-mono text-slate-400"> AABBCC</span> is 48/96.
        </p>
        {!valid && (
          <p className="text-[11px] text-amber-400 mt-1">
            Use at least two days and one platoon letter (A–F).
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Pattern Starts On</label>
          <Input
            type="date"
            value={form.anchorDate}
            onChange={(e) => setForm((f) => ({ ...f, anchorDate: e.target.value }))}
            className="bg-slate-700 border-slate-600 text-white"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Platoon Working That Date</label>
          <div className="flex flex-wrap gap-1.5">
            {platoons.map((platoon) => (
              <button
                key={platoon}
                type="button"
                onClick={() => setForm((f) => ({ ...f, anchorShift: platoon }))}
                className={`flex-1 min-w-9 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                  form.anchorShift === platoon
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-700 border-slate-600 text-slate-300 hover:text-white'
                }`}
              >
                {platoon}
              </button>
            ))}
          </div>
        </div>
      </div>

      {draft && (
        <div className="space-y-2">
          <p className="text-xs text-slate-400">
            <span className="text-slate-200 font-semibold">{platoons.length}</span> platoons
            <span className="text-slate-600"> · </span>
            <span className="text-slate-200 font-semibold">{cycle.length}</span>-day cycle
            {darkDays > 0 && (
              <>
                <span className="text-slate-600"> · </span>
                <span className="text-slate-200 font-semibold">{darkDays}</span> Kelly/off
                {darkDays === 1 ? ' day' : ' days'}
              </>
            )}
            <span className="text-slate-600"> · </span>
            {perPlatoon.map(([p, n]) => `${p} works ${n}`).join(' · ')}
          </p>

          <div className="flex flex-wrap gap-1">
            {cycle.map((letter, idx) => (
              <span
                key={idx}
                className={`w-6 h-6 flex items-center justify-center rounded border text-[10px] font-bold ${
                  isDarkDay(letter) ? SHIFT_COLORS[DARK] : SHIFT_COLORS[letter] || SHIFT_COLORS[DARK]
                }`}
              >
                {isDarkDay(letter) ? 'K' : letter}
              </span>
            ))}
          </div>

          {uneven && (
            <p className="text-[11px] text-amber-400">
              The platoons don't work the same number of days in this cycle — repeat or lengthen
              the pattern to even them out.
            </p>
          )}

          <div>
            <p className="text-[11px] text-slate-500 uppercase tracking-wide mb-1">Next {PREVIEW_DAYS} days</p>
            <div className="flex flex-wrap gap-1">
              {preview.map(({ day, shift }) => (
                <div
                  key={format(day, 'yyyy-MM-dd')}
                  className={`px-2 py-1 rounded-lg border text-[11px] ${
                    isDarkDay(shift) ? SHIFT_COLORS[DARK] : SHIFT_COLORS[shift] || SHIFT_COLORS[DARK]
                  }`}
                >
                  <span className="opacity-70">{format(day, 'EEE')}</span>
                  <span className="font-bold ml-1">{isDarkDay(shift) ? DARK_LABEL : shift}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-slate-500">
          Changing this re-labels every schedule day. Recorded past shifts keep their letters.
        </p>
        <Button
          size="sm"
          onClick={() => save.mutate({ pattern: typed, anchorDate: draft.anchorDate, anchorShift: draft.anchorShift })}
          disabled={!valid || !dirty || save.isPending}
          className="bg-blue-600 hover:bg-blue-700 flex-shrink-0"
        >
          Save Pattern
        </Button>
      </div>
    </div>
  );
}