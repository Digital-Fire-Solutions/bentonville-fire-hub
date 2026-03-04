import React, { useRef, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Radio } from 'lucide-react';
import QuickLinksMenu from './QuickLinksMenu';

const PRIORITY_CONFIG = {
  urgent:    { label: 'URGENT',    bar: 'bg-red-600',    text: 'text-red-400',    dot: 'bg-red-500',    badge: 'bg-red-600 text-white' },
  important: { label: 'ALERT',     bar: 'bg-amber-500',  text: 'text-amber-400',  dot: 'bg-amber-400',  badge: 'bg-amber-500 text-black' },
  normal:    { label: 'BULLETIN',  bar: 'bg-blue-600',   text: 'text-blue-400',   dot: 'bg-blue-400',   badge: 'bg-blue-600 text-white' },
};

export default function NewsTicker() {
  const tickerRef = useRef(null);
  const innerRef = useRef(null);
  const [duration, setDuration] = useState(30);

  const { data: bulletins = [] } = useQuery({
    queryKey: ['bulletins-ticker'],
    queryFn: () => base44.entities.Bulletin.filter({ is_active: true }),
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
  });

  // Sort: urgent first, then important, then normal
  const sorted = [...bulletins].sort((a, b) => {
    const order = { urgent: 0, important: 1, normal: 2 };
    return (order[a.priority] ?? 2) - (order[b.priority] ?? 2);
  });

  // Calculate scroll duration based on content length
  useEffect(() => {
    if (innerRef.current) {
      const width = innerRef.current.scrollWidth;
      // ~80px per second feels natural
      setDuration(Math.max(20, width / 80));
    }
  }, [sorted.length]);

  const highestPriority = sorted[0]?.priority || 'normal';
  const cfg = PRIORITY_CONFIG[highestPriority] || PRIORITY_CONFIG.normal;

  if (sorted.length === 0) {
    // Still render the ticker bar with Quick Links, just no scrolling text
    return (
      <div className={`sticky z-[9999] flex items-stretch border-b border-white/10 shadow-lg bg-slate-950/90 backdrop-blur-xl overflow-hidden`} style={{ top: 'var(--header-height, 82px)' }}>
        <div className={`flex-shrink-0 flex items-center gap-2 px-3 sm:px-4 ${PRIORITY_CONFIG.normal.bar} text-white text-xs font-bold uppercase tracking-widest`}>
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          <span className="hidden sm:inline">LIVE</span>
        </div>
        <div className="flex-1 flex items-center px-4 overflow-hidden">
          <span className="text-slate-500 text-xs italic">No active bulletins</span>
        </div>
        <div className="flex-shrink-0 flex items-center pr-2 pl-1 border-l border-white/10">
          <QuickLinksMenu />
        </div>
      </div>
    );
  }

  // Build the ticker content: all bulletins concatenated with separators
  const tickerItems = sorted.map((b, i) => {
    const pcfg = PRIORITY_CONFIG[b.priority] || PRIORITY_CONFIG.normal;
    return (
      <span key={b.id} className="inline-flex items-center gap-2 mx-6">
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded ${pcfg.badge} flex-shrink-0`}>
          <span className={`w-1.5 h-1.5 rounded-full ${pcfg.dot} inline-block`} />
          {pcfg.label}
        </span>
        <span className="text-white/90 text-sm font-medium whitespace-nowrap">{b.title}</span>
        {b.message && b.message !== b.title && (
          <span className="text-slate-400 text-sm whitespace-nowrap">— {b.message}</span>
        )}
        {i < sorted.length - 1 && (
          <span className="text-slate-600 mx-4 text-lg select-none">◆</span>
        )}
      </span>
    );
  });

  return (
    <div
      className={`sticky z-[9999] flex items-stretch border-b shadow-lg backdrop-blur-xl overflow-hidden ${
        highestPriority === 'urgent' ? 'border-red-700/40 bg-slate-950/95' :
        highestPriority === 'important' ? 'border-amber-700/30 bg-slate-950/95' :
        'border-white/10 bg-slate-950/90'
      }`}
      style={{ top: 'var(--header-height, 82px)', height: '36px' }}
    >
      {/* Left label badge */}
      <div className={`flex-shrink-0 flex items-center gap-2 px-3 sm:px-4 ${cfg.bar} text-white text-[11px] font-bold uppercase tracking-widest`}>
        <Radio className="w-3 h-3 animate-pulse" />
        <span className="hidden sm:inline">LIVE</span>
      </div>

      {/* Scrolling ticker content */}
      <div ref={tickerRef} className="flex-1 relative overflow-hidden flex items-center">
        {/* Fade edges */}
        <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-slate-950 to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-slate-950 to-transparent z-10 pointer-events-none" />

        <div
          ref={innerRef}
          className="flex items-center whitespace-nowrap"
          style={{
            animation: `ticker-scroll ${duration}s linear infinite`,
            willChange: 'transform',
          }}
        >
          {/* Duplicate for seamless loop */}
          {tickerItems}
          {tickerItems}
        </div>
      </div>

      {/* Quick links on the right */}
      <div className="flex-shrink-0 flex items-center pr-2 pl-1 border-l border-white/10">
        <QuickLinksMenu compact />
      </div>

      <style>{`
        @keyframes ticker-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}