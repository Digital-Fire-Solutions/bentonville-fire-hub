import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, FileText, Clock, User, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

export default function ScenarioHistory({ currentUser, onOpenScenario }) {
  const [expandedCategory, setExpandedCategory] = useState('myScenarios');
  const queryClient = useQueryClient();

  const { data: scenarios = [] } = useQuery({
    queryKey: ['scenario-records', currentUser?.email],
    queryFn: () => base44.entities.ScenarioRecord.list('-created_date'),
    enabled: !!currentUser?.email,
    staleTime: 30000
  });

  const deleteScenarioMutation = useMutation({
    mutationFn: (id) => base44.entities.ScenarioRecord.delete(id),
    onSuccess: () => {
      toast.success('Scenario removed');
      queryClient.invalidateQueries(['scenario-records']);
    },
    onError: () => {
      toast.error('Failed to remove scenario');
    }
  });

  const assignedScenarios = scenarios.filter(s => 
    s.shared_type === 'assigned' && s.shared_with?.includes(currentUser?.email)
  );
  const myScenarios = scenarios.filter(s => 
    s.shared_type === 'personal' && s.owner_email === currentUser?.email
  );
  const sharedToMe = scenarios.filter(s => 
    s.shared_type === 'shared' && s.shared_with?.includes(currentUser?.email) && s.owner_email !== currentUser?.email
  );

  const categories = [
    { id: 'assigned', label: 'Assigned', items: assignedScenarios, color: 'text-red-400' },
    { id: 'myScenarios', label: 'My Scenarios', items: myScenarios, color: 'text-blue-400' },
    { id: 'sharedToMe', label: 'Shared to Me', items: sharedToMe, color: 'text-green-400' }
  ];

  const getScenarioIcon = (type) => {
    if (type === 'ems') return '🚑';
    if (type === 'fire') return '🔥';
    if (type === 'rescue') return '🚁';
    return '📋';
  };

  return (
    <div className="space-y-3 max-h-[60vh] overflow-y-auto">
      {categories.map(category => (
        <div key={category.id} className="bg-slate-800/50 rounded-xl border border-slate-700/50">
          <button
            onClick={() => setExpandedCategory(expandedCategory === category.id ? null : category.id)}
            className="w-full px-3 sm:px-4 py-3 flex items-center justify-between hover:bg-slate-700/30 transition-colors rounded-xl"
          >
            <div className="flex items-center gap-2 sm:gap-3">
              {expandedCategory === category.id ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
              <span className={`font-semibold text-sm sm:text-base ${category.color}`}>{category.label}</span>
              <span className="text-slate-500 text-xs sm:text-sm">({category.items.length})</span>
            </div>
          </button>
          
          <AnimatePresence>
            {expandedCategory === category.id && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="px-3 sm:px-4 pb-3 space-y-2">
                  {category.items.length === 0 ? (
                    <p className="text-slate-500 text-xs sm:text-sm py-2">No scenarios yet</p>
                  ) : (
                    category.items.map(scenario => (
                      <div
                        key={scenario.id}
                        className="flex items-start gap-2 p-2 sm:p-3 bg-slate-900/50 rounded-lg border border-slate-700/50 group hover:bg-slate-700/50 transition-colors"
                      >
                        <button
                          onClick={() => onOpenScenario(scenario)}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="flex items-start gap-2 sm:gap-3">
                            <div className="text-xl sm:text-2xl flex-shrink-0">{getScenarioIcon(scenario.scenario_type)}</div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-white font-medium text-sm sm:text-base line-clamp-2">{scenario.title}</h4>
                              <div className="flex items-center gap-2 sm:gap-3 mt-1 text-xs text-slate-400 overflow-hidden">
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <Clock className="w-3 h-3" />
                                  <span className="hidden sm:inline">{format(new Date(scenario.created_date), 'MMM d, yyyy')}</span>
                                  <span className="sm:hidden">{format(new Date(scenario.created_date), 'MMM d')}</span>
                                </div>
                                {scenario.owner_email !== currentUser?.email && (
                                  <div className="flex items-center gap-1 truncate flex-shrink-0">
                                    <User className="w-3 h-3" />
                                    <span className="truncate text-xs">{scenario.owner_name}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteScenarioMutation.mutate(scenario.id);
                          }}
                          disabled={deleteScenarioMutation.isPending}
                          className="flex-shrink-0 p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}