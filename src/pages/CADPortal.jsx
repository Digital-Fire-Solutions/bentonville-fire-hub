import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Monitor, BarChart3, LayoutGrid } from 'lucide-react';
import PageHeader from '@/components/layout/PageHeader';
import PageContainer from '@/components/layout/PageContainer';
import CADBoardWidget from '@/components/home/CADBoardWidget';
import CADReport from './CADReport';

export default function CADPortal() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'board';
  const setTab = (t) => setSearchParams({ tab: t }, { replace: true });

  const tabs = [
    { id: 'board', label: 'CAD Board', icon: LayoutGrid },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="CAD Portal"
        subtitle="Live unit status & response analytics"
        icon={Monitor}
        iconColor="bg-gradient-to-br from-red-600 to-orange-500"
        iconGlow="bg-red-500/40"
        headerBg="linear-gradient(135deg, rgba(40,5,5,0.98) 0%, rgba(80,20,10,0.95) 40%, rgba(15,10,10,0.97) 100%)"
        accentColor="#ef4444"
      >
        <div className="flex items-center gap-1 mt-3 md:hidden">
          {tabs.map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </PageHeader>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
        {tab === 'board' ? <CADBoardWidget full /> : <CADReport />}
      </div>
    </PageContainer>
  );
}