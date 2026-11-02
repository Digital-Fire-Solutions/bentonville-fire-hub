import { addYears, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

export const HYDRO_INTERVAL_YEARS = 5;
export const FLAG_WINDOW_DAYS = 183;
export const DEFAULT_FILL_PSI = 4500;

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

export function hydroInfo(bottle) {
  const raw = bottle?.hydro_test_date;
  const last = raw ? parseISO(raw) : null;
  if (!last || !isValid(last)) {
    return { status: 'unknown', dueDate: null, dueLabel: '—', daysUntil: null };
  }
  const due = addYears(last, HYDRO_INTERVAL_YEARS);
  const daysUntil = differenceInCalendarDays(due, new Date());
  const status = daysUntil < 0 ? 'overdue' : daysUntil <= FLAG_WINDOW_DAYS ? 'due_soon' : 'ok';
  return { status, dueDate: due, dueLabel: format(due, 'MMM d, yyyy'), daysUntil };
}

export function isFlagged(bottle) {
  const s = hydroInfo(bottle).status;
  return s === 'overdue' || s === 'due_soon';
}

export function groupByStatus(bottles) {
  const groups = { overdue: [], due_soon: [], ok: [], unknown: [] };
  bottles.forEach(b => {
    const { status } = hydroInfo(b);
    groups[status].push(b);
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