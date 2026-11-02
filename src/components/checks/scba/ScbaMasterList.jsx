import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ChevronDown, ChevronRight, AlertTriangle } from 'lucide-react';
import ScbaBottleIcon from './ScbaBottleIcon';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import GlassCard from '../../ui/GlassCard';
import ScbaBottleForm from './ScbaBottleForm';
import ScbaBottleRow from './ScbaBottleRow';
import { HYDRO_INTERVAL_YEARS, groupByStatus, isFlagged } from './scbaUtils';

const SECTIONS = [
  { key: 'overdue', label: 'Overdue hydro test', tone: 'text-red-300', count: 'bg-red-500/20 text-red-300' },
  { key: 'due_soon', label: 'Coming due within 6 months', tone: 'text-amber-300', count: 'bg-amber-500/20 text-amber-300' },
  { key: 'ok', label: `Current (${HYDRO_INTERVAL_YEARS}-yr hydro)`, tone: 'text-emerald-300', count: 'bg-emerald-500/20 text-emerald-300' },
  { key: 'unknown', label: 'Missing hydro date', tone: 'text-slate-300', count: 'bg-slate-500/20 text-slate-300' },
];

export default function ScbaMasterList({ editable = false, canLog = true }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState({ overdue: true, due_soon: true, ok: false, unknown: true });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const { data: bottles = [], isLoading } = useQuery({
    queryKey: ['scba-bottles'],
    queryFn: () => base44.entities.ScbaBottle.filter({ is_active: true }, 'bottle_number'),
  });

  const { data: fillLogs = [] } = useQuery({
    queryKey: ['scba-fill-logs'],
    queryFn: () => base44.entities.ScbaFillLog.list('-filled_at'),
  });

  const logsByBottle = fillLogs.reduce((acc, log) => {
    if (!acc[log.bottle_id]) acc[log.bottle_id] = [];
    acc[log.bottle_id].push(log);
    return acc;
  }, {});

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['scba-bottles'] });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) =>
      id
        ? base44.entities.ScbaBottle.update(id, data)
        : base44.entities.ScbaBottle.create({ ...data, is_active: true }),
    onSuccess: () => {
      invalidate();
      setAdding(false);
      setEditing(null);
      toast.success('Bottle saved');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: id => base44.entities.ScbaBottle.delete(id),
    onSuccess: () => { invalidate(); toast.success('Bottle removed'); },
  });

  const groups = groupByStatus(bottles);
  const flagged = bottles.filter(isFlagged).length;

  const handleDelete = bottle => {
    if (window.confirm(`Remove bottle ${bottle.bottle_number} from the master list?`)) {
      deleteMutation.mutate(bottle.id);
    }
  };

  return (
    <GlassCard className="p-4 border border-slate-700/50 space-y-3" hover={false} animate={false}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-sky-500/15 flex items-center justify-center flex-shrink-0">
            <ScbaBottleIcon className="w-5 h-5 text-sky-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-white font-bold text-sm">SCBA Bottle Master List</h3>
            <p className="text-slate-400 text-[11px]">
              {bottles.length} bottle{bottles.length === 1 ? '' : 's'} · hydro flagged 6 months out
            </p>
          </div>
        </div>
        {editable && !adding && (
          <Button size="sm" onClick={() => { setAdding(true); setEditing(null); }} className="bg-sky-600 hover:bg-sky-700 h-8 flex-shrink-0">
            <Plus className="w-4 h-4 mr-1" /> Bottle
          </Button>
        )}
      </div>

      {flagged > 0 && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
          {flagged} bottle{flagged === 1 ? '' : 's'} need hydro testing within 6 months or sooner
        </div>
      )}

      {editable && adding && (
        <ScbaBottleForm
          onSave={data => saveMutation.mutate({ data })}
          onCancel={() => setAdding(false)}
          saving={saveMutation.isPending}
        />
      )}

      {isLoading && <p className="text-slate-500 text-xs py-2">Loading bottles...</p>}

      {!isLoading && bottles.length === 0 && !adding && (
        <p className="text-slate-500 text-xs py-2">
          No bottles on the master list yet.{editable ? ' Use "Bottle" above to add the first one.' : ' An admin can add them under Admin Setup → Check Items.'}
        </p>
      )}

      {SECTIONS.map(section => {
        const rows = groups[section.key];
        if (!rows || rows.length === 0) return null;
        const expanded = !!open[section.key];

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
              <span className={`text-xs font-semibold flex-1 truncate ${section.tone}`}>{section.label}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${section.count}`}>{rows.length}</span>
            </button>

            {expanded && (
              <div className="space-y-1.5 mt-1.5">
                {rows.map(bottle =>
                  editing?.id === bottle.id ? (
                    <ScbaBottleForm
                      key={bottle.id}
                      initial={{
                        bottle_number: bottle.bottle_number || '',
                        lot_number: bottle.lot_number || '',
                        hydro_test_date: bottle.hydro_test_date || '',
                        condition: bottle.condition || 'ok',
                        notes: bottle.notes || '',
                      }}
                      onSave={data => saveMutation.mutate({ id: bottle.id, data })}
                      onCancel={() => setEditing(null)}
                      saving={saveMutation.isPending}
                    />
                  ) : (
                    <ScbaBottleRow
                      key={bottle.id}
                      bottle={bottle}
                      logs={logsByBottle[bottle.id] || []}
                      expanded={expandedId === bottle.id}
                      onToggle={() => setExpandedId(id => (id === bottle.id ? null : bottle.id))}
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