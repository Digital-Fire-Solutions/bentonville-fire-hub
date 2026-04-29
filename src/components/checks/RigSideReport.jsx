import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  AlertTriangle, Info, Zap, CheckCircle2, Clock, MessageSquare,
  Plus, ChevronDown, ChevronRight, Send, Pencil, Save, X, Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';

const PRIORITY_CONFIG = {
  info: {
    label: 'Info / FYI',
    icon: Info,
    color: 'text-sky-400',
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/30',
    badge: 'bg-sky-500/20 text-sky-300',
    dot: 'bg-sky-400',
  },
  caution: {
    label: 'Caution',
    icon: AlertTriangle,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    badge: 'bg-amber-500/20 text-amber-300',
    dot: 'bg-amber-400',
  },
  critical: {
    label: 'Critical',
    icon: Zap,
    color: 'text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    badge: 'bg-red-500/20 text-red-300',
    dot: 'bg-red-400',
  },
};

const STATUS_CONFIG = {
  open: { label: 'Open', color: 'text-red-400', bg: 'bg-red-500/15' },
  in_progress: { label: 'In Progress', color: 'text-amber-400', bg: 'bg-amber-500/15' },
  resolved: { label: 'Resolved', color: 'text-green-400', bg: 'bg-green-500/15' },
};

