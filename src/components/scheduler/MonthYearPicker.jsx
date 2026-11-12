import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const ITEM_H = 40;
const VISIBLE = 5;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// One snapping roller column: the row sitting in the center band is the selection.
function RollerColumn({ items, index, onSelect }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = index * ITEM_H;
    // Only on mount — the dialog body remounts each time it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const next = Math.round(el.scrollTop / ITEM_H);
    if (next !== index && next >= 0 && next < items.length) onSelect(next);
  };

  const jumpTo = (i) => {
    onSelect(i);
    scrollRef.current?.scrollTo({ top: i * ITEM_H, behavior: 'smooth' });
  };

  return (
    <div className="relative flex-1" style={{ height: ITEM_H * VISIBLE }}>
      <div className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 rounded-lg border border-red-500/50 bg-red-500/10" style={{ height: ITEM_H }} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-slate-900 to-transparent z-10" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-900 to-transparent z-10" />
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative h-full overflow-y-auto snap-y snap-mandatory roller-scroll"
      >
        <div style={{ height: ITEM_H * 2 }} />
        {items.map((label, i) => (
          <button
            key={`${label}-${i}`}
            type="button"
            onClick={() => jumpTo(i)}
            className={`w-full snap-center flex items-center justify-center text-sm transition-colors ${i === index ? 'text-white font-bold' : 'text-slate-500 hover:text-slate-300'}`}
            style={{ height: ITEM_H }}
          >
            {label}
          </button>
        ))}
        <div style={{ height: ITEM_H * 2 }} />
      </div>
    </div>
  );
}

export default function MonthYearPicker({ open, onOpenChange, value, onChange }) {
  const thisYear = new Date().getFullYear();
  const years = useMemo(() => {
    const start = Math.min(2020, thisYear - 5);
    const end = Math.max(thisYear + 6, value.getFullYear() + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [thisYear, value]);

  const [monthIndex, setMonthIndex] = useState(value.getMonth());
  const [yearIndex, setYearIndex] = useState(Math.max(0, years.indexOf(value.getFullYear())));

  useEffect(() => {
    if (!open) return;
    setMonthIndex(value.getMonth());
    setYearIndex(Math.max(0, years.indexOf(value.getFullYear())));
    // Reset each time the picker opens, from whatever month is on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const apply = () => {
    onChange(new Date(years[yearIndex], monthIndex, 1));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs bg-slate-900 border-slate-700 text-white p-5">
        <DialogHeader>
          <DialogTitle className="text-white text-base">Jump to month</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <RollerColumn items={MONTHS} index={monthIndex} onSelect={setMonthIndex} />
          <RollerColumn items={years.map(String)} index={yearIndex} onSelect={setYearIndex} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="text-slate-400 hover:text-white hover:bg-slate-800">Cancel</Button>
          <Button size="sm" onClick={apply} className="bg-red-600 hover:bg-red-500 text-white">Go</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}