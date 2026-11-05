import React from 'react';
import { Settings, Calendar, Users, Building2, Monitor } from 'lucide-react';

export const ADMIN_TABS = [
  { id: 'department', label: 'Department Setup', shortLabel: 'Dept', icon: Building2, color: 'from-cyan-500 to-blue-600' },
  { id: 'general', label: "Protocols/SOG's", shortLabel: 'Protocols', icon: Settings, color: 'from-blue-500 to-indigo-600' },
  { id: 'site', label: 'Site Management', shortLabel: 'Site', icon: Monitor, color: 'from-emerald-500 to-teal-600' },
  { id: 'scheduler', label: 'Scheduler & Reports', shortLabel: 'Schedule', icon: Calendar, color: 'from-orange-500 to-amber-600' },
  { id: 'users', label: 'User Management', shortLabel: 'Users', icon: Users, color: 'from-purple-500 to-fuchsia-600' },
];

export default function AdminTabs({ activeTab, onChange }) {
  return (
    <div className="sticky top-[78px] md:top-[98px] z-30 mb-5 rounded-xl border border-white/10 bg-slate-950/90 backdrop-blur-xl p-1.5 shadow-lg">
      <div className="grid grid-cols-5 gap-1">
        {ADMIN_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChange(tab.id)}
              title={tab.label}
              className={`flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 rounded-lg px-1 py-2 md:px-3 md:py-2.5 text-[10px] md:text-sm font-medium transition-colors duration-200 min-w-0 ${
                isActive
                  ? `bg-gradient-to-br ${tab.color} text-white shadow-md`
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className="hidden md:inline truncate">{tab.label}</span>
              <span className="md:hidden truncate max-w-full">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}