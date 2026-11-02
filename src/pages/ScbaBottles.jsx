import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/layout/PageHeader';
import ScbaBottleIcon from '../components/checks/scba/ScbaBottleIcon';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import ScbaMasterList from '../components/checks/scba/ScbaMasterList';
import { useIsAdmin } from '../hooks/useIsAdmin';

export default function ScbaBottles() {
  const [currentUser, setCurrentUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser);
  }, []);

  const isAdminByRank = useIsAdmin(currentUser);
  const isAdmin = isAdminByRank || currentUser?.role === 'admin';

  return (
    <PageContainer>
      <PageHeader
        title="SCBA Bottles"
        subtitle="Lot Numbers, Hydro Tests & Condition"
        icon={ScbaBottleIcon}
        iconColor="bg-gradient-to-br from-sky-500 to-cyan-600"
        iconGlow="bg-sky-500/40"
        headerBg="linear-gradient(135deg, rgba(10,35,55,0.97) 0%, rgba(5,45,65,0.93) 40%, rgba(15,23,42,0.95) 100%)"
        accentColor="#0ea5e9"
        showBack
        onBackClick={() => navigate('/DepartmentChecks')}
      />

      <ContentContainer maxWidth="5xl">
        <ScbaMasterList editable={isAdmin} />
      </ContentContainer>
    </PageContainer>
  );
}