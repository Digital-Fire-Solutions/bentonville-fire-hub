export const STATUS_STYLES = {
  'In quarters':    { dot: 'bg-cyan-400',    ring: 'ring-cyan-500/30',    text: 'text-cyan-300',    card: 'border-cyan-500/25',   hex: '#22d3ee' },
  'Available':      { dot: 'bg-green-400',   ring: 'ring-green-500/30',   text: 'text-green-300',   card: 'border-green-500/25',  hex: '#4ade80' },
  'Dispatched':     { dot: 'bg-amber-400',   ring: 'ring-amber-500/40',   text: 'text-amber-300',   card: 'border-amber-500/40',  hex: '#fbbf24' },
  'Enroute':        { dot: 'bg-orange-400',  ring: 'ring-orange-500/40',  text: 'text-orange-300',  card: 'border-orange-500/40', hex: '#fb923c' },
  'On Scene':       { dot: 'bg-red-500',     ring: 'ring-red-500/50',     text: 'text-red-300',     card: 'border-red-500/40',    hex: '#ef4444' },
  'Transporting':   { dot: 'bg-orange-400',  ring: 'ring-orange-500/40',  text: 'text-orange-300',  card: 'border-orange-500/40', hex: '#fb923c' },
  'At Destination': { dot: 'bg-amber-400',   ring: 'ring-amber-500/40',   text: 'text-amber-300',   card: 'border-amber-500/40',  hex: '#fbbf24' },
  'Unavailable':    { dot: 'bg-slate-500',   ring: 'ring-slate-500/30',   text: 'text-slate-400',   card: 'border-slate-600/40',  hex: '#64748b' },
  'Out of Service': { dot: 'bg-slate-600',   ring: 'ring-slate-600/40',   text: 'text-slate-500',   card: 'border-slate-700/50',  hex: '#475569' },
};

export const STATUS_ORDER = ['In quarters', 'Available', 'Dispatched', 'Enroute', 'On Scene', 'Transporting', 'At Destination', 'Unavailable', 'Out of Service'];

export const ON_CALL_STATUSES = ['Dispatched', 'Enroute', 'On Scene', 'Transporting', 'At Destination'];

export const LONG_CALL_MINUTES = 60;

export function styleFor(status) { return STATUS_STYLES[status] || STATUS_STYLES['Unavailable']; }

export function formatDuration(min) {
  if (min == null) return '--';
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60); const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}