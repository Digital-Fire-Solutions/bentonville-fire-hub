import React from 'react';
import { Phone, Mail } from 'lucide-react';
import { formatPhone, telHref, initials } from '@/utils/contactFormat';
import { solidBadge, shiftBadge } from './directoryColors';

export default function DirectoryCard({ person }) {
  const tel = telHref(person.phone_number);
  const avatarClass = person.rank?.color ? solidBadge(person.rank.color) : solidBadge('bg-slate-600');

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5 hover:border-white/20 transition-colors flex flex-col">
      <div className="flex items-start gap-2.5">
        <div className={`w-10 h-10 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0 ${avatarClass}`}>
          {initials(person.display_name)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white truncate" title={person.display_name}>{person.display_name}</p>
          <p className="text-[11px] text-slate-400 truncate" title={person.email}>{person.email}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 mt-2.5">
        {person.rank && (
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${solidBadge(person.rank.color)}`}>
            {person.rank.short}
          </span>
        )}
        {person.ems_level && (
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${solidBadge(person.emsLevelColor)}`}>
            {person.ems_level}
          </span>
        )}
        {person.assigned_shift && (
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${shiftBadge(person.assigned_shift)}`}>
            {person.assigned_shift}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 mt-3">
        {tel ? (
          <a
            href={tel}
            className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/25 px-2 py-1.5 text-emerald-300 text-[11px] font-semibold hover:bg-emerald-500/25 transition-colors"
          >
            <Phone className="w-3 h-3 shrink-0" />
            <span className="truncate">{formatPhone(person.phone_number)}</span>
          </a>
        ) : (
          <span className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800/60 border border-white/10 px-2 py-1.5 text-slate-500 text-[11px] font-medium">
            <Phone className="w-3 h-3" /> No number
          </span>
        )}
        {person.email && (
          <a
            href={`mailto:${person.email}`}
            title={person.email}
            className="inline-flex items-center justify-center rounded-lg bg-sky-500/15 border border-sky-500/25 px-2.5 py-1.5 text-sky-300 hover:bg-sky-500/25 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}