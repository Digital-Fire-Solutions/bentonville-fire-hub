import { SHIFT_COLORS } from '@/utils/shiftUtils';

// Same shift tones the scheduler uses, plus Administration.
export const SHIFT_BADGE = {
  ...SHIFT_COLORS,
  Administration: 'bg-slate-500/20 border-slate-500/40 text-slate-300',
};

export const shiftBadge = (shift) => SHIFT_BADGE[shift] || SHIFT_BADGE.Other;

// Solid palette used by Department Ranks / EMS Levels (admin > Department setup).
export const SOLID_BADGE = {
  'bg-yellow-500': 'bg-yellow-500 border-yellow-400 text-white',
  'bg-slate-400': 'bg-slate-400 border-slate-300 text-white',
  'bg-red-600': 'bg-red-600 border-red-500 text-white',
  'bg-blue-600': 'bg-blue-600 border-blue-500 text-white',
  'bg-green-600': 'bg-green-600 border-green-500 text-white',
  'bg-purple-600': 'bg-purple-600 border-purple-500 text-white',
  'bg-orange-600': 'bg-orange-600 border-orange-500 text-white',
  'bg-teal-600': 'bg-teal-600 border-teal-500 text-white',
  'bg-indigo-600': 'bg-indigo-600 border-indigo-500 text-white',
  'bg-slate-600': 'bg-slate-600 border-slate-500 text-white',
  'bg-cyan-600': 'bg-cyan-600 border-cyan-500 text-white',
  'bg-sky-600': 'bg-sky-600 border-sky-500 text-white',
};

export const solidBadge = (color) => SOLID_BADGE[color] || SOLID_BADGE['bg-slate-600'];