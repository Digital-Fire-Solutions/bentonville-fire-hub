import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { CONDITION_META, HYDRO_STATUS, hydroInfo } from './scbaUtils';

export default function ScbaBottleRow({ bottle, editable, onEdit, onDelete }) {
  const hydro = hydroInfo(bottle);
  const statusMeta = HYDRO_STATUS[hydro.status];
  const conditionMeta = CONDITION_META[bottle.condition] || CONDITION_META.ok;

  const timing =
    hydro.status === 'overdue'
      ? `${Math.abs(hydro.daysUntil)} days ago`
      : hydro.status === 'due_soon'
      ? `in ${hydro.daysUntil} days`
      : '';

  return (
    <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-slate-800/40 border border-slate-700/40 group">
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusMeta.dot}`} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <p className="text-sm text-white font-semibold truncate">{bottle.bottle_number}</p>
          <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${conditionMeta.chip}`}>
            {conditionMeta.label}
          </span>
        </div>
        <p className="text-[11px] text-slate-400 truncate">
          Lot {bottle.lot_number || '—'} · Hydro {bottle.hydro_test_date || '—'} → due {hydro.dueLabel}
          {timing && <span className="text-slate-500"> ({timing})</span>}
        </p>
        {bottle.notes && <p className="text-[11px] text-slate-500 truncate">{bottle.notes}</p>}
      </div>

      <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${statusMeta.chip}`}>
        {statusMeta.label}
      </span>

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
  );
}