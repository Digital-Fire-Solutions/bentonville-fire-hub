import React from 'react';
import { Phone, Mail } from 'lucide-react';
import { formatPhone, telHref, initials } from '@/utils/contactFormat';

function ActionPills({ person, compact = false }) {
  const tel = telHref(person.phone_number);
  const phoneLabel = formatPhone(person.phone_number);

  return (
    <>
      {tel ? (
        <a
          href={tel}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/25 px-2.5 py-1.5 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25 transition-colors ${compact ? 'flex-1' : ''}`}
        >
          <Phone className="w-3.5 h-3.5" />
          {phoneLabel}
        </a>
      ) : (
        <span className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800/60 border border-white/10 px-2.5 py-1.5 text-slate-500 text-xs font-medium ${compact ? 'flex-1' : ''}`}>
          <Phone className="w-3.5 h-3.5" /> No number
        </span>
      )}
      {person.email && (
        <a
          href={`mailto:${person.email}`}
          title={person.email}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500/15 border border-sky-500/25 px-2.5 py-1.5 text-sky-300 text-xs font-semibold hover:bg-sky-500/25 transition-colors ${compact ? 'flex-1' : ''}`}
        >
          <Mail className="w-3.5 h-3.5" />
          {compact ? 'Email' : 'Email'}
        </a>
      )}
    </>
  );
}

export default function DirectoryRow({ person }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4 hover:border-white/20 transition-colors">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-slate-700 to-slate-800 ring-1 ring-white/10 flex items-center justify-center text-sm font-bold text-slate-200">
          {initials(person.full_name)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-white text-sm sm:text-base truncate">{person.full_name || 'Unnamed crew member'}</p>
            {person.rank && (
              <span className="text-[10px] uppercase tracking-wide font-bold px-1.5 py-0.5 rounded bg-slate-700/70 text-slate-300">
                {person.rank.short}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
            {person.ems_level && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/20">
                {person.ems_level}
              </span>
            )}
            {person.assigned_shift && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/20">
                Shift {person.assigned_shift}
              </span>
            )}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <ActionPills person={person} />
        </div>
      </div>

      <div className="flex sm:hidden items-center gap-2 mt-3">
        <ActionPills person={person} compact />
      </div>
    </div>
  );
}