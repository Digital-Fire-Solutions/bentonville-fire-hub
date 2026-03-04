import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, Trash2, Plus } from 'lucide-react';
import { formatDistanceToNow, subHours } from 'date-fns';

const STATUS_CFG = {
  normal: { label: 'Normal', dot: 'bg-emerald-400', text: 'text-emerald-400', ring: 'ring-emerald-500/40', pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  delay:  { label: 'Delay',  dot: 'bg-amber-400',   text: 'text-amber-400',   ring: 'ring-amber-400/40',   pill: 'bg-amber-500/15  text-amber-300  border-amber-500/30'  },
  divert: { label: 'Divert', dot: 'bg-red-500',      text: 'text-red-400',     ring: 'ring-red-500/40',     pill: 'bg-red-500/15    text-red-300    border-red-500/30'    },
};

function StatusChangeForm({ hospital, onSave, onCancel }) {
  const [status, setStatus] = useState(hospital.status);
  const [note, setNote] = useState('');

  return (
    <div className="bg-slate-800/60 rounded-2xl p-4 mt-2">
      <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide mb-3">Update: {hospital.abbreviation || hospital.name}</p>
      <div className="grid grid-cols-3 gap-2 mb-3">
        {[
          { v: 'normal', label: 'Normal', on: 'bg-emerald-500 text-white border-emerald-400', off: 'bg-slate-700 text-slate-400 border-slate-600' },
          { v: 'delay',  label: 'Delay',  on: 'bg-amber-400 text-black border-amber-300',    off: 'bg-slate-700 text-slate-400 border-slate-600' },
          { v: 'divert', label: 'Divert', on: 'bg-red-500 text-white border-red-400',         off: 'bg-slate-700 text-slate-400 border-slate-600' },
        ].map(opt => (
          <button key={opt.v} onClick={() => setStatus(opt.v)}
            className={`py-3 rounded-xl text-xs font-black uppercase border transition-all active:scale-95 ${status === opt.v ? opt.on : opt.off}`}>
            {opt.label}
          </button>
        ))}
      </div>
      <input
        value={note}
        onChange={e => setNote(e.target.value)}
        placeholder="Note (optional)..."
        className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 mb-3"
      />
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 py-2.5 rounded-xl bg-slate-700 text-slate-300 text-sm font-semibold">Cancel</button>
        <button onClick={() => onSave(status, note)} className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold">Save</button>
      </div>
    </div>
  );
}

function HospitalRow({ hospital, onUpdate, isAdmin, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const cfg = STATUS_CFG[hospital.status] || STATUS_CFG.normal;
  const cutoff = subHours(new Date(), 24).toISOString();

  const { data: rawLogs = [] } = useQuery({
    queryKey: ['hospital-log', hospital.id],
    queryFn: () => base44.entities.HospitalStatusLog.filter({ hospital_id: hospital.id }, '-created_date', 20),
    enabled: showLogs,
  });
  const logs = rawLogs.filter(l => l.created_date >= cutoff);

  return (
    <div className="py-2">
      <div className="flex items-center gap-2.5">
        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ring-2 ring-offset-1 ring-offset-slate-900 ${cfg.dot} ${cfg.ring}`} />
        <span className="text-white/90 text-sm font-semibold flex-1 truncate">{hospital.name}</span>
        <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-lg border ${cfg.pill}`}>{cfg.label}</span>
        <button
          onClick={() => setEditing(e => !e)}
          className="text-[10px] font-bold uppercase px-2 py-1 rounded-lg bg-slate-700/80 text-slate-400 hover:text-white hover:bg-slate-600 transition-colors"
        >Edit</button>
        <button onClick={() => setShowLogs(l => !l)} className={`p-1 rounded transition-colors ${showLogs ? 'text-blue-400' : 'text-slate-600 hover:text-slate-400'}`}>
          <Clock className="w-3.5 h-3.5" />
        </button>
        {isAdmin && (
          <button onClick={() => onDelete(hospital.id)} className="p-1 text-slate-700 hover:text-red-400 transition-colors">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {hospital.status_note && !editing && (
        <p className="ml-5 mt-0.5 text-xs text-slate-500 italic leading-snug truncate">"{hospital.status_note}"</p>
      )}

      <AnimatePresence>
        {editing && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <StatusChangeForm
              hospital={hospital}
              onSave={(s, n) => { onUpdate(hospital, s, n); setEditing(false); }}
              onCancel={() => setEditing(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLogs && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="ml-5 mt-1 pl-3 border-l border-white/8 space-y-1 pb-1">
              {logs.length === 0 && <p className="text-slate-600 text-xs py-1">No changes in last 24h</p>}
              {logs.map(log => {
                const from = STATUS_CFG[log.old_status];
                const to = STATUS_CFG[log.new_status];
                return (
                  <div key={log.id} className="text-xs">
                    <div className="flex items-center gap-1.5">
                      {from && <span className={`${from.text} font-semibold`}>{from.label}</span>}
                      <span className="text-slate-600">→</span>
                      <span className={`${to?.text} font-semibold`}>{to?.label}</span>
                      <span className="text-slate-500 ml-auto">{log.changed_by_name}</span>
                      <span className="text-slate-600 flex-shrink-0">{formatDistanceToNow(new Date(log.created_date), { addSuffix: true })}</span>
                    </div>
                    {log.note && <p className="text-slate-600 italic mt-0.5 ml-3">"{log.note}"</p>}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ERStatusModal({ onClose, hospitals, isAdmin, currentUser, onUpdate, onAdd, onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState('');
  const [addAbbr, setAddAbbr] = useState('');

  return (
    <div className="fixed inset-0 z-[99998] flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 20 }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className="relative bg-slate-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div>
            <h3 className="text-white font-bold text-lg">ER Status</h3>
            <p className="text-slate-500 text-xs mt-0.5">{hospitals.length} facilities</p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button onClick={() => setShowAdd(a => !a)} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors text-slate-400 hover:text-emerald-400">
                <Plus className="w-4 h-4" />
              </button>
            )}
            <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto max-h-[60vh] px-5 pb-4">
          {showAdd && (
            <div className="bg-slate-800/60 rounded-2xl p-3 mt-3 space-y-2">
              <input value={addName} onChange={e => setAddName(e.target.value)} placeholder="Hospital name..." className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500" />
              <input value={addAbbr} onChange={e => setAddAbbr(e.target.value)} placeholder="Abbreviation (e.g. NMC)..." className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500" />
              <button onClick={() => { onAdd(addName, addAbbr); setShowAdd(false); setAddName(''); setAddAbbr(''); }} disabled={!addName} className="w-full bg-emerald-600 disabled:opacity-40 text-white font-bold text-sm py-2 rounded-xl">Add Hospital</button>
            </div>
          )}

          {hospitals.length === 0 && (
            <p className="text-slate-500 text-sm text-center py-6">{isAdmin ? 'No hospitals yet. Tap + to add.' : 'No hospitals configured.'}</p>
          )}

          <div className="divide-y divide-white/5 mt-2">
            {hospitals.map(h => (
              <HospitalRow
                key={h.id}
                hospital={h}
                onUpdate={onUpdate}
                isAdmin={isAdmin}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function ERStatusBadge({ isAdmin, currentUser }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: hospitals = [] } = useQuery({
    queryKey: ['hospitals'],
    queryFn: () => base44.entities.Hospital.filter({ is_active: true }, 'order', 50),
    refetchInterval: 60000, staleTime: 30000,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ hospital, newStatus, note }) => {
      await base44.entities.HospitalStatusLog.create({
        hospital_id: hospital.id, hospital_name: hospital.name,
        old_status: hospital.status, new_status: newStatus, note: note || '',
        changed_by_name: currentUser?.full_name || currentUser?.email || 'Unknown',
        changed_by_email: currentUser?.email || '',
      });
      return base44.entities.Hospital.update(hospital.id, {
        status: newStatus, status_note: note || '',
        status_updated_by: currentUser?.full_name || currentUser?.email || 'Unknown',
        status_updated_by_email: currentUser?.email || '',
        status_updated_at: new Date().toISOString(),
      });
    },
    onSuccess: () => { queryClient.invalidateQueries(['hospitals']); queryClient.invalidateQueries(['hospital-log']); },
  });

  const addMutation = useMutation({
    mutationFn: ({ name, abbr }) => base44.entities.Hospital.create({ name, abbreviation: abbr, status: 'normal', is_active: true, order: hospitals.length }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Hospital.update(id, { is_active: false }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const hasDivert = hospitals.some(h => h.status === 'divert');
  const hasDelay = hospitals.some(h => h.status === 'delay');

  // Hospital emoji color: red if any divert, amber if any delay, green otherwise
  const emojiStyle = hasDivert
    ? 'filter-red'
    : hasDelay
    ? 'filter-amber'
    : '';

  const badgeBg = hasDivert
    ? 'border-red-500/40 bg-red-500/10'
    : hasDelay
    ? 'border-amber-400/40 bg-amber-400/10'
    : 'border-white/10 bg-slate-900/80';

  return (
    <>
      <motion.button
        whileTap={{ scale: 0.88 }}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        className={`absolute top-2.5 right-2.5 z-20 flex items-center gap-1 backdrop-blur-sm border rounded-xl px-2 py-1.5 shadow-lg transition-colors ${badgeBg}`}
      >
        <span
          className="text-sm leading-none"
          style={{
            filter: hasDivert
              ? 'sepia(1) saturate(5) hue-rotate(320deg)'
              : hasDelay
              ? 'sepia(1) saturate(5) hue-rotate(10deg)'
              : 'none',
          }}
        >
          🏥
        </span>
        {(hasDivert || hasDelay) && (
          <span className={`text-[11px] font-bold leading-none ${hasDivert ? 'text-red-300' : 'text-amber-300'}`}>
            {hasDivert ? 'DIVERT' : 'DELAY'}
          </span>
        )}
      </motion.button>

      {open && createPortal(
        <AnimatePresence>
          <ERStatusModal
            onClose={() => setOpen(false)}
            hospitals={hospitals}
            isAdmin={isAdmin}
            currentUser={currentUser}
            onUpdate={(hosp, s, n) => updateMutation.mutate({ hospital: hosp, newStatus: s, note: n })}
            onAdd={(name, abbr) => addMutation.mutate({ name, abbr })}
            onDelete={(id) => deleteMutation.mutate(id)}
          />
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}