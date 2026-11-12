import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Users, Search, Loader2 } from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import PageContainer from '@/components/layout/PageContainer';
import ContentContainer from '@/components/layout/ContentContainer';
import DirectoryRow from '@/components/directory/DirectoryRow';
import { phoneDigits, formatPhone } from '@/utils/contactFormat';

export default function Directory() {
  const [search, setSearch] = useState('');
  const [shift, setShift] = useState('All');

  const { data: people = [], isLoading } = useQuery({
    queryKey: ['employee-directory'],
    queryFn: async () => {
      const res = await base44.functions.invoke('getEmployeeDirectory');
      return Array.isArray(res.data) ? res.data : [];
    },
    staleTime: 10 * 60 * 1000,
  });

  const { data: ranks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list(),
    staleTime: 60 * 60 * 1000,
  });

  const rankMap = useMemo(() => Object.fromEntries(ranks.map(r => [r.id, r])), [ranks]);

  const directory = useMemo(() => (
    people
      .filter(p => p && !p.disabled && (p.full_name || p.email))
      .map(p => {
        const r = rankMap[p.department_rank_id];
        return {
          ...p,
          rank: r ? { name: r.name, short: r.abbreviation || r.name, order: r.order ?? 0 } : null,
        };
      })
      .sort((a, b) => {
        const rb = b.rank?.order ?? -1;
        const ra = a.rank?.order ?? -1;
        if (rb !== ra) return rb - ra;
        return String(a.full_name || '').localeCompare(String(b.full_name || ''));
      })
  ), [people, rankMap]);

  const shifts = useMemo(() => {
    const set = new Set(directory.map(p => p.assigned_shift).filter(Boolean));
    return Array.from(set).sort();
  }, [directory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = phoneDigits(q);
    return directory.filter(p => {
      if (shift !== 'All' && (p.assigned_shift || '') !== shift) return false;
      if (!q) return true;
      const haystack = [p.full_name, p.email, p.ems_level, p.assigned_shift, p.rank?.name, formatPhone(p.phone_number)]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(q));
      return haystack || (qDigits.length >= 3 && phoneDigits(p.phone_number).includes(qDigits));
    });
  }, [directory, search, shift]);

  return (
    <PageContainer>
      <PageHeader
        title="Directory"
        subtitle="Crew Contacts"
        icon={Users}
        iconColor="bg-gradient-to-br from-sky-500 to-indigo-600"
        iconGlow="bg-sky-500/40"
      />

      <ContentContainer maxWidth="5xl">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, rank, phone, email…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/70 border border-white/10 text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-sky-500/60"
          />
        </div>

        {shifts.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mb-4">
            {['All', ...shifts].map(s => (
              <button
                key={s}
                onClick={() => setShift(s)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  shift === s
                    ? 'bg-sky-500/20 border-sky-500/40 text-sky-200'
                    : 'bg-slate-900/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {s === 'All' ? 'All shifts' : s}
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading directory…
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-400 text-sm">
            No crew members match your search.
          </div>
        ) : (
          <>
            <p className="text-[11px] uppercase tracking-widest text-slate-500 mb-2">
              {filtered.length} crew member{filtered.length === 1 ? '' : 's'}
            </p>
            <div className="space-y-2">
              {filtered.map(p => (
                <DirectoryRow key={p.email || p.full_name} person={p} />
              ))}
            </div>
          </>
        )}
      </ContentContainer>
    </PageContainer>
  );
}