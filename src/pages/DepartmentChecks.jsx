import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, AlertTriangle, FileText, ChevronRight, Building2, Truck, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';
import ChecklistCategory from '../components/checklist/ChecklistCategory';

const CATEGORY_CONFIG = {
  Station: { icon: Building2, color: 'from-blue-500 to-blue-700', iconColor: 'text-blue-400' },
  Apparatus: { icon: Truck, color: 'from-orange-500 to-red-600', iconColor: 'text-orange-400' },
  Equipment: { icon: Wrench, color: 'from-emerald-500 to-teal-600', iconColor: 'text-emerald-400' }
};

export default function DepartmentChecks() {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: sections = [] } = useQuery({
    queryKey: ['checklist-sections'],
    queryFn: () => base44.entities.ChecklistSection.filter({ is_active: true }, 'order')
  });

  const { data: items = [] } = useQuery({
    queryKey: ['checklist-items'],
    queryFn: () => base44.entities.ChecklistItem.filter({ is_active: true }, 'order')
  });

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const categories = ['Station', 'Apparatus', 'Equipment'];

  if (selectedCategory) {
    return (
      <ChecklistCategory
        category={selectedCategory}
        sections={sections.filter(s => s.category === selectedCategory)}
        items={items}
        currentUser={currentUser}
        userShift={preferences?.shift}
        onBack={() => setSelectedCategory(null)}
      />
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Department Checks"
        subtitle="Daily inspection and maintenance checklists"
        icon={CheckSquare}
        iconColor="bg-gradient-to-br from-blue-500 to-indigo-600"
        iconGlow="bg-blue-500/40"
      />

      <ContentContainer maxWidth="4xl">
        <div className="grid gap-6 relative z-50">
          {categories.map(category => {
            const config = CATEGORY_CONFIG[category];
            const Icon = config.icon;
            const categorySections = sections.filter(s => s.category === category);
            
            return (
              <div 
                key={category} 
                className="cursor-pointer relative z-50"
                onClick={() => setSelectedCategory(category)}
              >
                <GlassCard className="hover:border-white/20 transition-all pointer-events-auto">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <div className={`absolute inset-0 bg-gradient-to-br ${config.color} opacity-30 rounded-xl blur-lg`} />
                      <div className={`relative w-16 h-16 rounded-xl bg-gradient-to-br ${config.color} flex items-center justify-center border border-white/20`}>
                        <Icon className="w-8 h-8 text-white" />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white">{category}</h3>
                      <p className="text-slate-400 text-sm mt-1">
                        {categorySections.length} section{categorySections.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-6 h-6 text-slate-400" />
                </div>
              </GlassCard>
              </div>
            );
          })}
        </div>
      </ContentContainer>
    </PageContainer>
  );
}