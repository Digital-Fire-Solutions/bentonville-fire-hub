import React from 'react';
import { User, Star, SlidersHorizontal, LogOut, CalendarDays } from 'lucide-react';

export const PROFILE_TABS = [
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: User, color: 'from-cyan-500 to-blue-600' },
  { id: 'calendar', label: 'Calendar Sync', shortLabel: 'Calendar', icon: CalendarDays, color: 'from-sky-500 to-indigo-600' },
  { id: 'favorites', label: 'Favorites', shortLabel: 'Favorites', icon: Star, color: 'from-amber-500 to-orange-600' },
  {
    id: 'display',
    label: 'Settings & Notifications',
    shortLabel: 'Settings',
    icon: SlidersHorizontal,
    color: 'from-emerald-500 to-teal-600',
  },
  { id: 'account', label: 'Account', shortLabel: 'Account', icon: LogOut, color: 'from-purple-500 to-fuchsia-600' },
];

export default function ProfileTabs({ activeTab, onChange }) {
  return (
    <div className="sticky top-[78px] md:top-[98px] z-30 mb-5 rounded-xl border border-white/10 bg-slate-950/90 backdrop-blur-xl p-1.5 shadow-lg">
      <div className="grid grid-cols-5 gap-1">
        {PROFILE_TABS.map((tab) => {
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