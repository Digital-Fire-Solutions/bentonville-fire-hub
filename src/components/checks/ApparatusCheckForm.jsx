import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, X, AlertCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';

const CATEGORIES = [
  { id: 'mechanical', label: 'Mechanical', color: 'bg-blue-500/20 text-blue-300' },
  { id: 'equipment', label: 'Equipment', color: 'bg-green-500/20 text-green-300' },
  { id: 'supplies', label: 'Supplies', color: 'bg-purple-500/20 text-purple-300' }
];

export default function ApparatusCheckForm({ categoryId, categoryName, onComplete }) {
  const queryClient = useQueryClient();
  const [checkItems, setCheckItems] = useState([]);
  const [notes, setNotes] = useState('');
  const [failedItemId, setFailedItemId] = useState(null);
  const [failureNotes, setFailureNotes] = useState('');
  const [showFailureDialog, setShowFailureDialog] = useState(false);

  const { data: items = [] } = useQuery({
    queryKey: ['apparatus-check-items', categoryId],
    queryFn: () => base44.entities.CheckItem.filter({ category_id: categoryId, is_active: true }, 'order'),
    enabled: !!categoryId
  });

  useEffect(() => {
    setCheckItems(items.map(item => ({
      id: item.id,
      label: item.label,
      category_type: item.category_type,
      input_type: item.input_type || 'pass_fail',
      unit: item.unit,
      status: null,
      value: '',
      notes: ''
    })));
  }, [items]);

  const handleSubmit = () => {
    const incompleteItems = checkItems.filter(i => !i.status && !i.value);
    
    if (incompleteItems.length > 0) {
      toast.error(`Please complete all ${incompleteItems.length} remaining items`);
      // Scroll to first incomplete item
      const firstIncomplete = document.querySelector('.incomplete-item');
      if (firstIncomplete) {
        firstIncomplete.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    
    submitCheckMutation.mutate();
  };

  const submitCheckMutation = useMutation({
    mutationFn: async () => {
      const user = await base44.auth.me();
      const now = new Date().toISOString();

      const checkLog = await base44.entities.CheckLog.create({
        category_id: categoryId,
        checked_by: user.full_name,
        checked_by_email: user.email,
        check_date: now,
        overall_status: checkItems.some(i => i.status === 'fail') ? 'fail' : 'pass'
      });

      for (const item of checkItems) {
        if (item.status || item.value) {
          await base44.entities.CheckLineItem.create({
            check_log_id: checkLog.id,
            item_id: item.id,
            status: item.status || 'recorded',
            value: item.value || '',
            notes: item.notes || ''
          });

          if (item.status === 'fail') {
            await base44.entities.ChecklistAlert.create({
              item_id: item.id,
              status: 'fail',
              notes: item.notes || 'Item failed inspection',
              checked_by_name: user.full_name,
              resolution_status: 'pending'
            });
          }
        }
      }

      return checkLog;
    },
    onSuccess: async (checkLog) => {
      // Update apparatus status with check info
      await base44.entities.CheckCategory.update(categoryId, {
        last_check_date: new Date().toISOString(),
        last_check_status: checkLog.overall_status,
        next_check_due: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      });

      // Invalidate queries to refresh data
      await queryClient.invalidateQueries({ queryKey: ['apparatus-check-items'] });
      await queryClient.invalidateQueries({ queryKey: ['apparatus-categories'] });
      await queryClient.invalidateQueries({ queryKey: ['check-categories'] });
      await queryClient.invalidateQueries({ queryKey: ['check-logs'] });
      
      toast.success(`✓ ${categoryName} check completed!`, {
        duration: 2000,
        style: { background: '#10b981', color: 'white', fontSize: '16px', fontWeight: 'bold' }
      });
      
      // Return to station view after brief delay
      setTimeout(() => {
        if (onComplete) {
          onComplete(checkLog);
        }
      }, 1500);
    }
  });

  const handleStatusChange = (itemId, status) => {
    if (status === 'fail') {
      setFailedItemId(itemId);
      setFailureNotes('');
      setShowFailureDialog(true);
    } else {
      setCheckItems(checkItems.map(item =>
        item.id === itemId ? { ...item, status, notes: '' } : item
      ));
    }
  };

  const handleValueChange = (itemId, value) => {
    setCheckItems(checkItems.map(item =>
      item.id === itemId ? { ...item, value } : item
    ));
  };

  const handleFailureSubmit = () => {
    setCheckItems(checkItems.map(item =>
      item.id === failedItemId 
        ? { ...item, status: 'fail', notes: failureNotes }
        : item
    ));
    setShowFailureDialog(false);
    setFailedItemId(null);
  };

  const groupedItems = CATEGORIES.map(cat => ({
    ...cat,
    items: checkItems.filter(i => i.category_type === cat.id)
  })).filter(cat => cat.items.length > 0);

  const completedCount = checkItems.filter(i => i.status || i.value).length;
  const failedCount = checkItems.filter(i => i.status === 'fail').length;
  const passedCount = checkItems.filter(i => i.status === 'pass').length;

  return (
    <div className="space-y-6">
      {/* Progress Summary */}
      <GlassCard className="p-4 bg-gradient-to-r from-slate-800/50 to-slate-700/50">
        <div className="grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-white">{completedCount}</div>
            <div className="text-xs text-slate-400">Completed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-400">{passedCount}</div>
            <div className="text-xs text-slate-400">Passed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-400">{failedCount}</div>
            <div className="text-xs text-slate-400">Failed</div>
          </div>
          <div className="text-center">
            <div className={`text-2xl font-bold ${completedCount === checkItems.length ? 'text-blue-400' : 'text-slate-400'}`}>
              {checkItems.length - completedCount}
            </div>
            <div className="text-xs text-slate-400">Remaining</div>
          </div>
        </div>
      </GlassCard>

      {/* Check Items by Category */}
      <div className="space-y-4">
        {groupedItems.map(category => (
          <GlassCard key={category.id} className="p-4 space-y-3">
            <h3 className={`text-sm font-semibold px-3 py-1 rounded-lg inline-block ${category.color}`}>
              {category.label}
            </h3>
            <div className="space-y-2">
              {category.items.map(item => {
                const isIncomplete = !item.status && !item.value;
                return (
                <div key={item.id} className={`p-3 rounded-lg border ${isIncomplete ? 'incomplete-item bg-red-900/20 border-red-500/50 animate-pulse' : 'bg-slate-800/50 border-slate-700/50'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-sm flex-1 ${isIncomplete ? 'text-red-300 font-semibold' : 'text-white'}`}>
                      {item.label}
                      {isIncomplete && <span className="text-xs ml-2 text-red-400">● Required</span>}
                    </span>
                    {item.input_type === 'pass_fail' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={item.status === 'pass' ? 'default' : 'outline'}
                          onClick={() => handleStatusChange(item.id, 'pass')}
                          className={`${item.status === 'pass' ? 'bg-green-600 hover:bg-green-700' : ''}`}
                        >
                          <Check className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant={item.status === 'fail' ? 'default' : 'outline'}
                          onClick={() => handleStatusChange(item.id, 'fail')}
                          className={`${item.status === 'fail' ? 'bg-red-600 hover:bg-red-700' : ''}`}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                  {item.input_type === 'numeric' && (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={item.value}
                        onChange={(e) => handleValueChange(item.id, e.target.value)}
                        placeholder="Enter value"
                        className="bg-slate-700/50 border-slate-600/50 text-white flex-1"
                      />
                      {item.unit && <span className="text-sm text-slate-400">{item.unit}</span>}
                    </div>
                  )}
                  {item.input_type === 'text' && (
                    <Input
                      type="text"
                      value={item.value}
                      onChange={(e) => handleValueChange(item.id, e.target.value)}
                      placeholder="Enter value"
                      className="bg-slate-700/50 border-slate-600/50 text-white"
                    />
                  )}
                </div>
              )})}
            </div>
          </GlassCard>
        ))}
      </div>

      {/* General Notes */}
      <GlassCard className="p-4">
        <label className="text-sm font-medium text-slate-300 block mb-2">General Notes</label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any additional observations..."
          className="bg-slate-800/50 border-slate-700/50"
          rows={3}
        />
      </GlassCard>

      {/* Submit Button */}
      <div className="sticky bottom-4 z-10">
        <GlassCard className={`p-4 bg-slate-900/95 backdrop-blur-xl shadow-2xl border-2 ${completedCount === checkItems.length ? 'border-green-500/50' : 'border-red-500/50'}`}>
          {completedCount < checkItems.length ? (
            <div className="text-center text-red-400 text-sm mb-3 font-semibold">
              ⚠ {checkItems.length - completedCount} items remaining - all must be completed
            </div>
          ) : (
            <div className="text-center text-green-400 text-sm mb-3 flex items-center justify-center gap-2 font-semibold">
              <Check className="w-4 h-4" />
              All items complete - ready to submit
            </div>
          )}
          <Button
            onClick={handleSubmit}
            disabled={submitCheckMutation.isPending}
            className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-lg py-6 font-bold shadow-lg disabled:opacity-50"
          >
            {submitCheckMutation.isPending ? 'Submitting...' : 'Submit Check'}
          </Button>
        </GlassCard>
      </div>

      {/* Failure Notes Dialog */}
      <Dialog open={showFailureDialog} onOpenChange={setShowFailureDialog}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-400" />
              Item Failure Details
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-slate-300 mb-2">
                Item: <span className="text-white font-semibold">{checkItems.find(i => i.id === failedItemId)?.label}</span>
              </p>
            </div>
            <div>
              <label className="text-sm text-slate-300 block mb-2">Failure Reason</label>
              <Textarea
                value={failureNotes}
                onChange={(e) => setFailureNotes(e.target.value)}
                placeholder="Describe what failed and why..."
                className="bg-slate-800/50 border-slate-700/50"
                rows={4}
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => setShowFailureDialog(false)}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleFailureSubmit}
                className="flex-1 bg-red-600 hover:bg-red-700"
              >
                Confirm Failure
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}