import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, AlertCircle, ChevronDown } from 'lucide-react';
import GlassCard from '../ui/GlassCard';
import { format } from 'date-fns';

export default function AssignedPathProgress({ userEmail }) {
  const [expandedPaths, setExpandedPaths] = useState({});
  const queryClient = useQueryClient();

  const { data: assignedPaths = [] } = useQuery({
    queryKey: ['user-assigned-paths', userEmail],
    queryFn: () => base44.entities.PathAssignment.filter({ user_email: userEmail, is_active: true }),
    enabled: !!userEmail,
  });

  const { data: careerGroups = [] } = useQuery({
    queryKey: ['career-development-groups'],
    queryFn: () => base44.entities.CareerDevelopmentGroup.list(),
  });

  const { data: userCerts = [] } = useQuery({
    queryKey: ['user-certifications', userEmail],
    queryFn: () => base44.entities.TrainingCertification.filter({ user_email: userEmail }),
    enabled: !!userEmail,
  });

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', userEmail],
    queryFn: async () => {
      if (!userEmail) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: userEmail });
      return prefs[0] || null;
    },
    enabled: !!userEmail,
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: async (collapsedPaths) => {
      if (!preferences) {
        await base44.entities.UserPreferences.create({
          collapsed_paths: collapsedPaths
        });
      } else {
        await base44.entities.UserPreferences.update(preferences.id, {
          collapsed_paths: collapsedPaths
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-preferences', userEmail] });
    }
  });

  // Load collapsed paths from preferences on mount
  useEffect(() => {
    if (preferences?.collapsed_paths) {
      setExpandedPaths(
        assignedPaths.reduce((acc, path) => {
          acc[path.id] = !preferences.collapsed_paths.includes(path.id);
          return acc;
        }, {})
      );
    } else {
      // Default: all paths expanded
      setExpandedPaths(
        assignedPaths.reduce((acc, path) => {
          acc[path.id] = true;
          return acc;
        }, {})
      );
    }
  }, [preferences, assignedPaths]);

  const togglePath = (pathId) => {
    const newExpanded = { ...expandedPaths, [pathId]: !expandedPaths[pathId] };
    setExpandedPaths(newExpanded);
    
    // Save collapsed state to preferences
    const collapsedPaths = assignedPaths
      .filter(p => !newExpanded[p.id])
      .map(p => p.id);
    updatePreferencesMutation.mutate(collapsedPaths);
  };

  const pathProgress = assignedPaths.map(assignment => {
    const path = careerGroups.find(g => g.id === assignment.path_id);
    if (!path) return null;

    const requiredCertNames = path.required_certifications?.map(c => c.certification_name) || [];
    const completedCount = userCerts.filter(c => requiredCertNames.includes(c.certification_name)).length;
    const totalCount = requiredCertNames.length;
    const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

    return {
      assignment,
      path,
      progress,
      completedCount,
      totalCount,
      requiredCertNames
    };
  }).filter(Boolean);

  if (pathProgress.length === 0) return null;

  return (
    <div className="space-y-3">
      <h3 className="text-white font-semibold flex items-center gap-2">
        <Award className="w-4 h-4 text-emerald-400" /> Career Development Paths
      </h3>
      {pathProgress.map(({ assignment, path, progress, completedCount, totalCount, requiredCertNames }) => (
        <GlassCard key={assignment.id} padding="p-4" className="border border-emerald-500/20">
          <div className="space-y-3">
            <button
              onClick={() => togglePath(assignment.id)}
              className="w-full flex items-start justify-between mb-2 hover:opacity-80 transition-opacity text-left"
            >
              <div className="flex-1">
                <h4 className="font-semibold text-white">{path.name}</h4>
                <p className="text-xs text-slate-400">{path.description}</p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <div className="text-right">
                  <p className="text-sm font-bold text-emerald-400">{Math.round(progress)}%</p>
                  <p className="text-xs text-slate-400">{completedCount}/{totalCount} certs</p>
                </div>
                <ChevronDown 
                  className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${expandedPaths[assignment.id] ? '' : '-rotate-90'}`}
                />
              </div>
            </button>

            {expandedPaths[assignment.id] && (
              <>
                {/* Progress Bar */}
                <div className="w-full bg-slate-700/50 rounded-full h-2 overflow-hidden border border-slate-600/50">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                {/* Required Certifications List */}
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {requiredCertNames.map(certName => {
                    const isCompleted = userCerts.some(c => c.certification_name === certName);
                    return (
                      <div key={certName} className="flex items-center gap-2 text-xs">
                        {isCompleted ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        )}
                        <span className={isCompleted ? 'text-emerald-300 line-through opacity-70' : 'text-slate-300'}>
                          {certName}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Target Date */}
                {assignment.target_completion_date && (
                  <div className="text-xs text-slate-500 pt-2 border-t border-slate-700/50">
                    Target completion: {format(new Date(assignment.target_completion_date), 'MMM d, yyyy')}
                  </div>
                )}
              </>
            )}
          </div>
        </GlassCard>
      ))}
    </div>
  );
}