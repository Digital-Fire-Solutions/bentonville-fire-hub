import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useNavigate } from 'react-router-dom';
import { Backpack } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import ScbaBottleIcon from '../components/checks/scba/ScbaBottleIcon';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import ScbaMasterList from '../components/checks/scba/ScbaMasterList';
import ScbaPackList from '../components/checks/scba/packs/ScbaPackList';
import { useIsAdmin } from '../hooks/useIsAdmin';

const TABS = [
  { id: 'bottles', label: 'Bottles', icon: ScbaBottleIcon },
  { id: 'packs', label: 'Packs', icon: Backpack },
];

export default function ScbaBottles() {
  const [currentUser, setCurrentUser] = useState(null);
  const [tab, setTab] = useState('bottles');
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser);
  }, []);

  const isAdminByRank = useIsAdmin(currentUser);
  const isAdmin = isAdminByRank || currentUser?.role === 'admin';

  return (
    <PageContainer>
      <PageHeader
        title="SCBA"
        subtitle="Bottle & Pack Tracking"
        icon={ScbaBottleIcon}
        iconColor="bg-gradient-to-br from-sky-500 to-cyan-600"
        iconGlow="bg-sky-500/40"
        headerBg="linear-gradient(135deg, rgba(10,35,55,0.97) 0%, rgba(5,45,65,0.93) 40%, rgba(15,23,42,0.95) 100%)"
        accentColor="#0ea5e9"
        showBack
        onBackClick={() => navigate('/DepartmentChecks')}
      />

      <ContentContainer maxWidth="5xl">
        <div className="flex items-center gap-1 p-1 mb-3 rounded-xl bg-slate-900/60 border border-slate-700/50 w-fit">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                tab === id
                  ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        {tab === 'bottles' ? <ScbaMasterList editable={isAdmin} /> : <ScbaPackList editable={isAdmin} />}
      </ContentContainer>
    </PageContainer>
  );
}