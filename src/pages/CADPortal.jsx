import React, { useState } from 'react';
import { Truck, BarChart3, LayoutGrid } from 'lucide-react';
import CADBoardWidget from '@/components/home/CADBoardWidget';
import CADReport from './CADReport';

export default function CADPortal() {
  const [tab, setTab] = useState('board');
  const tabs = [
    { id: 'board', label: 'CAD Board', icon: LayoutGrid },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <div className="h-screen overflow-y-auto p-4 sm:p-6 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center">
          <Truck className="w-5 h-5 text-red-400" />
        </div>
        <div>
          <h1 className="text-white font-bold text-lg sm:text-xl leading-tight">CAD Portal</h1>
          <p className="text-xs text-slate-400">Live unit status & response analytics</p>
        </div>
      </div>

      <div className="inline-flex p-1 rounded-xl bg-slate-900/60 border border-white/10 gap-1">
        {tabs.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-sm font-medium transition-colors border ${
                active
                  ? 'bg-red-500/20 text-red-300 border-red-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'board' ? <CADBoardWidget full /> : <CADReport />}
    </div>
  );
}