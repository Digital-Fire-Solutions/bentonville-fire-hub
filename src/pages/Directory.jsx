import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Users, Search, Loader2 } from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import PageContainer from '@/components/layout/PageContainer';
import ContentContainer from '@/components/layout/ContentContainer';
import DirectoryCard from '@/components/directory/DirectoryCard';
import DirectoryFilters from '@/components/directory/DirectoryFilters';
import { solidBadge, shiftBadge } from '@/components/directory/directoryColors';
import { phoneDigits, formatPhone } from '@/utils/contactFormat';
import { resolveDisplayName } from '@/lib/userNames';

const EMPTY_FILTERS = { shift: [], rank: [], ems: [] };

export default function Directory() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);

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

  const { data: emsLevels = [] } = useQuery({
    queryKey: ['ems-levels'],
    queryFn: () => base44.entities.EMSLevel.list(),
    staleTime: 60 * 60 * 1000,
  });

  const rankMap = useMemo(() => Object.fromEntries(ranks.map(r => [r.id, r])), [ranks]);

  const emsColorMap = useMemo(() => {
    const map = {};
    emsLevels.forEach(e => {
      if (e.name) map[e.name.toLowerCase()] = e.color;
      if (e.abbreviation) map[e.abbreviation.toLowerCase()] = e.color;
    });
    return map;
  }, [emsLevels]);

  const directory = useMemo(() => (
    people
      .filter(p => p && !p.disabled && (p.email || p.first_name || p.last_name || p.full_name))
      .map(p => {
        const rank = rankMap[p.department_rank_id] || null;
        const emsKey = String(p.ems_level || '').toLowerCase();
        return {
          ...p,
          display_name: resolveDisplayName(p) || p.email,
          rank: rank
            ? { id: rank.id, name: rank.name, short: rank.abbreviation || rank.name, color: rank.color, order: rank.order ?? 0 }
            : null,
          emsLevelColor: emsColorMap[emsKey] || (emsKey.includes('paramedic') ? 'bg-yellow-500' : 'bg-slate-600'),
        };
      })
      .sort((a, b) => {
        const rb = b.rank?.order ?? -1;
        const ra = a.rank?.order ?? -1;
        if (rb !== ra) return rb - ra;
        return String(a.display_name || '').localeCompare(String(b.display_name || ''));
      })
  ), [people, rankMap, emsColorMap]);

  const filterGroups = useMemo(() => {
    const shiftValues = Array.from(new Set(directory.map(p => p.assigned_shift).filter(Boolean)))
      .sort((a, b) => {
        if (a === 'Administration') return -1;
        if (b === 'Administration') return 1;
        return a.localeCompare(b);
      });

    const rankOptions = [];
    const seenRanks = new Set();
    directory.forEach(p => {
      if (p.rank && !seenRanks.has(p.rank.id)) {
        seenRanks.add(p.rank.id);
        rankOptions.push({ value: p.rank.id, label: p.rank.short, order: p.rank.order, className: solidBadge(p.rank.color) });
      }
    });
    rankOptions.sort((a, b) => b.order - a.order);

    const emsOptions = [];
    const seenEms = new Set();
    directory.forEach(p => {
      if (p.ems_level && !seenEms.has(p.ems_level)) {
        seenEms.add(p.ems_level);
        emsOptions.push({ value: p.ems_level, label: p.ems_level, className: solidBadge(p.emsLevelColor) });
      }
    });

    return [
      {
        key: 'shift',
        label: 'Shift',
        options: shiftValues.map(s => ({ value: s, label: s, className: shiftBadge(s) })),
      },
      { key: 'rank', label: 'Rank', options: rankOptions },
      { key: 'ems', label: 'EMS', options: emsOptions },
    ];
  }, [directory]);

  const toggleFilter = (key, value) => setFilters(f => {
    const current = f[key] || [];
    return { ...f, [key]: current.includes(value) ? current.filter(v => v !== value) : [...current, value] };
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = phoneDigits(q);
    return directory.filter(p => {
      if (filters.shift.length && !filters.shift.includes(p.assigned_shift)) return false;
      if (filters.rank.length && !filters.rank.includes(p.rank?.id)) return false;
      if (filters.ems.length && !filters.ems.includes(p.ems_level)) return false;
      if (!q) return true;
      const haystack = [p.display_name, p.email, p.ems_level, p.assigned_shift, p.rank?.name, p.rank?.short, formatPhone(p.phone_number)]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(q));
      return haystack || (qDigits.length >= 3 && phoneDigits(p.phone_number).includes(qDigits));
    });
  }, [directory, search, filters]);

  return (
    <PageContainer>
      <PageHeader
        title="Directory"
        subtitle="Crew Contacts"
        icon={Users}
        iconColor="bg-gradient-to-br from-sky-500 to-indigo-600"
        iconGlow="bg-sky-500/40"
      />

      <ContentContainer maxWidth="7xl">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, rank, phone, email…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900/70 border border-white/10 text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-sky-500/60"
          />
        </div>

        <DirectoryFilters
          groups={filterGroups}
          selected={filters}
          onToggle={toggleFilter}
          onClear={() => setFilters(EMPTY_FILTERS)}
        />

        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading directory…
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-400 text-sm">
            No crew members match your search and filters.
          </div>
        ) : (
          <>
            <p className="text-[11px] uppercase tracking-widest text-slate-500 mb-2">
              {filtered.length} crew member{filtered.length === 1 ? '' : 's'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map(p => (
                <DirectoryCard key={p.email || p.display_name} person={p} />
              ))}
            </div>
          </>
        )}
      </ContentContainer>
    </PageContainer>
  );
}