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
                    whileHover={{ scale: 1.03, y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 17 }}
                    className="relative rounded-xl overflow-hidden h-full"
                  >
                    {/* Gradient wash */}
                    <div className={`absolute inset-0 bg-gradient-to-br ${item.tileGradient} opacity-15 group-hover:opacity-30 transition-opacity duration-500`} />
                    {/* Persistent outer glow — intensifies on hover */}
                    <div className={`absolute -inset-0.5 bg-gradient-to-br ${item.tileGradient} opacity-20 group-hover:opacity-50 blur-md transition-opacity duration-500 rounded-xl`} />
                    {/* Content */}
                    <div className="relative flex flex-col items-center justify-center text-center py-5 sm:py-6 px-2">
                      <div className="relative mb-2.5">
                        <div className={`absolute -inset-1 ${item.glow} rounded-xl blur-lg group-hover:blur-xl transition-all duration-500`} />
                        <div className={`relative w-12 h-12 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br ${item.tileGradient} border border-white/25 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-lg`}>
                          <Icon className="w-6 h-6 text-white" />
                        </div>
                      </div>
                      <div className="flex flex-col items-center">
                        <h3 className="text-lg sm:text-lg font-bold text-white tracking-tight">{item.label}</h3>
                        <p className={`text-xs sm:text-xs font-medium ${item.accent}`}>{item.subtitle}</p>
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