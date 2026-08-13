import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, Flame, BookOpen } from 'lucide-react';
import { createPageUrl } from '@/utils';

const HUB_ITEMS = [
  {
    id: 'ems', to: 'EMSProtocols', label: 'EMS', subtitle: 'Protocols', icon: Activity,
    tileGradient: 'from-blue-400 via-blue-500 to-indigo-600',
    glow: 'bg-blue-500/30', accent: 'text-blue-300', overlay: 'from-blue-500/15',
  },
  {
    id: 'fire', to: 'FireSOGs', label: 'Fire', subtitle: 'SOGs', icon: Flame,
    tileGradient: 'from-orange-400 via-orange-500 to-red-600',
    glow: 'bg-orange-500/30', accent: 'text-orange-300', overlay: 'from-orange-500/15',
  },
  {
    id: 'training', to: 'Training', label: 'Training', subtitle: 'Resources', icon: BookOpen,
    tileGradient: 'from-emerald-400 via-emerald-500 to-teal-600',
    glow: 'bg-emerald-500/30', accent: 'text-emerald-300', overlay: 'from-emerald-500/15',
  },
];

export default function HubNav({ items = ['ems', 'fire', 'training'] }) {
  const active = HUB_ITEMS.filter(i => items.includes(i.id));
  if (active.length === 0) return null;
  // Mobile: EMS and Fire sit side-by-side, Training spans full width below.
  // Desktop keeps the three-across row.
  const cols = active.length === 3 ? 'grid-cols-2 sm:grid-cols-3' : active.length === 2 ? 'grid-cols-2' : 'grid-cols-1';
  const spanFor = (idx) => {
    if (active.length === 3 && idx === 2) return 'col-span-2 sm:col-span-1';
    if (active.length === 1 && idx === 0) return 'col-span-2 sm:col-span-1';
    return '';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <div className="relative sm:rounded-2xl">
        {/* Ambient tri-color glow — desktop only */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500/20 via-orange-500/20 to-emerald-500/20 blur-xl rounded-2xl hidden sm:block" />
        {/* On mobile the tiles float directly on the page (no surrounding card); desktop keeps the windowed look */}
        <div className="relative sm:rounded-2xl sm:border sm:border-white/10 sm:bg-slate-900/80 sm:backdrop-blur-xl sm:p-3 sm:shadow-xl sm:shadow-black/30">
          <div className={`grid ${cols} gap-3 sm:gap-3`}>
            {active.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Link key={item.id} to={createPageUrl(item.to)} className={`group relative block ${spanFor(idx)}`}>
                  <motion.div
                    whileHover={{ scale: 1.02, y: -4 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 17 }}
                    className="relative rounded-2xl overflow-hidden h-full min-h-[100px] sm:min-h-[120px]"
                  >
                    {/* Solid gradient face */}
                    <div className={`absolute inset-0 bg-gradient-to-br ${item.tileGradient} opacity-90 group-hover:opacity-100 transition-opacity duration-500`} />
                    {/* Solid card body */}
                    <div className="absolute inset-[2px] rounded-2xl bg-slate-900/95" />
                    {/* Dim persistent glow border */}
                    <div className={`absolute inset-0 rounded-2xl ring-1 ring-inset ${item.glow} opacity-40 group-hover:opacity-80 transition-opacity duration-500`} />
                    {/* Glow on hover */}
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                      <div className={`absolute inset-0 ${item.glow} blur-xl`} />
                    </div>
                    {/* Content */}
                    <div className="relative z-10 h-full flex flex-col items-center justify-center text-center py-5 sm:py-6 px-2">
                      <div className="relative mb-2 sm:mb-2.5">
                        <div className={`absolute inset-0 ${item.glow} rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500`} />
                        <div className={`relative w-12 h-12 rounded-2xl bg-gradient-to-br ${item.tileGradient} border border-white/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500`}>
                          <Icon className="w-6 h-6 text-white" />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-white mb-0.5 tracking-tight">{item.label}</h3>
                        <p className={`text-sm font-medium ${item.accent}`}>{item.subtitle}</p>
                      </div>
                    </div>
                  </motion.div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
}