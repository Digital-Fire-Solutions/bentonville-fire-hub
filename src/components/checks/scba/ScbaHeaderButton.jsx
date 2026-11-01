import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Gauge } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import ScbaMasterList from './ScbaMasterList';
import { isFlagged } from './scbaUtils';

export default function ScbaHeaderButton() {
  const { data: bottles = [] } = useQuery({
    queryKey: ['scba-bottles'],
    queryFn: () => base44.entities.ScbaBottle.filter({ is_active: true }, 'bottle_number'),
  });

  const flagged = bottles.filter(isFlagged).length;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button className="relative flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all backdrop-blur-sm">
          <Gauge className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-medium hidden sm:inline">SCBA</span>
          {flagged > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-900 text-[10px] font-bold flex items-center justify-center">
              {flagged}
            </span>
          )}
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl bg-slate-900 border-slate-700 max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white text-left">SCBA Bottle Master List</DialogTitle>
        </DialogHeader>
        <ScbaMasterList editable={false} />
      </DialogContent>
    </Dialog>
  );
}