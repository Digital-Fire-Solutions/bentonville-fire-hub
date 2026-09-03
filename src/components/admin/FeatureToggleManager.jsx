import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Switch } from '@/components/ui/switch';
import { Calendar, CheckSquare, Home } from 'lucide-react';
import GlassCard from '../ui/GlassCard';

const FEATURE_CONFIGS = {
  scheduler: [
    { name: 'Callbacks', description: 'Allow admins to create callback requests for coverage' },
    { name: 'Shift Bidding', description: 'Enable shift bidding system for open shifts' },
    { name: 'Advanced Rules', description: 'Automated conflict detection and scheduling rules' }
  ],
  department_checks: [
    { name: 'Chore Scheduler', description: 'Automated chore assignment and rotation' },
    { name: 'Equipment Tracker', description: 'Equipment status and maintenance tracking' },
    { name: 'Blood Products', description: 'Blood product inventory and expiration tracking' }
  ],
  general: [
    { name: 'Protocol Navigator', description: 'Enable Protocol Navigator across the app' },
    { name: 'EMS Protocols Button', description: 'Show EMS Protocols button on home page' },
    { name: 'Fire SOGs Button', description: 'Show Fire SOGs button on home page' },
    { name: 'Training Button', description: 'Show Training button on home page' },
    { name: 'Bulletin Board', description: 'Show Bulletin Board on home page' }
  ]
};

export default function FeatureToggleManager() {
  const queryClient = useQueryClient();

  const { data: features = [] } = useQuery({
    queryKey: ['feature-toggles'],
    queryFn: () => base44.entities.FeatureToggle.list(),
    initialData: []
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ featureName, category, isEnabled }) => {
      const existing = features.find(f => f.feature_name === featureName && f.feature_category === category);
      if (existing) {
        await base44.entities.FeatureToggle.update(existing.id, { is_enabled: isEnabled });
      } else {
        await base44.entities.FeatureToggle.create({
          feature_name: featureName,
          feature_category: category,
          is_enabled: isEnabled,
          description: FEATURE_CONFIGS[category]?.find(c => c.name === featureName)?.description || ''
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feature-toggles'] });
      queryClient.refetchQueries({ queryKey: ['feature-toggles'] });
    }
  });

  const isFeatureEnabled = (featureName, category) => {
    const feature = features.find(f => f.feature_name === featureName && f.feature_category === category);
    return feature ? feature.is_enabled : true;
  };

  const renderGroup = (Icon, title, iconColor, category) => (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Icon className={`w-5 h-5 ${iconColor}`} />
        <h4 className="text-white font-medium">{title}</h4>
      </div>
      <div className="space-y-3">
        {FEATURE_CONFIGS[category].map(feature => (
          <GlassCard key={feature.name} className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <p className="text-white font-medium text-sm">{feature.name}</p>
                <p className="text-slate-400 text-xs mt-0.5">{feature.description}</p>
              </div>
              <Switch
                checked={isFeatureEnabled(feature.name, category)}
                onCheckedChange={(checked) => toggleMutation.mutate({
                  featureName: feature.name,
                  category,
                  isEnabled: checked
                })}
              />
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {renderGroup(Calendar, 'Scheduler Features', 'text-indigo-400', 'scheduler')}
      {renderGroup(CheckSquare, 'Department Checks Features', 'text-blue-400', 'department_checks')}
      {renderGroup(Home, 'Home Page & Protocol Navigator', 'text-purple-400', 'general')}
    </div>
  );
}