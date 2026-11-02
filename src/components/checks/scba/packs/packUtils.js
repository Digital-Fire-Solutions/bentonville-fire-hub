import { addDays, addMonths, addYears, differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';
import { fillInfo, hydroInfo } from '../scbaUtils';

// NFPA 1852 (now folding into 1850): user check each shift, full inspection at least monthly,
// computerized functional flow test at least annually, service life limited by the manufacturer.
export const INSPECTION_INTERVAL_DAYS = 30;
export const FLOW_TEST_INTERVAL_MONTHS = 12;
export const SERVICE_LIFE_YEARS = 15;
export const FLAG_WINDOW_DAYS = 183;

export const PACK_LOG_META = {
  inspection: { label: 'Inspection', chip: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  flow_test: { label: 'Flow test', chip: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40' },
  repair: { label: 'Repair', chip: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
};

export const INSPECTION_ITEMS = [
  { id: 'cylinder', label: 'Cylinder pressure & valve' },
  { id: 'facepiece', label: 'Facepiece, lens & seal' },
  { id: 'regulator', label: 'Regulator & bypass' },
  { id: 'pass', label: 'PASS device alarm' },
  { id: 'harness', label: 'Harness, straps & backframe' },
  { id: 'electronics', label: 'HUD / electronics & batteries' },
  { id: 'voice', label: 'Voice amplifier' },
  { id: 'ric', label: 'RIC / UAC coupling' },
];

export const READINESS = {
  out_of_service: { label: 'Out of service', chip: 'bg-red-500/15 text-red-300 border-red-500/40', dot: 'bg-red-400', tone: 'text-red-300' },
  not_ready: { label: 'Not ready', chip: 'bg-orange-500/15 text-orange-300 border-orange-500/40', dot: 'bg-orange-400', tone: 'text-orange-300' },
  attention: { label: 'Needs attention', chip: 'bg-amber-500/15 text-amber-300 border-amber-500/40', dot: 'bg-amber-400', tone: 'text-amber-300' },
  ready: { label: 'Ready', chip: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', dot: 'bg-emerald-400', tone: 'text-emerald-300' },
};

const parseDate = value => {
  const d = value ? parseISO(value) : null;
  return d && isValid(d) ? d : null;
};

export function inspectionInfo(logs = []) {
  const last = logs.find(l => l.log_type === 'inspection');
  const lastDate = last?.performed_at ? new Date(last.performed_at) : null;
  if (!lastDate || isNaN(lastDate.getTime())) {
    return { status: 'unknown', lastLabel: '—', dueLabel: '—', daysUntil: null, last };
  }
  const due = addDays(lastDate, INSPECTION_INTERVAL_DAYS);
  const daysUntil = differenceInCalendarDays(due, new Date());
  const status = daysUntil < 0 ? 'overdue' : daysUntil <= 7 ? 'due_soon' : 'ok';
  return {
    status,
    lastDate,
    lastLabel: format(lastDate, 'MMM d, yyyy'),
    dueLabel: format(due, 'MMM d, yyyy'),
    daysUntil,
    last,
  };
}

export function flowTestInfo(pack) {
  const last = parseDate(pack?.flow_test_date);
  if (!last) return { status: 'unknown', lastLabel: '—', dueLabel: '—', daysUntil: null };
  const due = addMonths(last, FLOW_TEST_INTERVAL_MONTHS);
  const daysUntil = differenceInCalendarDays(due, new Date());
  const status = daysUntil < 0 ? 'overdue' : daysUntil <= FLAG_WINDOW_DAYS ? 'due_soon' : 'ok';
  return {
    status,
    lastDate: last,
    lastLabel: format(last, 'MMM d, yyyy'),
    dueLabel: format(due, 'MMM d, yyyy'),
    daysUntil,
  };
}

export function packLifeInfo(pack) {
  const made = parseDate(pack?.manufacture_date);
  if (!made) return { status: 'n/a', retireLabel: '—', daysUntil: null };
  const retire = addYears(made, SERVICE_LIFE_YEARS);
  const daysUntil = differenceInCalendarDays(retire, new Date());
  const status = daysUntil < 0 ? 'expired' : daysUntil <= FLAG_WINDOW_DAYS ? 'retiring' : 'ok';
  return { retireDate: retire, retireLabel: format(retire, 'MMM d, yyyy'), daysUntil, status };
}

// One answer for "can this pack go on the truck": pack condition, inspection, flow test,
// service life and the charge/test status of the bottle paired to it.
export function packReadiness(pack, logs = [], bottle = null, bottleLogs = []) {
  if (pack.condition === 'out_of_service') {
    return { state: 'out_of_service', reasons: [pack.oos_reason || 'Tagged out of service'] };
  }

  const blocking = [];
  const advisory = [];

  const insp = inspectionInfo(logs);
  if (insp.status === 'overdue') blocking.push(`Inspection ${Math.abs(insp.daysUntil)} days overdue`);
  else if (insp.status === 'unknown') advisory.push('No inspection logged');

  const flow = flowTestInfo(pack);
  if (flow.status === 'overdue') blocking.push('Annual flow test overdue');
  else if (flow.status === 'due_soon') advisory.push(`Flow test due ${flow.dueLabel}`);
  else if (flow.status === 'unknown') advisory.push('No flow test on record');

  const life = packLifeInfo(pack);
  if (life.status === 'expired') blocking.push(`Past ${SERVICE_LIFE_YEARS}-yr service life`);
  else if (life.status === 'retiring') advisory.push(`Retires ${life.retireLabel}`);

  if (!bottle) {
    advisory.push('No bottle assigned');
  } else {
    const fill = fillInfo(bottle, bottleLogs);
    const hydro = hydroInfo(bottle);
    if (fill.low) advisory.push(`Bottle at ${fill.psi.toLocaleString()} PSI`);
    else if (fill.psi === null) advisory.push('No fill logged on bottle');
    if (hydro.status === 'overdue') blocking.push('Paired bottle hydro overdue');
    else if (hydro.status === 'due_soon') advisory.push(`Bottle hydro due ${hydro.dueLabel}`);
  }

  if (blocking.length) return { state: 'not_ready', reasons: [...blocking, ...advisory] };
  if (advisory.length) return { state: 'attention', reasons: advisory };
  return { state: 'ready', reasons: [] };
}