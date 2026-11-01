export const GEAR_COLORS = {
  sky: { gradient: 'from-sky-500 to-blue-600', chip: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  orange: { gradient: 'from-amber-500 to-orange-600', chip: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  emerald: { gradient: 'from-emerald-500 to-teal-600', chip: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  violet: { gradient: 'from-violet-500 to-purple-600', chip: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  rose: { gradient: 'from-rose-500 to-red-600', chip: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  slate: { gradient: 'from-slate-500 to-slate-700', chip: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
};

export const GEAR_COLOR_KEYS = ['sky', 'orange', 'emerald', 'violet', 'rose', 'slate'];

export const GEAR_STARTER_LIST = [
  {
    category: { name: 'SCBA & Bottles', description: 'Packs, bottles, masks and regulators', icon: '🫧', color: 'sky' },
    items: [
      { name: 'Bottle 1', track_serial: true, track_expiration: true },
      { name: 'Bottle 2', track_serial: true, track_expiration: true },
      { name: 'SCBA Mask / Facepiece', track_serial: true, track_size: true },
      { name: 'SCBA Pack & Harness', track_serial: true },
      { name: 'Regulator', track_serial: true },
    ],
  },
  {
    category: { name: 'Fire Gear', description: 'Turnout gear and personal protective equipment', icon: '🧥', color: 'orange' },
    items: [
      { name: 'Helmet', track_serial: true, track_size: true },
      { name: 'Coat', track_serial: true, track_size: true },
      { name: 'Pants', track_serial: true, track_size: true },
      { name: 'Boots', track_size: true },
      { name: 'Gloves', track_size: true },
      { name: 'Flash Hood', track_size: true },
      { name: 'PASS Device', track_serial: true, track_expiration: true },
    ],
  },
  {
    category: { name: 'EMS Equipment', description: 'Personal medical equipment', icon: '🩺', color: 'emerald' },
    items: [
      { name: 'Stethoscope', track_serial: true },
      { name: 'Trauma Shears', track_serial: true },
      { name: 'Tourniquet', track_serial: true, track_expiration: true },
      { name: 'Pulse Oximeter', track_serial: true },
    ],
  },
];