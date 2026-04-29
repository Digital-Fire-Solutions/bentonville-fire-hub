import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';
import { CATEGORY_TYPES } from '../../constants/apparatusCheckTemplates';
import { format } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function ApparatusCheckForm({ categoryId, categoryName, onComplete }) {
  const [responses, setResponses] = useState({});
  const [notes, setNotes] = useState({});
  const [expandedSections, setExpandedSections] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const queryClient = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['check-items-form', categoryId],
    queryFn: () => base44.entities.CheckItem.filter({ category_id: categoryId, is_active: true }, 'order'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: category } = useQuery({
    queryKey: ['check-category', categoryId],
    queryFn: () => base44.entities.CheckCategory.filter({ id: categoryId }),
    select: (data) => data[0],
    staleTime: 5 * 60 * 1000,
  });

  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
    staleTime: 30 * 60 * 1000,
  });

  // Group items: category_type → subcategory → items
  const grouped = useMemo(() => {
    return items.reduce((acc, item) => {
      const cat = item.category_type || 'other';
      const sub = item.subcategory || 'General';
      if (!acc[cat]) acc[cat] = {};
      if (!acc[cat][sub]) acc[cat][sub] = [];
      acc[cat][sub].push(item);
      return acc;
    }, {});
  }, [items]);

  // Initialize all sections as expanded
  const catTypesInUse = useMemo(() => Object.keys(grouped), [grouped]);
  React.useEffect(() => {
    if (catTypesInUse.length > 0) {
      setExpandedSections(prev => {
        const next = { ...prev };
        catTypesInUse.forEach(ct => { if (next[ct] === undefined) next[ct] = true; });
        return next;
      });
    }
  }, [catTypesInUse.join(',')]);

  const totalItems = items.length;
  const answeredItems = Object.keys(responses).filter(id => responses[id] !== undefined && responses[id] !== '').length;
  const progressPct = totalItems > 0 ? Math.round((answeredItems / totalItems) * 100) : 0;

  const setResponse = (itemId, value) => setResponses(prev => ({ ...prev, [itemId]: value }));
  const setNote = (itemId, value) => setNotes(prev => ({ ...prev, [itemId]: value }));
  const toggleSection = (ct) => setExpandedSections(prev => ({ ...prev, [ct]: !prev[ct] }));

  const handleSubmit = async () => {
    setSubmitting(true);
    const today = format(new Date(), 'yyyy-MM-dd');
    const hasFailures = Object.values(responses).some(v => v === 'fail');

    try {
      // Save a log entry for each item that was answered
      await Promise.all(
        items
          .filter(item => responses[item.id] !== undefined && responses[item.id] !== '')
          .map(item =>
            base44.entities.CheckLog.create({
              line_item_id: item.id,
              item_id: item.id,
              station_id: category?.station_id,
              status: responses[item.id] === 'fail' ? 'fail' : responses[item.id] === 'alert' ? 'alert' : 'pass',
              notes: notes[item.id] || '',
              checked_by: currentUser?.full_name || currentUser?.email,
              checked_by_email: currentUser?.email,
              check_date: today,
            })
          )
      );

      // Update category's last check status
      if (categoryId) {
        await base44.entities.CheckCategory.update(categoryId, {
          last_check_date: new Date().toISOString(),
          last_check_status: hasFailures ? 'fail' : 'pass',
        });
      }

      queryClient.invalidateQueries({ queryKey: ['check-categories'] });
      queryClient.invalidateQueries({ queryKey: ['check-logs'] });
      toast.success(hasFailures ? 'Check submitted with failures noted' : 'Check completed successfully!');

      // Collect failed items with their labels and notes to pass back
      const failedItems = items
        .filter(item => responses[item.id] === 'fail')
        .map(item => ({ label: item.label, notes: notes[item.id] || '' }));
      onComplete?.(failedItems);
    } catch (err) {
      toast.error('Failed to submit check');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) return <div className="text-slate-400 text-center py-8">Loading check items...</div>;

  if (items.length === 0) {
    return (
      <GlassCard className="p-6 text-center">
        <p className="text-slate-400 mb-2">No check items configured for {categoryName}.</p>
        <p className="text-slate-500 text-sm">Ask an admin to set up items in Admin Setup → Checks Admin.</p>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header + Progress */}
      <GlassCard className="p-4 border-blue-500/20 bg-blue-500/5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-bold text-white">{categoryName}</h2>
            <p className="text-slate-400 text-xs">{format(new Date(), 'MMMM d, yyyy')}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-white">{progressPct}%</p>
            <p className="text-xs text-slate-400">{answeredItems}/{totalItems} items</p>
          </div>
        </div>
        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </GlassCard>

      {/* Check items grouped */}
      {CATEGORY_TYPES.filter(ct => grouped[ct.value]).map(ct => {
        const sectionItems = Object.values(grouped[ct.value] || {}).flat();
        const sectionAnswered = sectionItems.filter(i => responses[i.id] !== undefined && responses[i.id] !== '').length;
        const sectionComplete = sectionAnswered === sectionItems.length;

        return (
          <GlassCard key={ct.value} className="overflow-hidden border border-slate-700/50">
            <button
              className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-800/30 transition-colors"
              onClick={() => toggleSection(ct.value)}
            >
              <div className="flex items-center gap-2">
                <span>{ct.icon}</span>
                <span className="text-white font-semibold">{ct.label}</span>
                <span className="text-xs text-slate-400">({sectionAnswered}/{sectionItems.length})</span>
                {sectionComplete && <CheckCircle2 className="w-4 h-4 text-green-400" />}
              </div>
              {expandedSections[ct.value] ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
            </button>

            {expandedSections[ct.value] && (
              <div className="border-t border-slate-700/50 divide-y divide-slate-700/20">
                {Object.entries(grouped[ct.value] || {}).map(([sub, subItems]) => (
                  <div key={sub}>
                    <p className="px-4 pt-3 pb-1 text-xs text-slate-500 uppercase tracking-widest">{sub}</p>
                    {subItems.map(item => (
                      <CheckItemRow
                        key={item.id}
                        item={item}
                        value={responses[item.id]}
                        note={notes[item.id] || ''}
                        onChange={(val) => setResponse(item.id, val)}
                        onNoteChange={(val) => setNote(item.id, val)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        );
      })}

      {/* Submit */}
      <Button
        onClick={() => setShowConfirm(true)}
        disabled={submitting || answeredItems === 0}
        className="w-full bg-emerald-600 hover:bg-emerald-700 h-14 text-base font-semibold"
      >
        {submitting ? 'Submitting...' : `Submit Check (${answeredItems}/${totalItems} items)`}
      </Button>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent className="bg-slate-900 border-slate-700 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Check?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              You've answered {answeredItems} of {totalItems} items.
              {answeredItems < totalItems && ` ${totalItems - answeredItems} items are unanswered and will be skipped.`}
              {' '}This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSubmit}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Submit Check
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CheckItemRow({ item, value, note, onChange, onNoteChange }) {
  const [showNote, setShowNote] = useState(false);

  const bgColor = value === 'pass' ? 'bg-green-500/10 border-green-500/30'
    : value === 'fail' ? 'bg-red-500/10 border-red-500/30'
    : value === 'alert' ? 'bg-amber-500/10 border-amber-500/30'
    : 'bg-slate-800/30 border-slate-700/30';

  return (
    <div className={`px-4 py-3 border-l-2 transition-colors ${bgColor}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1">
          <p className="text-sm text-slate-200">{item.label}</p>
          {item.description && <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>}
        </div>

        {item.input_type === 'pass_fail' ? (
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => { onChange(value === 'pass' ? undefined : 'pass'); setShowNote(false); }}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all border min-w-[72px] justify-center ${
                value === 'pass' ? 'bg-green-600 border-green-500 text-white shadow-lg' : 'border-slate-600 text-slate-400 hover:border-green-500/50 hover:text-green-400'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" /> Pass
            </button>
            <button
              onClick={() => { onChange(value === 'fail' ? undefined : 'fail'); setShowNote(value !== 'fail'); }}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all border min-w-[72px] justify-center ${
                value === 'fail' ? 'bg-red-600 border-red-500 text-white shadow-lg' : 'border-slate-600 text-slate-400 hover:border-red-500/50 hover:text-red-400'
              }`}
            >
              <XCircle className="w-4 h-4" /> Fail
            </button>
            <button
              onClick={() => { onChange(value === 'alert' ? undefined : 'alert'); setShowNote(value !== 'alert'); }}
              className={`p-2.5 rounded-xl transition-all border ${
                value === 'alert' ? 'bg-amber-600 border-amber-500 text-white' : 'border-slate-600 text-slate-500 hover:border-amber-500/50 hover:text-amber-400'
              }`}
              title="Flag for attention"
            >
              <AlertTriangle className="w-4 h-4" />
            </button>
          </div>
        ) : item.input_type === 'numeric' ? (
          <div className="flex items-center gap-2 flex-shrink-0">
            <Input
              type="number"
              placeholder="Value"
              value={value || ''}
              onChange={e => onChange(e.target.value)}
              className="bg-slate-700 border-slate-600 text-white h-8 w-24 text-sm text-right"
            />
            {item.unit && <span className="text-xs text-slate-400 w-8">{item.unit}</span>}
          </div>
        ) : (
          <Input
            placeholder="Enter value..."
            value={value || ''}
            onChange={e => onChange(e.target.value)}
            className="bg-slate-700 border-slate-600 text-white h-8 text-sm w-40 flex-shrink-0"
          />
        )}
      </div>

      {(showNote || note) && (
        <div className="mt-2">
          <Input
            placeholder="Notes (optional)..."
            value={note}
            onChange={e => onNoteChange(e.target.value)}
            className="bg-slate-900/50 border-slate-700 text-slate-300 h-8 text-xs"
          />
        </div>
      )}

      {value === 'fail' && !showNote && !note && (
        <button onClick={() => setShowNote(true)} className="mt-1 text-xs text-amber-400 hover:text-amber-300">+ Add failure note</button>
      )}
    </div>
  );
}