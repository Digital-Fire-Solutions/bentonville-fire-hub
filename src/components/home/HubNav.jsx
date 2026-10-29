import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, Flame, BookOpen } from 'lucide-react';
import { createPageUrl } from '@/utils';

const HUB_ITEMS = [
  {
    id: 'ems', to: 'EMSProtocols', label: 'EMS', subtitle: 'Protocols', icon: Activity,
    tileGradient: 'from-blue-500 via-blue-600 to-indigo-700',
    glow: 'bg-blue-500/20', accent: 'text-blue-300/60',
    iconRing: 'ring-blue-500/30', iconText: 'text-blue-400/80',
  },
  {
    id: 'fire', to: 'FireSOGs', label: 'Fire', subtitle: 'SOGs', icon: Flame,
    tileGradient: 'from-orange-500 via-orange-600 to-red-700',
    glow: 'bg-orange-500/20', accent: 'text-orange-300/60',
    iconRing: 'ring-orange-500/30', iconText: 'text-orange-400/80',
  },
  {
    id: 'training', to: 'Training', label: 'Training', subtitle: 'Resources & Schedule', icon: BookOpen,
    tileGradient: 'from-emerald-500 via-emerald-600 to-teal-700',
    glow: 'bg-emerald-500/20', accent: 'text-emerald-300/60',
    iconRing: 'ring-emerald-500/30', iconText: 'text-emerald-400/80',
  },
];

const SIZE = {
  small: { height: 'min-h-[100px] md:min-h-[160px]', icon: 'w-12 h-12 md:w-14 md:h-14', inner: 'w-6 h-6 md:w-7 md:h-7', title: 'text-xl md:text-2xl' },
  medium: { height: 'min-h-[140px] md:min-h-[220px]', icon: 'w-16 h-16 md:w-20 md:h-20', inner: 'w-8 h-8 md:w-10 md:h-10', title: 'text-2xl md:text-3xl' },
  large: { height: 'min-h-[160px] md:min-h-[260px]', icon: 'w-16 h-16 md:w-20 md:h-20', inner: 'w-8 h-8 md:w-10 md:h-10', title: 'text-2xl md:text-3xl' },
  full: { height: '', icon: 'w-12 h-12 md:w-14 md:h-14', inner: 'w-6 h-6 md:w-7 md:h-7', title: 'text-xl md:text-2xl' },
};

function HubTile({ item }) {
  const Icon = item.icon;
  const s = SIZE[item.size] || SIZE.medium;
  const isRow = item.size === 'full';

  return (
    <Link to={createPageUrl(item.to)} className="block h-full">
      <motion.div
        whileHover={{ scale: 1.02, y: -4 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 400, damping: 17 }}
        className={`group relative overflow-hidden rounded-2xl h-full ${s.height}`}
      >
        {/* Gradient face */}
        <div className={`absolute inset-0 bg-gradient-to-br ${item.tileGradient} opacity-50 group-hover:opacity-80 transition-opacity duration-500`} />
        {/* Card body */}
        <div className="absolute inset-[1px] backdrop-blur-xl rounded-2xl bg-slate-950/95" />
        {/* Hover glow */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
          <div className={`absolute inset-0 ${item.glow} blur-xl`} />
        </div>

        <div className={`relative ${isRow ? 'p-5 md:p-6' : 'p-5 md:p-10'} h-full flex items-center justify-center`}>
          <div className={`relative z-10 flex ${isRow ? 'flex-row items-center gap-4' : 'flex-col items-center text-center'}`}>
            <div className={`relative ${s.icon} ${isRow ? '' : 'mb-4 md:mb-5'}`}>
              <div className={`absolute inset-0 ${item.glow} rounded-2xl blur-xl opacity-50 group-hover:opacity-100 group-hover:blur-2xl transition-all duration-500`} />
              <div className={`relative w-full h-full rounded-2xl bg-slate-900 ring-1 ring-inset ${item.iconRing} flex items-center justify-center group-hover:scale-105 transition-all duration-500`}>
                <Icon className={`${s.inner} ${item.iconText}`} />
              </div>
            </div>
            <div>
              <h3 className={`${s.title} font-bold text-white mb-1 tracking-tight`}>{item.label}</h3>
              <p className={`${item.accent} text-sm ${isRow ? '' : 'md:text-base'} font-medium`}>{item.subtitle}</p>
            </div>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}

export default function HubNav({ items = ['ems', 'fire', 'training'] }) {
  const active = items
    .map(i => (typeof i === 'string' ? { id: i, size: 'medium' } : i))
    .map(i => {
      const base = HUB_ITEMS.find(h => h.id === i.id);
      return base ? { ...base, size: i.size || 'medium' } : null;
    })
    .filter(Boolean);

  if (active.length === 0) return null;

  const primary = active.filter(i => i.id === 'ems' || i.id === 'fire');
  const rest = active.filter(i => i.id !== 'ems' && i.id !== 'fire');
  const pairUp = primary.length === 2 && primary.every(i => i.size === 'medium');

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="flex flex-col gap-4 md:gap-6 w-full"
    >
      {pairUp ? (
        <div className="grid grid-cols-2 gap-4 md:gap-6">
          {primary.map(item => <HubTile key={item.id} item={item} />)}
        </div>
      ) : (
        primary.map(item => <HubTile key={item.id} item={item} />)
      )}

      {rest.map(item => <HubTile key={item.id} item={item} />)}
    </motion.div>
  );
}