import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ChevronDown, ChevronRight, AlertTriangle, Backpack } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import GlassCard from '@/components/ui/GlassCard';
import ScbaPackForm from './ScbaPackForm';
import ScbaPackRow from './ScbaPackRow';
import { READINESS, packReadiness } from './packUtils';

const SECTIONS = [
  { key: 'out_of_service', label: 'Out of service' },
  { key: 'not_ready', label: 'Not ready for service' },
  { key: 'attention', label: 'Needs attention' },
  { key: 'ready', label: 'Ready' },
];

export default function ScbaPackList({ editable = false, canLog = true }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState({ out_of_service: true, not_ready: true, attention: true, ready: false });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const { data: packs = [], isLoading } = useQuery({
    queryKey: ['scba-packs'],
    queryFn: () => base44.entities.ScbaPack.filter({ is_active: true }, 'pack_number'),
  });

  const { data: packLogs = [] } = useQuery({
    queryKey: ['scba-pack-logs'],
    queryFn: () => base44.entities.ScbaPackLog.list('-performed_at'),
  });

  const { data: bottles = [] } = useQuery({
    queryKey: ['scba-bottles'],
    queryFn: () => base44.entities.ScbaBottle.filter({ is_active: true }, 'bottle_number'),
  });

  const { data: bottleLogs = [] } = useQuery({
    queryKey: ['scba-fill-logs'],
    queryFn: () => base44.entities.ScbaFillLog.list('-filled_at'),
  });

  const logsByPack = {};
  packLogs.forEach(log => {
    if (!logsByPack[log.pack_id]) logsByPack[log.pack_id] = [];
    logsByPack[log.pack_id].push(log);
  });

  const fillLogsByBottle = {};
  bottleLogs.forEach(log => {
    if (!fillLogsByBottle[log.bottle_id]) fillLogsByBottle[log.bottle_id] = [];
    fillLogsByBottle[log.bottle_id].push(log);
  });

  const bottlesById = bottles.reduce((acc, bottle) => ({ ...acc, [bottle.id]: bottle }), {});

  const rows = packs.map(pack => {
    const logs = logsByPack[pack.id] || [];
    const bottle = bottlesById[pack.bottle_id] || null;
    const pairedLogs = bottle ? fillLogsByBottle[bottle.id] || [] : [];
    return {
      pack,
      logs,
      bottle,
      bottleLogs: pairedLogs,
      readiness: packReadiness(pack, logs, bottle, pairedLogs),
    };
  });

  const grouped = { out_of_service: [], not_ready: [], attention: [], ready: [] };
  rows.forEach(row => grouped[row.readiness.state].push(row));

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['scba-packs'] });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) => {
      const payload =
        data.condition === 'out_of_service'
          ? data
          : { ...data, oos_reason: null, oos_since: null, oos_by: null };
      return id
        ? base44.entities.ScbaPack.update(id, payload)
        : base44.entities.ScbaPack.create({ ...payload, is_active: true });
    },
    onSuccess: () => {
      invalidate();
      setAdding(false);
      setEditing(null);
      toast.success('Pack saved');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: id => base44.entities.ScbaPack.delete(id),
    onSuccess: () => {
      invalidate();
      toast.success('Pack removed');
    },
  });

  const notReady = grouped.not_ready.length + grouped.out_of_service.length;

  const handleDelete = pack => {
    if (window.confirm(`Remove pack ${pack.pack_number} from the master list?`)) {
      deleteMutation.mutate(pack.id);
    }
  };

  return (
    <GlassCard className="p-4 border border-slate-700/50 space-y-3" hover={false} animate={false}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-violet-500/15 flex items-center justify-center flex-shrink-0">
            <Backpack className="w-5 h-5 text-violet-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-white font-bold text-sm">SCBA Pack Master List</h3>
            <p className="text-slate-400 text-[11px]">
              {packs.length} pack{packs.length === 1 ? '' : 's'} · 30-day inspections, annual flow test
            </p>
          </div>
        </div>
        {editable && !adding && (
          <Button
            size="sm"
            onClick={() => {
              setAdding(true);
              setEditing(null);
            }}
            className="bg-violet-600 hover:bg-violet-700 h-8 flex-shrink-0"
          >
            <Plus className="w-4 h-4 mr-1" /> Pack
          </Button>
        )}
      </div>

      {notReady > 0 && (
        <div className="flex items-start gap-2 px-2.5 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-[11px]">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          <span>
            {notReady} pack{notReady === 1 ? '' : 's'} not ready for service
            {grouped.attention.length > 0 ? ` · ${grouped.attention.length} need attention` : ''}
          </span>
        </div>
      )}

      {editable && adding && (
        <ScbaPackForm
          bottles={bottles}
          onSave={data => saveMutation.mutate({ data })}
          onCancel={() => setAdding(false)}
          saving={saveMutation.isPending}
        />
      )}

      {isLoading && <p className="text-slate-500 text-xs py-2">Loading packs...</p>}

      {!isLoading && packs.length === 0 && !adding && (
        <p className="text-slate-500 text-xs py-2">
          No packs on the master list yet.
          {editable ? ' Use "Pack" above to add the first one.' : ' An admin can add them here.'}
        </p>
      )}

      {SECTIONS.map(section => {
        const sectionRows = grouped[section.key];
        if (!sectionRows || sectionRows.length === 0) return null;
        const expanded = !!open[section.key];
        const meta = READINESS[section.key];

        return (
          <div key={section.key} className="border-t border-slate-700/40 pt-2 first:border-0">
            <button
              onClick={() => setOpen(prev => ({ ...prev, [section.key]: !prev[section.key] }))}
              className="w-full flex items-center gap-2 py-1 text-left"
            >
              {expanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              )}
              <span className={`text-xs font-semibold flex-1 truncate ${meta.tone}`}>{section.label}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${meta.chip}`}>
                {sectionRows.length}
              </span>
            </button>

            {expanded && (
              <div className="space-y-1.5 mt-1.5">
                {sectionRows.map(({ pack, logs, bottle, bottleLogs: pairedLogs, readiness }) =>
                  editing?.id === pack.id ? (
                    <ScbaPackForm
                      key={pack.id}
                      bottles={bottles}
                      initial={{
                        pack_number: pack.pack_number || '',
                        serial_number: pack.serial_number || '',
                        make_model: pack.make_model || '',
                        assigned_apparatus: pack.assigned_apparatus || '',
                        bottle_id: pack.bottle_id || '',
                        manufacture_date: pack.manufacture_date || '',
                        flow_test_date: pack.flow_test_date || '',
                        condition: pack.condition || 'ok',
                        oos_reason: pack.oos_reason || '',
                        notes: pack.notes || '',
                      }}
                      onSave={data => saveMutation.mutate({ id: pack.id, data })}
                      onCancel={() => setEditing(null)}
                      saving={saveMutation.isPending}
                    />
                  ) : (
                    <ScbaPackRow
                      key={pack.id}
                      pack={pack}
                      logs={logs}
                      bottle={bottle}
                      bottleLogs={pairedLogs}
                      readiness={readiness}
                      expanded={expandedId === pack.id}
                      onToggle={() => setExpandedId(id => (id === pack.id ? null : pack.id))}
                      editable={editable}
                      onEdit={setEditing}
                      onDelete={handleDelete}
                      canLog={canLog}
                    />
                  )
                )}
              </div>
            )}
          </div>
        );
      })}
    </GlassCard>
  );
}