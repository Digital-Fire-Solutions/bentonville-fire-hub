import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar, Zap, AlertTriangle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import GlassCard from '../ui/GlassCard';

export default function RotationGenerator({ stations }) {
  const [form, setForm] = useState({
    start_date: '',
    end_date: '',
    anchor_date: '2025-12-10',
    anchor_shift: 'C',
    shift_start_time: '07:00',
    shift_end_time: '07:00',
  });
  const [preview, setPreview] = useState(null);

  const previewMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke('generateRotation', { ...data, dry_run: true }),
    onSuccess: (res) => {
      setPreview(res.data);
      toast.success(`Dry run: ${res.data.count} shifts would be created`);
    },
    onError: (e) => toast.error(e?.response?.data?.error || 'Preview failed'),
  });

  const generateMutation = useMutation({
    mutationFn: (data) => base44.functions.invoke('generateRotation', { ...data, dry_run: false }),
    onSuccess: (res) => {
      toast.success(`${res.data.created} shifts created`);
      setPreview(null);
    },
    onError: (e) => toast.error(e?.response?.data?.error || 'Generation failed'),
  });

  const canSubmit = form.start_date && form.end_date;

  return (
    <div className="space-y-4">
      <GlassCard className="p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-indigo-500/20 flex items-center justify-center">
            <Calendar className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h3 className="text-white font-semibold text-sm">Rotation Calendar Generator</h3>
            <p className="text-slate-400 text-xs">Auto-generate 48/96 platoon shifts for all assigned personnel</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Start Date</Label>
            <Input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">End Date</Label>
            <Input type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Anchor Date</Label>
            <Input type="date" value={form.anchor_date} onChange={e => setForm({ ...form, anchor_date: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Anchor Shift</Label>
            <Select value={form.anchor_shift} onValueChange={v => setForm({ ...form, anchor_shift: v })}>
              <SelectTrigger className="bg-slate-800/50 border-slate-700/50 text-xs h-9 text-white"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                <SelectItem value="A">A-Shift</SelectItem>
                <SelectItem value="B">B-Shift</SelectItem>
                <SelectItem value="C">C-Shift</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">Start Time</Label>
            <Input type="time" value={form.shift_start_time} onChange={e => setForm({ ...form, shift_start_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-300">End Time</Label>
            <Input type="time" value={form.shift_end_time} onChange={e => setForm({ ...form, shift_end_time: e.target.value })} className="bg-slate-800/50 border-slate-700/50 text-xs h-9" />
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <Button
            size="sm"
            variant="outline"
            onClick={() => previewMutation.mutate(form)}
            disabled={!canSubmit || previewMutation.isPending}
            className="border-indigo-500/50 text-indigo-300 hover:bg-indigo-500/10 text-xs"
          >
            <Zap className="w-3.5 h-3.5 mr-1.5" />
            {previewMutation.isPending ? 'Previewing...' : 'Dry Run Preview'}
          </Button>
          <Button
            size="sm"
            onClick={() => generateMutation.mutate(form)}
            disabled={!canSubmit || generateMutation.isPending}
            className="bg-gradient-to-r from-indigo-500 to-purple-600 text-xs"
          >
            <Calendar className="w-3.5 h-3.5 mr-1.5" />
            {generateMutation.isPending ? 'Generating...' : 'Generate Shifts'}
          </Button>
        </div>
      </GlassCard>

      {preview && (
        <GlassCard className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span className="text-white text-sm font-medium">Dry Run Results</span>
          </div>
          <p className="text-slate-300 text-xs mb-2">
            <span className="font-bold text-indigo-300">{preview.count}</span> shifts would be created across {stations?.length || 0} stations.
          </p>
          <p className="text-slate-500 text-xs mb-3">Pattern: {preview.pattern?.join(' → ')}</p>
          {preview.sample?.length > 0 && (
            <div className="space-y-1">
              <p className="text-slate-400 text-xs font-medium mb-1">Sample (first 10):</p>
              {preview.sample.map((s, i) => (
                <div key={i} className="text-xs text-slate-400 flex justify-between">
                  <span>{s.employee_name}</span>
                  <span className="text-slate-500">{s.shift_type} • {s.start_date}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
            <p className="text-amber-300 text-xs">Existing shifts in the date range are skipped — no duplicates will be created.</p>
          </div>
        </GlassCard>
      )}
    </div>
  );
}