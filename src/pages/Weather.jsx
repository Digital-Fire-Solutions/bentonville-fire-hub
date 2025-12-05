import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Cloud } from 'lucide-react';
import WeatherWidget from '../components/weather/WeatherWidget';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';

export default function Weather() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setIsAdmin(user?.role === 'admin');
    };
    fetchUser();
  }, []);

  return (
    <PageContainer>
      <PageHeader
        title="Weather"
        subtitle="Bentonville, Arkansas"
        icon={Cloud}
        iconColor="bg-gradient-to-br from-sky-500 to-blue-600"
        iconGlow="bg-sky-500/40"
      />

      <ContentContainer maxWidth="3xl">
        <WeatherWidget isAdmin={isAdmin} />
      </ContentContainer>
    </PageContainer>
  );
}