import React, { useState } from 'react';
import { Truck, BarChart3, LayoutGrid } from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import PageContainer from '@/components/layout/PageContainer';
import CADBoardWidget from '@/components/home/CADBoardWidget';
import CADReport from './CADReport';

export default function CADPortal() {
  const [tab, setTab] = useState('board');
  const tabs = [
    { id: 'board', label: 'CAD Board', icon: LayoutGrid },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="CAD Portal"
        subtitle="Live unit status & response analytics"
        icon={Truck}
        iconColor="bg-gradient-to-br from-red-500 to-rose-600"
        iconGlow="bg-red-500/30"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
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
    </PageContainer>
  );
}