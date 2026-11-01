import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Search, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import GlassCard from '../../ui/GlassCard';
import { Input } from '../../ui/input';
import { Progress } from '../../ui/progress';

export default function GearMasterView() {
  const [search, setSearch] = useState('');
  const [expandedEmail, setExpandedEmail] = useState(null);

  const { data: users = [] } = useQuery({
    queryKey: ['gear-users'],
    queryFn: () => base44.entities.User.list(),
    staleTime: 5 * 60 * 1000,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['gear-categories'],
    queryFn: () => base44.entities.GearCategory.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: types = [] } = useQuery({
    queryKey: ['gear-item-types'],
    queryFn: () => base44.entities.GearItemType.filter({ is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: items = [] } = useQuery({
    queryKey: ['gear-all-items'],
    queryFn: async () => {
      const res = await base44.entities.GearItem.filter({}, { limit: 2000 });
      return Array.isArray(res) ? res : res?.items || [];
    },
  });

  const byEmail = {};
  items.forEach(i => {
    if (!i.employee_email) return;
    if (!byEmail[i.employee_email]) byEmail[i.employee_email] = [];
    byEmail[i.employee_email].push(i);
  });

  const term = search.trim().toLowerCase();
  const roster = users
    .filter(u => u.email)
    .map(u => {
      const list = byEmail[u.email] || [];
      return {
        ...u,
        list,
        issues: list.filter(i => i.condition !== 'ok').length,
      };
    })
    .filter(u => {
      if (!term) return true;
      return (u.full_name || '').toLowerCase().includes(term) || u.email.toLowerCase().includes(term);
    })
    .sort((a, b) => (a.full_name || a.email).localeCompare(b.full_name || b.email));

  const totalFlagged = roster.reduce((n, u) => n + u.issues, 0);

  if (types.length === 0) {
    return (
      <GlassCard className="p-6 text-center">
        <p className="text-slate-300">The gear list is empty.</p>
        <p className="text-slate-500 text-sm mt-1">Build it under Manage List to start collecting entries.</p>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-3">
      <GlassCard className="p-3 border-slate-700/50" animate={false}>
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search personnel..."
            className="bg-transparent border-0 text-white text-sm h-8 focus-visible:ring-0 px-0"
          />
          <span className="text-[11px] text-slate-500 flex-shrink-0">{roster.length} personnel</span>
        </div>
      </GlassCard>

      {totalFlagged > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {totalFlagged} item{totalFlagged === 1 ? '' : 's'} flagged across the department
        </div>
      )}

      {roster.map(u => {
        const open = expandedEmail === u.email;
        const recordedIds = new Set(u.list.map(i => i.item_type_id));
        const recorded = types.filter(t => recordedIds.has(t.id)).length;
        const pct = types.length ? (recorded / types.length) * 100 : 0;

        return (
          <GlassCard key={u.email} className="p-0 border border-slate-700/50 overflow-hidden" hover={false} animate={false}>
            <button
              onClick={() => setExpandedEmail(open ? null : u.email)}
              className="w-full flex items-center gap-3 p-3 text-left hover:bg-slate-800/30 transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-slate-700/60 flex items-center justify-center flex-shrink-0 text-[11px] font-bold text-slate-200">
                {(u.full_name || u.email).slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white font-medium truncate">{u.full_name || u.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Progress value={pct} className="h-1.5 flex-1" />
                  <span className="text-[10px] text-slate-400 flex-shrink-0">
                    {recorded}/{types.length}
                  </span>
                </div>
              </div>
              {u.issues > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 flex-shrink-0">
                  {u.issues} flagged
                </span>
              )}
              {open ? (
                <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
              )}
            </button>

            {open && (
              <div className="border-t border-slate-700/40 p-3 space-y-3">
                {categories.map(cat => {
                  const catTypes = types.filter(t => t.category_id === cat.id);
                  if (catTypes.length === 0) return null;
                  return (
                    <div key={cat.id}>
                      <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-1.5">
                        {cat.icon} {cat.name}
                      </p>
                      <div className="space-y-1">
                        {catTypes.map(t => {
                          const rec = u.list.find(i => i.item_type_id === t.id);
                          const detail = rec
                            ? [
                                rec.serial_number && `SN ${rec.serial_number}`,
                                rec.size,
                                rec.expiration_date && `Exp ${rec.expiration_date}`,
                                rec.notes,
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Recorded'
                            : 'Not on file';

                          return (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-slate-800/30"
                            >
                              <span className="text-xs text-slate-300 truncate">{t.name}</span>
                              <span className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[11px] text-slate-500 truncate text-right">{detail}</span>
                                {rec && rec.condition !== 'ok' && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0" />
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        );
      })}

      {roster.length === 0 && (
        <GlassCard className="p-6 text-center text-slate-400" animate={false}>
          No personnel match that search.
        </GlassCard>
      )}
    </div>
  );
}