// ─── Alert Card ───────────────────────────────────────────────────────────────
function AlertCard({ alert, currentUser, onUpdate, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: alert.title, description: alert.description || '', priority: alert.priority });
  const queryClient = useQueryClient();
  const cfg = PRIORITY_CONFIG[alert.priority] || PRIORITY_CONFIG.info;
  const Icon = cfg.icon;

  const updateAlert = async (data) => {
    await base44.entities.HandoffAlert.update(alert.id, data);
    queryClient.invalidateQueries({ queryKey: ['handoff-alerts', alert.station_id] });
    onUpdate?.();
  };

  const addComment = async () => {
    if (!commentText.trim()) return;
    setSubmitting(true);
    const newComment = {
      author_name: currentUser?.full_name || currentUser?.email,
      author_email: currentUser?.email,
      text: commentText.trim(),
      timestamp: new Date().toISOString(),
    };
    const comments = [...(alert.comments || []), newComment];
    await updateAlert({ comments });
    setCommentText('');
    setSubmitting(false);
    toast.success('Comment added');
  };

  const resolve = async () => {
    await updateAlert({
      status: 'resolved',
      resolved_by: currentUser?.full_name || currentUser?.email,
      resolved_date: new Date().toISOString(),
    });
    toast.success('Alert resolved');
  };

  const setStatus = async (status) => {
    await updateAlert({ status });
  };

  const saveEdit = async () => {
    await updateAlert(editForm);
    setEditing(false);
    toast.success('Alert updated');
  };

  return (
    <div className={`rounded-xl border ${cfg.border} ${cfg.bg} overflow-hidden`}>
      {/* Header */}
      <button className="w-full flex items-start gap-3 p-4 text-left" onClick={() => !editing && setExpanded(e => !e)}>
        <div className={`mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg ${cfg.bg} flex items-center justify-center border ${cfg.border}`}>
          <Icon className={`w-4 h-4 ${cfg.color}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cfg.badge}`}>{cfg.label}</span>
            {alert.apparatus_name && (
              <span className="text-xs bg-slate-700/60 text-slate-300 px-2 py-0.5 rounded-full">{alert.apparatus_name}</span>
            )}
            {alert.source === 'apparatus_check' && (
              <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full">Auto-generated</span>
            )}
            <span className={`text-xs ml-auto px-2 py-0.5 rounded-full font-semibold ${STATUS_CONFIG[alert.status]?.bg || ''} ${STATUS_CONFIG[alert.status]?.color || ''}`}>
              {STATUS_CONFIG[alert.status]?.label || alert.status}
            </span>
          </div>
          <p className="text-white font-semibold text-sm mt-1">{alert.title}</p>
          {alert.description && <p className="text-slate-400 text-xs mt-0.5 line-clamp-1">{alert.description}</p>}
          <p className="text-slate-500 text-xs mt-1">{alert.created_by_name} · {alert.shift_date}</p>
        </div>
        <div className="flex-shrink-0">
          {expanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-slate-700/40 pt-3">

          {/* Edit form */}
          {editing ? (
            <div className="space-y-2">
              <select
                value={editForm.priority}
                onChange={e => setEditForm(p => ({ ...p, priority: e.target.value }))}
                className="bg-slate-700 border border-slate-600 text-white rounded-md px-3 h-8 text-xs w-full"
              >
                <option value="info">Info / FYI</option>
                <option value="caution">Caution</option>
                <option value="critical">Critical</option>
              </select>
              <input
                value={editForm.title}
                onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-3 h-8 text-sm"
              />
              <textarea
                value={editForm.description}
                onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))}
                rows={2}
                className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-3 py-1.5 text-sm resize-none"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={saveEdit} className="bg-emerald-600 hover:bg-emerald-700 h-7 text-xs">
                  <Save className="w-3 h-3 mr-1" /> Save
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(false)} className="h-7 text-slate-400 text-xs">Cancel</Button>
              </div>
            </div>
          ) : (
            alert.description && <p className="text-slate-300 text-sm">{alert.description}</p>
          )}

          {/* Action buttons */}
          {!editing && (
          <div className="flex gap-2 flex-wrap">
            {alert.status !== 'resolved' && (
              <>
                <button
                  onClick={() => setStatus('in_progress')}
                  className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 transition-colors"
                >
                  Mark In Progress
                </button>
                <button
                  onClick={resolve}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-green-500/20 text-green-300 border border-green-500/30 hover:bg-green-500/30 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                </button>
              </>
            )}
            {alert.status === 'resolved' && (
              <button
                onClick={() => setStatus('open')}
                className="text-xs px-3 py-1.5 rounded-lg bg-slate-700/50 text-slate-400 border border-slate-600/50 hover:bg-slate-700 transition-colors"
              >
                Re-open
              </button>
            )}
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-slate-700/50 text-slate-400 border border-slate-600/50 hover:bg-slate-700 transition-colors ml-auto"
            >
              <Pencil className="w-3 h-3" /> Edit
            </button>
            <button
              onClick={() => onDelete?.(alert.id)}
              className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
          )}

          {alert.resolved_by && (
            <p className="text-xs text-green-400">✓ Resolved by {alert.resolved_by} · {alert.resolved_date ? format(new Date(alert.resolved_date), 'MMM d, h:mm a') : ''}</p>
          )}

          {/* Comments */}
          {(alert.comments || []).length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-slate-500 uppercase tracking-widest">Comments</p>
              {alert.comments.map((c, i) => (
                <div key={i} className="bg-slate-800/60 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-slate-300">{c.author_name}</span>
                    <span className="text-xs text-slate-500">{c.timestamp ? format(new Date(c.timestamp), 'MMM d, h:mm a') : ''}</span>
                  </div>
                  <p className="text-sm text-slate-200">{c.text}</p>
                </div>
              ))}
            </div>
          )}

          {/* Add comment */}
          <div className="flex gap-2">
            <Input
              placeholder="Add a comment..."
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && addComment()}
              className="bg-slate-800/60 border-slate-700 text-white text-sm h-9 flex-1"
            />
            <Button
              size="sm"
              onClick={addComment}
              disabled={submitting || !commentText.trim()}
              className="bg-blue-600 hover:bg-blue-700 h-9"
            >
              <Send className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── New Alert Form ────────────────────────────────────────────────────────────
