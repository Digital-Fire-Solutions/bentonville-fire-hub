import React from 'react';
import { Pencil, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { READINESS, flowTestInfo, inspectionInfo, packLifeInfo } from './packUtils';
import ScbaPackDetail from './ScbaPackDetail';

const chipFor = (status, labels) => {
  if (status === 'overdue') return { text: labels.overdue, cls: 'bg-red-500/15 text-red-300 border-red-500/40' };
  if (status === 'due_soon') return { text: labels.due_soon, cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' };
  if (status === 'ok') return { text: labels.ok, cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' };
  return { text: labels.unknown, cls: 'bg-slate-500/10 text-slate-400 border-slate-500/30' };
};

export default function ScbaPackRow({
  pack,
  logs = [],
  bottle,
  bottleLogs = [],
  readiness,
  expanded = false,
  onToggle,
  editable,
  onEdit,
  onDelete,
  canLog,
}) {
  const insp = inspectionInfo(logs);
  const flow = flowTestInfo(pack);
  const life = packLifeInfo(pack);
  const readyMeta = READINESS[readiness.state];

  const inspChip = chipFor(insp.status, {
    overdue: `Insp ${Math.abs(insp.daysUntil)}d late`,
    due_soon: `Insp ${insp.daysUntil}d`,
    ok: 'Insp ok',
    unknown: 'No insp',
  });

  const flowChip = chipFor(flow.status, {
    overdue: 'Flow overdue',
    due_soon: 'Flow ≤ 6mo',
    ok: 'Flow ok',
    unknown: 'No flow test',
  });

  return (
    <div className="rounded-lg bg-slate-800/40 border border-slate-700/40">
      <div className="flex items-center gap-2 px-2.5 py-2">
        <button onClick={onToggle} className="flex items-center gap-2 flex-1 min-w-0 text-left">
          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${readyMeta.dot}`} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm text-white font-semibold truncate">{pack.pack_number}</p>
              <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${readyMeta.chip}`}>
                {readyMeta.label}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {pack.make_model || 'Model —'} · {pack.assigned_apparatus || 'Unassigned'} · SN {pack.serial_number || '—'}
            </p>
          </div>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${
              bottle ? 'bg-violet-500/10 text-violet-300 border-violet-500/30' : 'bg-slate-500/10 text-slate-400 border-slate-500/30'
            }`}
          >
            {bottle ? bottle.bottle_number : 'No bottle'}
          </span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${inspChip.cls}`}>
            {inspChip.text}
          </span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 ${flowChip.cls}`}>
            {flowChip.text}
          </span>
          {life.status === 'expired' && (
            <span className="text-[10px] px-1.5 py-0.5 rounded border flex-shrink-0 bg-red-500/15 text-red-300 border-red-500/40">
              Expired
            </span>
          )}
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          )}
        </button>

        {editable && (
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <button onClick={() => onEdit(pack)} className="p-1 hover:bg-blue-500/20 rounded text-blue-400">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => onDelete(pack)} className="p-1 hover:bg-red-500/20 rounded text-red-400">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {expanded && (
        <ScbaPackDetail
          pack={pack}
          logs={logs}
          bottle={bottle}
          bottleLogs={bottleLogs}
          readiness={readiness}
          canLog={canLog}
        />
      )}
    </div>
  );
}