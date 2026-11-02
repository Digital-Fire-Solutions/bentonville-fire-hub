import { addYears, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

export const HYDRO_INTERVAL_YEARS = 5;
export const FLAG_WINDOW_DAYS = 183;
export const DEFAULT_FILL_PSI = 4500;
export const DEFAULT_RATED_PSI = 4500;
export const LOW_PRESSURE_RATIO = 0.9;

// Test interval and service life follow DOT special permit requirements per cylinder material
export const CYLINDER_TYPES = {
  carbon_fiber: { label: 'Carbon fiber', testYears: 5, lifeYears: 15 },
  hoop_wrapped: { label: 'Hoop-wrapped', testYears: 3, lifeYears: 15 },
  fiberglass: { label: 'Fiberglass', testYears: 3, lifeYears: 15 },
  kevlar: { label: 'Kevlar', testYears: 3, lifeYears: 15 },
  aluminum: { label: 'Aluminum (3AL)', testYears: 5, lifeYears: null },
  steel: { label: 'Steel (3AA)', testYears: 5, lifeYears: null },
  other: { label: 'Other / unknown', testYears: 5, lifeYears: null },
};

export const LOG_TYPE_META = {
  fill: { label: 'Fill', chip: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  hydro_test: { label: 'Hydro test', chip: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40' },
};

export const HYDRO_STATUS = {
  overdue: { label: 'Overdue', chip: 'bg-red-500/15 text-red-300 border-red-500/40', dot: 'bg-red-400', order: 0 },
  due_soon: { label: 'Due ≤ 6 mo', chip: 'bg-amber-500/15 text-amber-300 border-amber-500/40', dot: 'bg-amber-400', order: 1 },
  ok: { label: 'In test', chip: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', dot: 'bg-emerald-400', order: 2 },
  unknown: { label: 'No test date', chip: 'bg-slate-500/15 text-slate-300 border-slate-500/40', dot: 'bg-slate-400', order: 3 },
};

export const CONDITION_META = {
  ok: { label: 'Good', chip: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' },
  issue: { label: 'Issue', chip: 'bg-amber-500/10 text-amber-300 border-amber-500/30' },
  out_of_service: { label: 'Out of service', chip: 'bg-red-500/10 text-red-300 border-red-500/30' },
};

export function cylinderType(bottle) {
  return CYLINDER_TYPES[bottle?.cylinder_type] || CYLINDER_TYPES.other;
}

export function ratedPsi(bottle) {
  return Number(bottle?.rated_psi) || DEFAULT_RATED_PSI;
}

export function hydroInfo(bottle) {
  const years = cylinderType(bottle).testYears || HYDRO_INTERVAL_YEARS;
  const raw = bottle?.hydro_test_date;
  const last = raw ? parseISO(raw) : null;
  if (!last || !isValid(last)) {
    return { status: 'unknown', dueDate: null, dueLabel: '—', daysUntil: null, years };
  }
  const due = addYears(last, years);
  const daysUntil = differenceInCalendarDays(due, new Date());
  const status = daysUntil < 0 ? 'overdue' : daysUntil <= FLAG_WINDOW_DAYS ? 'due_soon' : 'ok';
  return { status, dueDate: due, dueLabel: format(due, 'MMM d, yyyy'), daysUntil, years };
}

// Manufacture date + cylinder material → retirement date (composite cylinders only)
export function lifeInfo(bottle) {
  const lifeYears = cylinderType(bottle).lifeYears;
  const mfg = bottle?.manufacture_date ? parseISO(bottle.manufacture_date) : null;
  if (!lifeYears || !mfg || !isValid(mfg)) {
    return { lifeYears, retireDate: null, retireLabel: '—', daysUntil: null, status: 'n/a' };
  }
  const retire = addYears(mfg, lifeYears);
  const daysUntil = differenceInCalendarDays(retire, new Date());
  const status = daysUntil < 0 ? 'expired' : daysUntil <= FLAG_WINDOW_DAYS ? 'retiring' : 'ok';
  return { lifeYears, retireDate: retire, retireLabel: format(retire, 'MMM d, yyyy'), daysUntil, status };
}

// Current charge from the most recent fill log, measured against the cylinder's rated pressure
export function fillInfo(bottle, logs = []) {
  const lastFill = logs.find(l => l.log_type === 'fill') || null;
  const rated = ratedPsi(bottle);
  const threshold = Math.round(rated * LOW_PRESSURE_RATIO);
  const psi = lastFill?.psi ?? null;
  return {
    lastFill,
    psi,
    rated,
    threshold,
    percent: psi ? Math.round((psi / rated) * 100) : null,
    low: psi !== null && psi < threshold,
  };
}

export function isFlagged(bottle) {
  const s = hydroInfo(bottle).status;
  return s === 'overdue' || s === 'due_soon';
}

export function groupByStatus(bottles) {
  const groups = { out_of_service: [], overdue: [], due_soon: [], ok: [], unknown: [] };
  bottles.forEach(b => {
    if (b.condition === 'out_of_service') groups.out_of_service.push(b);
    else groups[hydroInfo(b).status].push(b);
  });
  Object.keys(groups).forEach(k => {
    groups[k].sort((a, b) => {
      const da = hydroInfo(a).daysUntil;
      const db = hydroInfo(b).daysUntil;
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    });
  });
  return groups;
}