function NewAlertForm({ stationId, stationApparatus, currentUser, onDone }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ title: '', description: '', priority: 'caution', apparatus_name: '' });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!form.title.trim()) return;
    setSaving(true);
    await base44.entities.HandoffAlert.create({
      ...form,
      station_id: stationId,
      status: 'open',
      source: 'manual',
      created_by_name: currentUser?.full_name || currentUser?.email,
      shift_date: format(new Date(), 'yyyy-MM-dd'),
      comments: [],
    });
    queryClient.invalidateQueries({ queryKey: ['handoff-alerts', stationId] });
    toast.success('Alert created');
    onDone();
    setSaving(false);
  };

  return (
    <GlassCard className="p-4 border border-blue-500/30 space-y-3">
      <p className="text-blue-300 text-sm font-semibold">New Alert</p>
      <div className="grid grid-cols-2 gap-2">
        <select
          value={form.priority}
          onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}
          className="bg-slate-700 border border-slate-600 text-white rounded-md px-3 h-9 text-sm col-span-1"
        >
          <option value="info">Info / FYI</option>
          <option value="caution">Caution</option>
          <option value="critical">Critical</option>
        </select>
        <select
          value={form.apparatus_name}
          onChange={e => setForm(p => ({ ...p, apparatus_name: e.target.value }))}
          className="bg-slate-700 border border-slate-600 text-white rounded-md px-3 h-9 text-sm col-span-1"
        >
          <option value="">No specific apparatus</option>
          {stationApparatus.map(a => <option key={a.id} value={a.name}>{a.name}</option>)}
        </select>
      </div>
      <Input
        placeholder="Alert title (e.g. E1 low oil pressure)"
        value={form.title}
        onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
        className="bg-slate-700 border-slate-600 text-white text-sm h-9"
      />
      <textarea
        placeholder="Additional details (optional)..."
        value={form.description}
        onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
        rows={3}
        className="w-full bg-slate-700 border border-slate-600 text-white rounded-md px-3 py-2 text-sm resize-none"
      />
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={saving || !form.title.trim()} className="bg-blue-600 hover:bg-blue-700 h-8">
          {saving ? 'Saving...' : 'Create Alert'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone} className="h-8 text-slate-400">Cancel</Button>
      </div>
    </GlassCard>
  );
}

// ─── Shift Notes Editor ────────────────────────────────────────────────────────
function ShiftNotesEditor({ stationId, currentUser }) {
  const queryClient = useQueryClient();
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: report } = useQuery({
    queryKey: ['rig-report', stationId, today],
    queryFn: async () => {
      const results = await base44.entities.RigSideReport.filter({ station_id: stationId, shift_date: today });
      return results[0] || null;
    },
  });

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ notes: '', equipment_used: '', upcoming_items: '' });
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (report) setForm({ notes: report.notes || '', equipment_used: report.equipment_used || '', upcoming_items: report.upcoming_items || '' });
  }, [report?.id]);

  const save = async () => {
    setSaving(true);
    const data = {
      ...form,
      station_id: stationId,
      shift_date: today,
      author_name: currentUser?.full_name || currentUser?.email,
      author_email: currentUser?.email,
    };
    if (report?.id) {
      await base44.entities.RigSideReport.update(report.id, data);
    } else {
      await base44.entities.RigSideReport.create(data);
    }
    queryClient.invalidateQueries({ queryKey: ['rig-report', stationId, today] });
    toast.success('Shift notes saved');
    setEditing(false);
    setSaving(false);
  };

  const fields = [
    { key: 'notes', label: 'General Handoff Notes', placeholder: "What happened this shift? Incidents, run volume, anything oncoming crew needs to know..." },
    { key: 'equipment_used', label: 'Equipment Used / Needs Restock', placeholder: "List any equipment used, supplies depleted, gear that needs attention..." },
    { key: 'upcoming_items', label: 'Upcoming Items', placeholder: "Inspections due, training scheduled, pending issues, appointments..." },
  ];

  return (
    <GlassCard className="p-4 border border-slate-700/50 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-white font-semibold">Shift Notes</h3>
          <p className="text-slate-500 text-xs">{format(new Date(), 'EEEE, MMMM d')} · {report ? `Last edited by ${report.author_name}` : 'No notes yet'}</p>
        </div>
        {!editing && (
          <button onClick={() => setEditing(true)} className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 px-3 py-1.5 rounded-lg hover:bg-blue-500/10 border border-blue-500/20 transition-colors">
            <Pencil className="w-3.5 h-3.5" />
            {report ? 'Edit' : 'Add Notes'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          {fields.map(f => (
            <div key={f.key}>
              <label className="text-xs text-slate-400 uppercase tracking-widest mb-1 block">{f.label}</label>
              <textarea
                value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                rows={3}
                className="w-full bg-slate-800/60 border border-slate-700 text-white rounded-md px-3 py-2 text-sm resize-none placeholder:text-slate-600"
              />
            </div>
          ))}
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700 h-8">
              <Save className="w-3.5 h-3.5 mr-1" />{saving ? 'Saving...' : 'Save Notes'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)} className="h-8 text-slate-400">
              <X className="w-3.5 h-3.5 mr-1" />Cancel
            </Button>
          </div>
        </div>
      ) : report ? (
        <div className="space-y-3">
          {fields.map(f => report[f.key] ? (
            <div key={f.key}>
              <p className="text-xs text-slate-500 uppercase tracking-widest mb-1">{f.label}</p>
              <p className="text-slate-300 text-sm whitespace-pre-wrap">{report[f.key]}</p>
            </div>
          ) : null)}
        </div>
      ) : (
        <p className="text-slate-500 text-sm">No shift notes yet for today. Add notes to hand off to the oncoming crew.</p>
      )}
    </GlassCard>
  );
}

