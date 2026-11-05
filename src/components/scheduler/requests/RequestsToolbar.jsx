import React from 'react';
import { Filter } from 'lucide-react';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Needs decision' },
  { value: 'approved', label: 'Approved' },
  { value: 'denied', label: 'Denied' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
];

const selectClass = 'bg-slate-800 border border-slate-600 text-white text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:border-red-500';

export default function RequestsToolbar({
  statusFilter, setStatusFilter, pendingCount,
  typeFilter, setTypeFilter, typeCounts,
  stationFilter, setStationFilter, stations = [],
  userFilter, setUserFilter, userOptions = [],
  isAdmin,
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1 flex-wrap">
        {STATUS_OPTIONS.map(opt => (
          <button
            key={opt.value}
            onClick={() => setStatusFilter(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              statusFilter === opt.value
                ? 'bg-red-500/25 text-red-300 border border-red-500/40'
                : 'bg-slate-700/40 text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {opt.label}
            {opt.value === 'pending' && pendingCount > 0 && isAdmin && (
              <span className="ml-1.5 px-1.5 py-0.5 bg-red-500 text-white rounded-full text-[9px] font-bold">{pendingCount}</span>
            )}
          </button>
        ))}
      </div>

      {isAdmin && (
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-700/50">
          <div className="flex items-center gap-1">
            {[
              { value: 'all', label: 'All types', count: null },
              { value: 'time_off', label: 'Time off', count: typeCounts?.timeOff },
              { value: 'swap', label: 'Trades', count: typeCounts?.swaps },
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setTypeFilter(opt.value)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all ${
                  typeFilter === opt.value
                    ? 'bg-slate-600/60 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
                {opt.count > 0 && <span className="ml-1 text-slate-400">{opt.count}</span>}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Filter className="w-3 h-3 text-slate-500" />
            <select value={stationFilter} onChange={e => setStationFilter(e.target.value)} className={selectClass}>
              <option value="all">All stations</option>
              {stations.map(s => (
                <option key={s.id} value={s.id}>Station {s.number}</option>
              ))}
            </select>
            <select value={userFilter} onChange={e => setUserFilter(e.target.value)} className={selectClass}>
              <option value="all">All employees</option>
              {userOptions.map(u => (
                <option key={u.email} value={u.email}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}