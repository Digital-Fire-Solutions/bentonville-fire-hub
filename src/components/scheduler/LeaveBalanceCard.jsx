import React from 'react';
import { Clock, TrendingUp } from 'lucide-react';
import GlassCard from '../ui/GlassCard';

export default function LeaveBalanceCard({ balance }) {
  if (!balance) {
    return (
      <GlassCard className="p-4">
        <p className="text-slate-400 text-sm text-center">No leave balance data</p>
      </GlassCard>
    );
  }

  const leaveTypes = [
    { label: 'Vacation', hours: balance.vacation_hours, color: 'text-blue-400' },
    { label: 'Sick', hours: balance.sick_hours, color: 'text-green-400' },
    { label: 'Personal', hours: balance.personal_hours, color: 'text-purple-400' },
    { label: 'Comp Time', hours: balance.comp_hours, color: 'text-amber-400' }
  ];

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="w-5 h-5 text-blue-400" />
        <h3 className="text-white font-semibold">Leave Balances ({balance.year})</h3>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {leaveTypes.map(type => (
          <div key={type.label} className="bg-slate-800/50 p-3 rounded-lg">
            <p className="text-slate-400 text-xs mb-1">{type.label}</p>
            <p className={`text-xl sm:text-2xl font-bold ${type.color}`}>
              {type.hours}
            </p>
            <p className="text-slate-500 text-xs mt-1">hours</p>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}