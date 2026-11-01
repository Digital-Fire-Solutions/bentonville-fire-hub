import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { PackageCheck } from 'lucide-react';
import GlassCard from '../../ui/GlassCard';
import GearItemRow from './GearItemRow';
import { GEAR_COLORS } from '../../../constants/gearStarterList';
import { Progress } from '../../ui/progress';

export default function GearMyList({ currentUser }) {
  const email = currentUser?.email;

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
    queryKey: ['gear-items', email],
    queryFn: () => base44.entities.GearItem.filter({ employee_email: email }),
    enabled: !!email,
  });

  const itemByType = {};
  items.forEach(i => {
    if (i.item_type_id) itemByType[i.item_type_id] = i;
  });

  const totalTypes = types.length;
  const filled = types.filter(t => itemByType[t.id]).length;
  const flagged = types.filter(t => itemByType[t.id] && itemByType[t.id].condition !== 'ok').length;

  if (totalTypes === 0) {
    return (
      <GlassCard className="p-6 text-center">
        <p className="text-slate-300">No gear items have been set up yet.</p>
        <p className="text-slate-500 text-sm mt-1">An admin can build the list under Personal Gear &rarr; Manage List.</p>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-4">
      <GlassCard className="p-4 border-cyan-500/20 bg-cyan-500/5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center flex-shrink-0">
              <PackageCheck className="w-5 h-5 text-cyan-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-white font-bold text-sm">My Gear Record</h3>
              <p className="text-slate-400 text-[11px]">Keep your equipment details current</p>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-cyan-300 font-bold text-lg leading-none">
              {filled}
              <span className="text-slate-500 font-normal text-sm">/{totalTypes}</span>
            </p>
            {flagged > 0 && <p className="text-amber-400 text-[11px] mt-1">{flagged} flagged</p>}
          </div>
        </div>
        <Progress value={totalTypes ? (filled / totalTypes) * 100 : 0} className="h-2 mt-3" />
      </GlassCard>

      {categories.map(cat => {
        const catTypes = types.filter(t => t.category_id === cat.id);
        if (catTypes.length === 0) return null;
        const color = GEAR_COLORS[cat.color] || GEAR_COLORS.sky;
        const catFilled = catTypes.filter(t => itemByType[t.id]).length;

        return (
          <GlassCard key={cat.id} className="p-4 border border-slate-700/50" hover={false} animate={false}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-lg leading-none">{cat.icon || '🎒'}</span>
                <div className="min-w-0">
                  <p className="text-white font-semibold text-sm truncate">{cat.name}</p>
                  {cat.description && <p className="text-slate-500 text-[11px] truncate">{cat.description}</p>}
                </div>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full border flex-shrink-0 ${color.chip}`}>
                {catFilled}/{catTypes.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {catTypes.map(type => (
                <GearItemRow
                  key={type.id}
                  type={type}
                  category={cat}
                  item={itemByType[type.id] || null}
                  currentUser={currentUser}
                />
              ))}
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
}