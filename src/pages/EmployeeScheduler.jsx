import React, { useState, useEffect } from 'react';
import { Calendar, Users, Clock } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

export default function EmployeeScheduler() {
  return (
    <PageContainer>
      <PageHeader
        title="Employee Scheduler"
        subtitle="Manage shifts and schedules"
        icon={Calendar}
        iconColor="bg-gradient-to-br from-purple-500 to-indigo-600"
        iconGlow="bg-purple-500/40"
      />

      <ContentContainer maxWidth="4xl">
        <GlassCard>
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
              <Calendar className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Coming Soon</h3>
            <p className="text-slate-400">Employee scheduling features will be available here</p>
          </div>
        </GlassCard>
      </ContentContainer>
    </PageContainer>
  );
}