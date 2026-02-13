import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Switch } from '@/components/ui/switch';
import { Calendar, CheckSquare, BarChart3, ChevronDown, ChevronRight, Home, Bot } from 'lucide-react';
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

export default function FeatureToggleManager({ defaultCollapsed = true }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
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
    // If no toggle exists, default to true (enabled)
    // If toggle exists, use its is_enabled value
    return feature ? feature.is_enabled : true;
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full p-5 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-white font-semibold">Feature Toggles</h3>
            <p className="text-slate-400 text-sm">Enable/disable advanced features</p>
          </div>
        </div>
        {collapsed ? <ChevronRight className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      {!collapsed && (
        <div className="p-5 pt-0 space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Calendar className="w-5 h-5 text-indigo-400" />
              <h4 className="text-white font-medium">Scheduler Features</h4>
            </div>
            <div className="space-y-3">
              {FEATURE_CONFIGS.scheduler.map(feature => (
                <GlassCard key={feature.name} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-white font-medium text-sm">{feature.name}</p>
                      <p className="text-slate-400 text-xs mt-0.5">{feature.description}</p>
                    </div>
                    <Switch
                      checked={isFeatureEnabled(feature.name, 'scheduler')}
                      onCheckedChange={(checked) => toggleMutation.mutate({
                        featureName: feature.name,
                        category: 'scheduler',
                        isEnabled: checked
                      })}
                    />
                  </div>
                </GlassCard>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <CheckSquare className="w-5 h-5 text-blue-400" />
              <h4 className="text-white font-medium">Department Checks Features</h4>
            </div>
            <div className="space-y-3">
              {FEATURE_CONFIGS.department_checks.map(feature => (
                <GlassCard key={feature.name} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-white font-medium text-sm">{feature.name}</p>
                      <p className="text-slate-400 text-xs mt-0.5">{feature.description}</p>
                    </div>
                    <Switch
                      checked={isFeatureEnabled(feature.name, 'department_checks')}
                      onCheckedChange={(checked) => toggleMutation.mutate({
                        featureName: feature.name,
                        category: 'department_checks',
                        isEnabled: checked
                      })}
                    />
                  </div>
                </GlassCard>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <Home className="w-5 h-5 text-purple-400" />
              <h4 className="text-white font-medium">Home Page & Protocol Navigator</h4>
            </div>
            <div className="space-y-3">
              {FEATURE_CONFIGS.general.map(feature => (
                <GlassCard key={feature.name} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-white font-medium text-sm">{feature.name}</p>
                      <p className="text-slate-400 text-xs mt-0.5">{feature.description}</p>
                    </div>
                    <Switch
                      checked={isFeatureEnabled(feature.name, 'general')}
                      onCheckedChange={(checked) => toggleMutation.mutate({
                        featureName: feature.name,
                        category: 'general',
                        isEnabled: checked
                      })}
                    />
                  </div>
                </GlassCard>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}