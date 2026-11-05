import React, { useEffect, useRef } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';

const ITEM_H = 40;
const YEARS = Array.from({ length: 19 }, (_, i) => i); // 0 – 18
const MONTHS = Array.from({ length: 12 }, (_, i) => i); // 0 – 11
const KILOGRAMS = Array.from({ length: 70 }, (_, i) => i + 1); // 1 – 70 kg

// One tumbler wheel. Scroll it, wheel it, or tap the arrows — it always settles on a number.
function Drum({ label, unit, values, value, onChange }) {
  const scrollRef = useRef(null);
  const syncingRef = useRef(false);
  const index = Math.max(0, values.indexOf(value));

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = index * ITEM_H;
    if (Math.abs(el.scrollTop - target) > 1) {
      syncingRef.current = true;
      el.scrollTo({ top: target, behavior: 'smooth' });
      const timer = setTimeout(() => {
        syncingRef.current = false;
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [index]);

  const step = (dir) => {
    const next = values[Math.min(values.length - 1, Math.max(0, index + dir))];
    if (next !== value) onChange(next);
  };

  const handleScroll = () => {
    if (syncingRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const i = Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / ITEM_H)));
    if (values[i] !== value) onChange(values[i]);
  };

  return (
    <div className="flex flex-col items-center">
      <span className="text-[10px] uppercase tracking-widest text-slate-400 mb-1">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => step(-1)}
          className="p-1 text-slate-500 hover:text-amber-300 transition-colors"
          aria-label={`Decrease ${label}`}
        >
          <ChevronUp className="w-4 h-4" />
        </button>

        <div className="relative w-16 rounded-lg bg-slate-950/80 border border-slate-700 overflow-hidden shadow-inner">
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-10 z-10 border-y-2 border-amber-400/70 bg-amber-400/5" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-8 z-10 bg-gradient-to-b from-slate-950 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 z-10 bg-gradient-to-t from-slate-950 to-transparent" />
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="drum-scroll h-[120px] overflow-y-auto snap-y snap-mandatory"
            style={{ paddingTop: ITEM_H, paddingBottom: ITEM_H }}
          >
            {values.map((v) => (
              <div key={v} className="h-10 flex items-center justify-center snap-center font-mono tabular-nums">
                <span className={v === value ? 'text-2xl font-bold text-amber-300' : 'text-lg text-slate-500'}>
                  {v}
                </span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => step(1)}
          className="p-1 text-slate-500 hover:text-amber-300 transition-colors"
          aria-label={`Increase ${label}`}
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>
      <span className="text-[10px] uppercase tracking-wider text-slate-500 mt-1">{unit}</span>
    </div>
  );
}

// The briefcase lock: age wheels (years + months) or a single weight wheel, depending on mode.
export default function PediatricAgePicker({ mode, age, weight, onAgeChange, onWeightChange }) {
  return (
    <div className="relative rounded-xl border border-slate-700 bg-slate-800/60 p-3">
      <style>{`.drum-scroll::-webkit-scrollbar{display:none}.drum-scroll{scrollbar-width:none}`}</style>
      <div className="flex items-start justify-center gap-3">
        {mode === 'weight' ? (
          <Drum label="Weight" unit="kg" values={KILOGRAMS} value={weight} onChange={onWeightChange} />
        ) : (
          <>
            <Drum
              label="Years"
              unit="0 – 18"
              values={YEARS}
              value={age.years}
              onChange={(years) => onAgeChange({ ...age, years })}
            />
            <span className="pt-14 text-2xl font-mono text-slate-600">:</span>
            <Drum
              label="Months"
              unit="0 – 11"
              values={MONTHS}
              value={age.months}
              onChange={(months) => onAgeChange({ ...age, months })}
            />
          </>
        )}
      </div>
    </div>
  );
}