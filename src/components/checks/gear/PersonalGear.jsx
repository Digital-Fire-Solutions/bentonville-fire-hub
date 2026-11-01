import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Settings2 } from 'lucide-react';
import GearMyList from './GearMyList';
import GearMasterView from './GearMasterView';
import GearManager from './GearManager';

export default function PersonalGear({ currentUser, isAdmin, onNavigationChange }) {
  const [tab, setTab] = useState('mine');

  useEffect(() => {
    if (onNavigationChange) onNavigationChange({ onBack: null });
  }, [onNavigationChange]);

  const tabs = [
    { id: 'mine', label: 'My Gear', icon: ShieldCheck },
    ...(isAdmin
      ? [
          { id: 'master', label: 'Master View', icon: Users },
          { id: 'manage', label: 'Manage List', icon: Settings2 },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-slate-800/50 rounded-xl p-1 border border-slate-700/50">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                active ? 'bg-cyan-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'mine' && <GearMyList currentUser={currentUser} />}
      {isAdmin && tab === 'master' && <GearMasterView />}
      {isAdmin && tab === 'manage' && <GearManager />}
    </div>
  );
}