// ─── Main RigSideReport Page ───────────────────────────────────────────────────
export default function RigSideReport({ station, stationApparatus, currentUser }) {
  const queryClient = useQueryClient();
  const [showNewAlert, setShowNewAlert] = useState(false);
  const [filterStatus, setFilterStatus] = useState('open');

  const handleDeleteAlert = async (alertId) => {
    if (!window.confirm('Delete this alert?')) return;
    await base44.entities.HandoffAlert.delete(alertId);
    queryClient.invalidateQueries({ queryKey: ['handoff-alerts', station.id] });
    toast.success('Alert deleted');
  };

  const { data: alerts = [] } = useQuery({
    queryKey: ['handoff-alerts', station.id],
    queryFn: () => base44.entities.HandoffAlert.filter({ station_id: station.id }, '-created_date'),
    refetchInterval: 60 * 1000,
  });

  const filteredAlerts = filterStatus === 'all'
    ? alerts
    : alerts.filter(a => a.status === filterStatus);

  const openCount = alerts.filter(a => a.status === 'open').length;
  const criticalCount = alerts.filter(a => a.priority === 'critical' && a.status !== 'resolved').length;

  return (
    <div className="space-y-5">
      {/* Header summary */}
      <GlassCard className="p-4 border-slate-700/50 bg-gradient-to-br from-slate-800/40 to-slate-900/40">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-white font-bold text-lg">Rig Side Report</h2>
            <p className="text-slate-400 text-xs">{station.name} · Shift Handoff Journal</p>
          </div>
          <div className="flex items-center gap-3">
            {criticalCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/30">
                <Zap className="w-4 h-4 text-red-400" />
                <span className="text-red-300 text-sm font-bold">{criticalCount} Critical</span>
              </div>
            )}
            {openCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30">
                <Clock className="w-4 h-4 text-amber-400" />
                <span className="text-amber-300 text-sm font-bold">{openCount} Open</span>
              </div>
            )}
          </div>
        </div>
      </GlassCard>

      {/* Shift notes */}
      <ShiftNotesEditor stationId={station.id} currentUser={currentUser} />

      {/* Alerts section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-white font-semibold">Alerts & Issues</h3>
          <div className="flex items-center gap-2">
            {/* Filter */}
            <div className="flex rounded-lg overflow-hidden border border-slate-700/50">
              {['open', 'all', 'resolved'].map(s => (
                <button
                  key={s}
                  onClick={() => setFilterStatus(s)}
                  className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    filterStatus === s ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {s === 'open' ? `Open (${openCount})` : s === 'all' ? 'All' : 'Resolved'}
                </button>
              ))}
            </div>
            {!showNewAlert && (
              <Button size="sm" onClick={() => setShowNewAlert(true)} className="bg-blue-600 hover:bg-blue-700 h-8 text-xs">
                <Plus className="w-3.5 h-3.5 mr-1" /> New Alert
              </Button>
            )}
          </div>
        </div>

        {showNewAlert && (
          <NewAlertForm
            stationId={station.id}
            stationApparatus={stationApparatus}
            currentUser={currentUser}
            onDone={() => setShowNewAlert(false)}
          />
        )}

        {filteredAlerts.length === 0 ? (
          <GlassCard className="p-6 text-center">
            <p className="text-slate-400 text-sm">{filterStatus === 'open' ? 'No open alerts. All clear! ✓' : 'No alerts found.'}</p>
          </GlassCard>
        ) : (
          <div className="space-y-3">
            {filteredAlerts.map(alert => (
              <AlertCard key={alert.id} alert={alert} currentUser={currentUser} onUpdate={() => queryClient.invalidateQueries({ queryKey: ['handoff-alerts', station.id] })} onDelete={handleDeleteAlert} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}