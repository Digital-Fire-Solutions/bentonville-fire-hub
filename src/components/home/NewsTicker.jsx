import React, { useRef, useLayoutEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Megaphone, Plus, Pencil, Trash2, X, Check } from 'lucide-react';
import QuickLinksMenu from './QuickLinksMenu';
import ERStatusInline from './ERStatusInline';

const PRIORITY_CONFIG = {
  urgent:    { label: 'URGENT',    bar: 'bg-red-600',    text: 'text-red-400',    dot: 'bg-red-500',    badge: 'bg-red-600 text-white',      left: 'bg-red-700' },
  important: { label: 'ALERT',     bar: 'bg-amber-500',  text: 'text-amber-400',  dot: 'bg-amber-400',  badge: 'bg-amber-500 text-black',     left: 'bg-amber-600' },
  normal:    { label: 'BULLETIN',  bar: 'bg-blue-600',   text: 'text-blue-400',   dot: 'bg-blue-400',   badge: 'bg-blue-600 text-white',      left: 'bg-blue-700' },
};


function BulletinAdminModal({ isOpen, onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ title: '', message: '', priority: 'normal', is_active: true });
  const [editing, setEditing] = useState(null);

  const { data: bulletins = [] } = useQuery({
    queryKey: ['bulletins-admin'],
    queryFn: () => base44.entities.Bulletin.list('-created_date', 50),
    enabled: isOpen,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Bulletin.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['bulletins-admin']);
      queryClient.invalidateQueries(['bulletins-ticker']);
      setForm({ title: '', message: '', priority: 'normal', is_active: true });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Bulletin.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['bulletins-admin']);
      queryClient.invalidateQueries(['bulletins-ticker']);
      setEditing(null);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Bulletin.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['bulletins-admin']);
      queryClient.invalidateQueries(['bulletins-ticker']);
    }
  });

  if (!isOpen) return null;

  const startEdit = (b) => setEditing({ ...b });

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-slate-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-amber-400" />
            <h2 className="text-white font-bold text-base">Manage Bulletins</h2>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Add new */}
          <div className="bg-slate-800/60 rounded-xl p-4 space-y-3">
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">New Bulletin</p>
            <input
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Title / headline..."
              className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
            />
            <textarea
              value={form.message}
              onChange={e => setForm({ ...form, message: e.target.value })}
              placeholder="Message body (optional)..."
              rows={2}
              className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500 resize-none"
            />
            <div className="flex gap-2">
              {['normal', 'important', 'urgent'].map(p => (
                <button
                  key={p}
                  onClick={() => setForm({ ...form, priority: p })}
                  className={`flex-1 text-xs font-bold uppercase py-1.5 rounded-lg border transition-all capitalize ${form.priority === p
                    ? p === 'urgent' ? 'bg-red-600 border-red-500 text-white'
                      : p === 'important' ? 'bg-amber-500 border-amber-400 text-black'
                      : 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-700 border-slate-600 text-slate-400 hover:text-white'
                  }`}
                >{p}</button>
              ))}
            </div>
            <button
              onClick={() => createMutation.mutate(form)}
              disabled={!form.title || createMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm py-2 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" /> Post Bulletin
            </button>
          </div>

          {/* Existing bulletins */}
          <div className="space-y-2">
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider px-1">Existing Bulletins</p>
            {bulletins.length === 0 && <p className="text-slate-500 text-sm text-center py-4">No bulletins yet</p>}
            {bulletins.map(b => {
              const isEditing = editing?.id === b.id;
              const cfg = PRIORITY_CONFIG[b.priority] || PRIORITY_CONFIG.normal;
              return (
                <div key={b.id} className={`rounded-xl border p-3 ${b.is_active ? 'border-white/10 bg-slate-800/40' : 'border-white/5 bg-slate-900/40 opacity-60'}`}>
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        value={editing.title}
                        onChange={e => setEditing({ ...editing, title: e.target.value })}
                        className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500"
                      />
                      <textarea
                        value={editing.message}
                        onChange={e => setEditing({ ...editing, message: e.target.value })}
                        rows={2}
                        className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500 resize-none"
                      />
                      <div className="flex gap-2">
                        {['normal', 'important', 'urgent'].map(p => (
                          <button
                            key={p}
                            onClick={() => setEditing({ ...editing, priority: p })}
                            className={`flex-1 text-xs font-bold uppercase py-1 rounded-lg border transition-all capitalize ${editing.priority === p
                              ? p === 'urgent' ? 'bg-red-600 border-red-500 text-white'
                                : p === 'important' ? 'bg-amber-500 border-amber-400 text-black'
                                : 'bg-blue-600 border-blue-500 text-white'
                              : 'bg-slate-700 border-slate-600 text-slate-400'
                            }`}
                          >{p}</button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => updateMutation.mutate({ id: editing.id, data: { title: editing.title, message: editing.message, priority: editing.priority, is_active: editing.is_active } })}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-1.5 rounded-lg transition-colors flex items-center justify-center gap-1"
                        ><Check className="w-3 h-3" /> Save</button>
                        <button onClick={() => setEditing(null)} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs rounded-lg transition-colors">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <span className={`mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${cfg.badge}`}>{cfg.label}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-semibold truncate">{b.title}</p>
                        {b.message && <p className="text-slate-400 text-xs mt-0.5 line-clamp-1">{b.message}</p>}
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => updateMutation.mutate({ id: b.id, data: { is_active: !b.is_active } })}
                          className={`text-xs px-2 py-1 rounded-lg transition-colors ${b.is_active ? 'bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30' : 'bg-slate-700 text-slate-500 hover:text-white'}`}
                        >{b.is_active ? 'Active' : 'Off'}</button>
                        <button onClick={() => startEdit(b)} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-slate-500 hover:text-blue-400">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => deleteMutation.mutate(b.id)} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-slate-500 hover:text-red-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewsTicker({ isAdmin = false, userIsAdmin = false }) {
  const tickerRef = useRef(null);
  const copyRef = useRef(null);
  const [fit, setFit] = useState({ signature: '', copyWidth: 0, barWidth: 0 });
  const [showAdmin, setShowAdmin] = useState(false);

  const { data: bulletins = [], isPending: bulletinsLoading } = useQuery({
    queryKey: ['bulletins-ticker'],
    queryFn: () => base44.entities.Bulletin.filter({ is_active: true }),
    refetchInterval: 10 * 60 * 1000,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const today = new Date().toISOString().slice(0, 10);
  const { data: dailyNotes = [], isPending: notesLoading } = useQuery({
    queryKey: ['daily-notes-ticker', today],
    queryFn: () => base44.entities.DailyNote.filter({ date: today }),
    refetchInterval: 10 * 60 * 1000,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const sorted = [...bulletins].sort((a, b) => {
    const order = { urgent: 0, important: 1, normal: 2 };
    return (order[a.priority] ?? 2) - (order[b.priority] ?? 2);
  });

  // One pass of the messages is repeated until it covers the whole bar, then the strip
  // slides exactly one pass and wraps in sync — so the text never runs out mid-scroll.
  const signature = [
    ...sorted.map(b => `${b.id}:${b.title}:${b.message || ''}`),
    ...dailyNotes.map(n => `${n.id}:${n.content}`),
  ].join('|');

  useLayoutEffect(() => {
    const measure = () => {
      const copyWidth = copyRef.current?.getBoundingClientRect().width || 0;
      const barWidth = tickerRef.current?.clientWidth || 0;
      if (!copyWidth || !barWidth) return;
      setFit(prev => (
        prev.signature === signature && prev.copyWidth === copyWidth && prev.barWidth === barWidth
          ? prev
          : { signature, copyWidth, barWidth }
      ));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [signature]);

  const ready = fit.signature === signature && fit.copyWidth > 0;
  const copyWidth = ready ? fit.copyWidth : 0;
  const copies = ready ? Math.max(2, Math.ceil(fit.barWidth / fit.copyWidth) + 1) : 2;
  const duration = ready ? Math.max(20, copyWidth / 80) : null;

  const highestPriority = sorted[0]?.priority || 'normal';
  const cfg = PRIORITY_CONFIG[highestPriority] || PRIORITY_CONFIG.normal;

  const tickerItems = sorted.map((b, i) => {
    const pcfg = PRIORITY_CONFIG[b.priority] || PRIORITY_CONFIG.normal;
    return (
      <span key={b.id} className="inline-flex items-center gap-2 mx-6">
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded ${pcfg.badge} flex-shrink-0`}>
          <span className={`w-1.5 h-1.5 rounded-full ${pcfg.dot} inline-block`} />
          {pcfg.label}
        </span>
        <span className="text-white/90 text-sm font-medium whitespace-nowrap">{b.title}</span>
        {b.message && b.message !== b.title && (
          <span className="text-slate-400 text-sm whitespace-nowrap">— {b.message}</span>
        )}
        {i < sorted.length - 1 && (
          <span className="text-slate-600 mx-4 text-lg select-none">◆</span>
        )}
      </span>
    );
  });

  const noteItems = dailyNotes.map((note, i) => (
    <span key={`note-${note.id}`} className="inline-flex items-center gap-2 mx-6">
      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-purple-600 text-white flex-shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-purple-300 inline-block" />
        NOTE
      </span>
      <span className="text-white/90 text-sm font-medium whitespace-nowrap">{note.content}</span>
      {i < dailyNotes.length - 1 && (
        <span className="text-slate-600 mx-4 text-lg select-none">◆</span>
      )}
    </span>
  ));

  const allTickerItems = [...tickerItems, ...(tickerItems.length > 0 && noteItems.length > 0 ? [<span key="divider" className="text-slate-600 mx-4 text-lg select-none">◆</span>] : []), ...noteItems];

  return (
    <>
      <div
        className={`sticky z-[9999] flex items-stretch border-b shadow-lg backdrop-blur-xl overflow-visible ${
          highestPriority === 'urgent' ? 'border-red-700/40 bg-slate-950/95' :
          highestPriority === 'important' ? 'border-amber-700/30 bg-slate-950/95' :
          'border-white/10 bg-slate-950/90'
        }`}
        style={{ top: 'var(--header-height, 82px)', height: '40px' }}
      >
        {/* Left admin megaphone (admin only) or spacer */}
        {userIsAdmin && (
          <button
            onClick={() => setShowAdmin(true)}
            className="flex-shrink-0 flex items-center px-3 border-r border-white/10 hover:bg-white/5 transition-colors text-slate-500 hover:text-amber-400"
            title="Manage Bulletins"
          >
            <Megaphone className="w-4 h-4" />
          </button>
        )}

        {/* Scrolling ticker content */}
        <div ref={tickerRef} className="flex-1 relative overflow-hidden flex items-center">
          <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-slate-950 to-transparent z-10 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-slate-950 to-transparent z-10 pointer-events-none" />

          {bulletinsLoading || notesLoading ? null : allTickerItems.length === 0 ? (
            <span className="text-slate-500 text-xs italic px-4">No active bulletins</span>
          ) : (
            <div
              key={signature}
              className="flex items-center whitespace-nowrap w-max flex-shrink-0"
              style={{
                animation: duration ? `ticker-scroll ${duration}s linear infinite` : 'none',
                opacity: duration ? 1 : 0,
                '--ticker-shift': `-${copyWidth}px`,
                willChange: 'transform'
              }}
            >
              {Array.from({ length: copies }).map((_, i) => (
                <div
                  key={i}
                  ref={i === 0 ? copyRef : null}
                  className="flex items-center whitespace-nowrap"
                  aria-hidden={i > 0 ? 'true' : undefined}
                >
                  {allTickerItems}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right side: ER status + quick links */}
        <div className="flex-shrink-0 flex items-center gap-1 pr-2 pl-1 border-l border-white/10">
          <ERStatusInline />

          <QuickLinksMenu compact />
        </div>

        <style>{`
          @keyframes ticker-scroll {
            0%   { transform: translate3d(0, 0, 0); }
            100% { transform: translate3d(var(--ticker-shift), 0, 0); }
          }
        `}</style>
      </div>

      <BulletinAdminModal isOpen={showAdmin} onClose={() => setShowAdmin(false)} />
    </>
  );
}