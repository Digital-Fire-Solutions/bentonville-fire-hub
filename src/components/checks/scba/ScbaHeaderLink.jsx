import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { isFlagged } from './scbaUtils';
import ScbaBottleIcon from './ScbaBottleIcon';

export default function ScbaHeaderLink() {
  const navigate = useNavigate();

  const { data: bottles = [] } = useQuery({
    queryKey: ['scba-bottles'],
    queryFn: () => base44.entities.ScbaBottle.filter({ is_active: true }, 'bottle_number'),
  });

  const flagged = bottles.filter(isFlagged).length;

  return (
    <button
      onClick={() => navigate('/ScbaBottles')}
      className="relative flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all backdrop-blur-sm"
    >
      <ScbaBottleIcon className="w-4 h-4 text-sky-400" />
      <span className="text-xs font-medium hidden sm:inline">SCBA</span>
      {flagged > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-900 text-[10px] font-bold flex items-center justify-center">
          {flagged}
        </span>
      )}
    </button>
  );
}