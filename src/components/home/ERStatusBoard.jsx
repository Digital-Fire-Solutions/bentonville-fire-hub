import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Clock, Trash2 } from 'lucide-react';
import { formatDistanceToNow, subHours } from 'date-fns';

const STATUS_CONFIG = {
  normal: { label: 'Normal', dot: 'bg-emerald-500', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', ring: 'ring-emerald-500/40' },
  delay:  { label: 'Delay',  dot: 'bg-amber-500',   badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',     ring: 'ring-amber-500/40' },
  divert: { label: 'Divert', dot: 'bg-red-500',      badge: 'bg-red-500/20 text-red-300 border-red-500/30',           ring: 'ring-red-500/40' },
};

const CUTOFF_HOURS = 24;

function StatusChangeSheet({ hospital, onClose, onSave }) {
  const [status, setStatus] = useState(hospital.status);
  const [note, setNote] = useState('');

  const options = [
    { value: 'normal', label: 'Normal',  bg: 'bg-emerald-500 border-emerald-400 text-white' },
    { value: 'delay',  label: 'Delay',   bg: 'bg-amber-400 border-amber-300 text-black' },
    { value: 'divert', label: 'Divert',  bg: 'bg-red-500 border-red-400 text-white' },
  ];

  return (
    <div className="fixed inset-0 z-[99999] flex flex-col justify-end">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="relative bg-slate-900 border-t border-white/10 rounded-t-3xl shadow-2xl w-full px-5 pt-4 pb-8"
        style={{ paddingBottom: 'calc(32px + env(safe-area-inset-bottom))' }}
      >
        {/* Handle */}
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4" />

        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Update ER Status</p>
            <h3 className="text-white font-bold text-lg leading-tight">{hospital.name}</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Big tap targets */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {options.map(opt => (
            <button
              key={opt.value}
              onClick={() => setStatus(opt.value)}
              className={`py-4 rounded-2xl text-base font-black uppercase border-2 transition-all ${
                status === opt.value
                  ? opt.bg
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Add a note (optional)..."
          rows={2}
          className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-2xl px-4 py-3 focus:outline-none focus:border-blue-500 resize-none mb-4"
        />

        <button
          onClick={() => { onSave(hospital, status, note); onClose(); }}
          className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold py-4 rounded-2xl transition-colors text-base"
        >
          Update Status
        </button>
      </motion.div>
    </div>
  );
}

function AddHospitalModal({ onClose, onAdd }) {
  const [name, setName] = useState('');
  const [abbr, setAbbr] = useState('');

  return (
    <div className="fixed inset-0 z-[99999] flex flex-col justify-end">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="relative bg-slate-900 border-t border-white/10 rounded-t-3xl shadow-2xl w-full px-5 pt-4 pb-8"
        style={{ paddingBottom: 'calc(32px + env(safe-area-inset-bottom))' }}
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4" />
        <h3 className="text-white font-bold text-lg mb-4">Add Hospital</h3>
        <div className="space-y-3">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Hospital full name..." className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-3 py-3 focus:outline-none focus:border-blue-500" />
          <input value={abbr} onChange={e => setAbbr(e.target.value)} placeholder="Abbreviation (e.g. NMC)..." className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-3 py-3 focus:outline-none focus:border-blue-500" />
          <button onClick={() => { onAdd(name, abbr); onClose(); }} disabled={!name} className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-4 rounded-2xl transition-colors">Add Hospital</button>
        </div>
      </motion.div>
    </div>
  );
}

function HospitalPill({ hospital, onUpdate, isAdmin, onDelete }) {
  const [showSheet, setShowSheet] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const cfg = STATUS_CONFIG[hospital.status] || STATUS_CONFIG.normal;
  const cutoff = subHours(new Date(), CUTOFF_HOURS).toISOString();

  const { data: rawLogs = [] } = useQuery({
    queryKey: ['hospital-log', hospital.id],
    queryFn: () => base44.entities.HospitalStatusLog.filter({ hospital_id: hospital.id }, '-created_date', 20),
    enabled: showLog,
  });

  // Filter to last 24h only
  const logs = rawLogs.filter(l => l.created_date >= cutoff);

  return (
    <>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {/* Pill button to change status */}
        <button
          onClick={() => setShowSheet(true)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold transition-all hover:brightness-110 active:scale-95 ${cfg.badge}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
          <span className="truncate max-w-[80px]">{hospital.abbreviation || hospital.name}</span>
        </button>

        {/* Log icon */}
        <button onClick={() => setShowLog(!showLog)} className={`transition-colors ${showLog ? 'text-blue-400' : 'text-slate-600 hover:text-slate-400'}`}>
          <Clock className="w-3 h-3" />
        </button>

        {isAdmin && (
          <button onClick={() => onDelete(hospital.id)} className="text-slate-700 hover:text-red-400 transition-colors">
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Mini log dropdown */}
      <AnimatePresence>
        {showLog && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute top-full left-0 right-0 z-50 bg-slate-950 border border-white/10 rounded-b-xl shadow-2xl px-3 py-2 space-y-1.5 mt-px"
          >
            <p className="text-[9px] text-slate-500 uppercase tracking-wider font-semibold">{hospital.name} — last 24h</p>
            {logs.length === 0 && <p className="text-slate-600 text-xs py-1">No changes in the last 24 hours</p>}
            {logs.map(log => {
              const from = STATUS_CONFIG[log.old_status];
              const to = STATUS_CONFIG[log.new_status];
              return (
                <div key={log.id} className="flex items-center gap-1.5 text-xs">
                  {from && <span className={`${from.dot.replace('bg-', 'text-')} font-semibold`}>{from.label}</span>}
                  <span className="text-slate-600">→</span>
                  <span className={`${to?.dot.replace('bg-', 'text-')} font-semibold`}>{to?.label}</span>
                  <span className="text-slate-500 ml-auto truncate max-w-[100px]">{log.changed_by_name}</span>
                  <span className="text-slate-600 flex-shrink-0">{formatDistanceToNow(new Date(log.created_date), { addSuffix: true })}</span>
                </div>
              );
            })}
            <button onClick={() => setShowLog(false)} className="text-[9px] text-slate-600 hover:text-slate-400 w-full text-right pt-0.5">close</button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSheet && (
          <StatusChangeSheet hospital={hospital} onClose={() => setShowSheet(false)} onSave={onUpdate} />
        )}
      </AnimatePresence>
    </>
  );
}

export default function ERStatusBoard({ isAdmin, currentUser }) {
  const [showAdd, setShowAdd] = useState(false);
  const queryClient = useQueryClient();

  const { data: hospitals = [] } = useQuery({
    queryKey: ['hospitals'],
    queryFn: () => base44.entities.Hospital.filter({ is_active: true }, 'order', 50),
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ hospital, newStatus, note }) => {
      await base44.entities.HospitalStatusLog.create({
        hospital_id: hospital.id,
        hospital_name: hospital.name,
        old_status: hospital.status,
        new_status: newStatus,
        note: note || '',
        changed_by_name: currentUser?.full_name || currentUser?.email || 'Unknown',
        changed_by_email: currentUser?.email || '',
      });
      return base44.entities.Hospital.update(hospital.id, {
        status: newStatus,
        status_note: note || '',
        status_updated_by: currentUser?.full_name || currentUser?.email || 'Unknown',
        status_updated_by_email: currentUser?.email || '',
        status_updated_at: new Date().toISOString(),
      });
    },
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const addMutation = useMutation({
    mutationFn: ({ name, abbr }) => base44.entities.Hospital.create({ name, abbreviation: abbr, status: 'normal', is_active: true, order: hospitals.length }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Hospital.update(id, { is_active: false }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const handleUpdate = (hospital, newStatus, note) => updateMutation.mutate({ hospital, newStatus, note });

  const diverts = hospitals.filter(h => h.status === 'divert').length;
  const delays = hospitals.filter(h => h.status === 'delay').length;

  return (
    <div className="relative flex items-center gap-2 flex-1 overflow-hidden">
      {/* Label */}
      <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold flex-shrink-0">ER</span>

      {/* Diverts/Delays summary badges */}
      {diverts > 0 && <span className="text-[9px] font-black bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded flex-shrink-0">{diverts} DVT</span>}
      {delays > 0 && <span className="text-[9px] font-black bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded flex-shrink-0">{delays} DLY</span>}

      {/* Hospital pills */}
      <div className="flex items-center gap-2 flex-1 overflow-x-auto scrollbar-none">
        {hospitals.map(h => (
          <HospitalPill
            key={h.id}
            hospital={h}
            onUpdate={handleUpdate}
            isAdmin={isAdmin}
            onDelete={(id) => deleteMutation.mutate(id)}
          />
        ))}
      </div>

      {/* Admin add */}
      {isAdmin && (
        <button onClick={() => setShowAdd(true)} className="flex-shrink-0 text-slate-600 hover:text-emerald-400 transition-colors">
          <Plus className="w-3.5 h-3.5" />
        </button>
      )}

      <AnimatePresence>
        {showAdd && (
          <AddHospitalModal onClose={() => setShowAdd(false)} onAdd={(name, abbr) => addMutation.mutate({ name, abbr })} />
        )}
      </AnimatePresence>
    </div>
  );
}