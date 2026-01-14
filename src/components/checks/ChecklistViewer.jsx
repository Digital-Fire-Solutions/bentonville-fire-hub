import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, X, AlertTriangle, Upload, Camera, FileText, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import GlassCard from '../ui/GlassCard';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { toast } from 'sonner';

export default function ChecklistViewer({ station, currentUser }) {
  const [checkDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [expandedItem, setExpandedItem] = useState(null);
  const [notes, setNotes] = useState({});
  const [uploadingFor, setUploadingFor] = useState(null);
  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery({
    queryKey: ['check-categories', station.id],
    queryFn: () => base44.entities.CheckCategory.filter({ station_id: station.id }, 'order')
  });

  const { data: items = [] } = useQuery({
    queryKey: ['check-items', station.id],
    queryFn: async () => {
      if (categories.length === 0) return [];
      const categoryIds = categories.map(c => c.id);
      const allItems = await base44.entities.CheckItem.list('-order', 500);
      return allItems.filter(item => categoryIds.includes(item.category_id));
    },
    enabled: categories.length > 0
  });

  const { data: lineItems = [] } = useQuery({
    queryKey: ['check-line-items', station.id],
    queryFn: async () => {
      if (items.length === 0) return [];
      const itemIds = items.map(i => i.id);
      const allLineItems = await base44.entities.CheckLineItem.list('-order', 1000);
      return allLineItems.filter(line => itemIds.includes(line.item_id));
    },
    enabled: items.length > 0
  });

  const { data: completions = [] } = useQuery({
    queryKey: ['check-completions', station.id, checkDate],
    queryFn: () => base44.entities.CheckCompletion.filter({ station_id: station.id, check_date: checkDate })
  });

  const completionMutation = useMutation({
    mutationFn: (data) => base44.entities.CheckCompletion.create({
      ...data,
      completed_by: currentUser.email,
      completed_date: new Date().toISOString(),
      check_date: checkDate
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['check-completions']);
      toast.success('Status updated');
    }
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, completionId }) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return base44.entities.CheckDocument.create({
        completion_id: completionId,
        station_id: station.id,
        file_url,
        file_name: file.name,
        uploaded_by: currentUser.email,
        upload_date: new Date().toISOString()
      });
    },
    onSuccess: () => {
      toast.success('Document uploaded');
      setUploadingFor(null);
    }
  });

  const handleStatus = (lineItemId, status) => {
    completionMutation.mutate({
      line_item_id: lineItemId,
      station_id: station.id,
      status,
      notes: notes[lineItemId] || ''
    });
  };

  const handleFileUpload = async (lineItemId, file) => {
    const completion = completions.find(c => c.line_item_id === lineItemId);
    if (!completion) {
      toast.error('Please set a status first');
      return;
    }
    uploadMutation.mutate({ file, completionId: completion.id });
  };

  const getCompletion = (lineItemId) => completions.find(c => c.line_item_id === lineItemId);

  // Calculate completion percentage
  const completionPercentage = useMemo(() => {
    if (lineItems.length === 0) return 0;
    const completed = lineItems.filter(line => getCompletion(line.id)).length;
    return Math.round((completed / lineItems.length) * 100);
  }, [lineItems, completions]);

  // Find next incomplete item
  const nextIncomplete = useMemo(() => {
    for (const category of categories) {
      const categoryItems = items.filter(i => i.category_id === category.id);
      for (const item of categoryItems) {
        const itemLines = lineItems.filter(l => l.item_id === item.id);
        for (const line of itemLines) {
          if (!getCompletion(line.id)) {
            return { categoryId: category.id, itemId: item.id, lineId: line.id };
          }
        }
      }
    }
    return null;
  }, [categories, items, lineItems, completions]);

  const jumpToNext = () => {
    if (nextIncomplete) {
      setExpandedCategory(nextIncomplete.categoryId);
      setExpandedItem(nextIncomplete.itemId);
      setTimeout(() => {
        document.getElementById(`line-${nextIncomplete.lineId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  };

  if (categories.length === 0) {
    return (
      <GlassCard className="p-8 text-center">
        <p className="text-slate-400">No checklist configured. Admin needs to add categories and items.</p>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-4">
      {/* Completion Header */}
      <GlassCard className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white mb-1">{station.name} - Daily Checks</h3>
            <p className="text-sm text-slate-400">{format(new Date(), 'MMMM d, yyyy')}</p>
          </div>
          <div className="text-right">
            <button
              onClick={jumpToNext}
              disabled={completionPercentage === 100}
              className="text-3xl font-bold text-emerald-400 hover:text-emerald-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {completionPercentage}%
            </button>
            <p className="text-xs text-slate-400">
              {lineItems.filter(l => getCompletion(l.id)).length} / {lineItems.length} complete
            </p>
          </div>
        </div>
        {completionPercentage < 100 && (
          <div className="mt-3 h-2 bg-slate-700/50 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-600"
              initial={{ width: 0 }}
              animate={{ width: `${completionPercentage}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        )}
      </GlassCard>

      {/* Categories */}
      {categories.map(category => {
        const categoryItems = items.filter(i => i.category_id === category.id);
        const isExpanded = expandedCategory === category.id;

        return (
          <GlassCard key={category.id} className="overflow-hidden">
            <button
              onClick={() => setExpandedCategory(isExpanded ? null : category.id)}
              className="w-full p-4 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
            >
              <h4 className="text-base font-semibold text-white">{category.name}</h4>
              <ChevronRight className={`w-5 h-5 text-slate-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
            </button>

            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-t border-slate-700/50"
                >
                  {categoryItems.map(item => {
                    const itemLines = lineItems.filter(l => l.item_id === item.id);
                    const isItemExpanded = expandedItem === item.id;

                    return (
                      <div key={item.id} className="border-b border-slate-700/50 last:border-0">
                        <button
                          onClick={() => setExpandedItem(isItemExpanded ? null : item.id)}
                          className="w-full p-3 pl-8 flex items-center justify-between hover:bg-slate-700/20 transition-colors"
                        >
                          <span className="text-sm font-medium text-slate-300">{item.name}</span>
                          <ChevronRight className={`w-4 h-4 text-slate-500 transition-transform ${isItemExpanded ? 'rotate-90' : ''}`} />
                        </button>

                        <AnimatePresence>
                          {isItemExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="bg-slate-800/30"
                            >
                              {itemLines.map(line => {
                                const completion = getCompletion(line.id);
                                return (
                                  <div 
                                    key={line.id} 
                                    id={`line-${line.id}`}
                                    className="p-4 pl-12 border-t border-slate-700/30"
                                  >
                                    <div className="flex items-start justify-between gap-4 mb-3">
                                      <span className="text-sm text-slate-300">{line.name}</span>
                                      <div className="flex gap-2 flex-shrink-0">
                                        <button
                                          onClick={() => handleStatus(line.id, 'pass')}
                                          className={`p-2 rounded-lg border transition-all ${
                                            completion?.status === 'pass'
                                              ? 'bg-green-500/20 border-green-500 text-green-400'
                                              : 'border-slate-600 text-slate-500 hover:border-green-500/50'
                                          }`}
                                        >
                                          <Check className="w-4 h-4" />
                                        </button>
                                        <button
                                          onClick={() => handleStatus(line.id, 'fail')}
                                          className={`p-2 rounded-lg border transition-all ${
                                            completion?.status === 'fail'
                                              ? 'bg-red-500/20 border-red-500 text-red-400'
                                              : 'border-slate-600 text-slate-500 hover:border-red-500/50'
                                          }`}
                                        >
                                          <X className="w-4 h-4" />
                                        </button>
                                        <button
                                          onClick={() => handleStatus(line.id, 'alert')}
                                          className={`p-2 rounded-lg border transition-all ${
                                            completion?.status === 'alert'
                                              ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                                              : 'border-slate-600 text-slate-500 hover:border-amber-500/50'
                                          }`}
                                        >
                                          <AlertTriangle className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </div>

                                    {completion && (
                                      <>
                                        <Textarea
                                          value={notes[line.id] || completion.notes || ''}
                                          onChange={(e) => setNotes({ ...notes, [line.id]: e.target.value })}
                                          placeholder="Add notes..."
                                          className="mb-2 text-xs bg-slate-900/50 border-slate-700/50"
                                          rows={2}
                                        />
                                        <div className="flex gap-2">
                                          <label className="flex-1">
                                            <input
                                              type="file"
                                              accept="application/pdf,image/*"
                                              capture="environment"
                                              className="hidden"
                                              onChange={(e) => e.target.files[0] && handleFileUpload(line.id, e.target.files[0])}
                                            />
                                            <Button size="sm" variant="outline" className="w-full border-slate-600 text-slate-400 text-xs" asChild>
                                              <span>
                                                <Camera className="w-3 h-3 mr-1" />
                                                Camera
                                              </span>
                                            </Button>
                                          </label>
                                          <label className="flex-1">
                                            <input
                                              type="file"
                                              accept="application/pdf,image/*"
                                              className="hidden"
                                              onChange={(e) => e.target.files[0] && handleFileUpload(line.id, e.target.files[0])}
                                            />
                                            <Button size="sm" variant="outline" className="w-full border-slate-600 text-slate-400 text-xs" asChild>
                                              <span>
                                                <Upload className="w-3 h-3 mr-1" />
                                                Upload
                                              </span>
                                            </Button>
                                          </label>
                                        </div>
                                      </>
                                    )}
                                  </div>
                                );
                              })}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>
        );
      })}
    </div>
  );
}