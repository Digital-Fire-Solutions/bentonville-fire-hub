import React from 'react';
import { Pencil, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { CONDITION_META, HYDRO_STATUS, cylinderType, fillInfo, hydroInfo, lifeInfo } from './scbaUtils';
import ScbaBottleDetail from './ScbaBottleDetail';

export default function ScbaBottleRow({
  bottle,
  logs = [],
  expanded = false,
  onToggle,
  editable,
  onEdit,
  onDelete,
  canLog,
}) {
  const hydro = hydroInfo(bottle);
  const life = lifeInfo(bottle);
  const fill = fillInfo(bottle, logs);
  const statusMeta = HYDRO_STATUS[hydro.status];
  const conditionMeta = CONDITION_META[bottle.condition] || CONDITION_META.ok;

  const timing =
    hydro.status === 'overdue'
      ? `${Math.abs(hydro.daysUntil)} days ago`
      : hydro.status === 'due_soon'
      ? `in ${hydro.daysUntil} days`
      : '';

  return (
    <div className="rounded-lg bg-slate-800/40 border border-slate-700/40">
      <div className="flex items-center gap-2 px-2.5 py-2">
        <button onClick={onToggle} className="flex items-center gap-2 flex-1 min-w-0 text-left">
          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusMeta.dot}`} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm text-white font-semibold truncate">{bottle.bottle_number}</p>
              <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${conditionMeta.chip}`}>
                {conditionMeta.label}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {cylinderType(bottle).label} · Lot {bottle.lot_number || '—'} · Hydro {bottle.hydro_test_date || '—'} → due{' '}
              {hydro.dueLabel}
              {timing && <span className="text-slate-500"> ({timing})</span>}
            </p>
          </div>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${
              fill.low
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : fill.psi
                ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                : 'bg-slate-500/10 text-slate-400 border-slate-500/30'
            }`}
          >
            {fill.psi ? `${fill.psi.toLocaleString()} PSI${fill.low ? ' · low' : ''}` : 'No fill'}
          </span>
          {(life.status === 'expired' || life.status === 'retiring') && (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${
                life.status === 'expired'
                  ? 'bg-red-500/15 text-red-300 border-red-500/40'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
              }`}
            >
              {life.status === 'expired' ? 'Expired' : 'Retires ≤ 6 mo'}
            </span>
          )}
          <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${statusMeta.chip}`}>
            {statusMeta.label}
          </span>
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          )}
        </button>

        {editable && (
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <button onClick={() => onEdit(bottle)} className="p-1 hover:bg-blue-500/20 rounded text-blue-400">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onDelete(bottle)} className="p-1 hover:bg-red-500/20 rounded text-red-400">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {expanded && <ScbaBottleDetail bottle={bottle} logs={logs} canLog={canLog} />}
    </div>
  );
}