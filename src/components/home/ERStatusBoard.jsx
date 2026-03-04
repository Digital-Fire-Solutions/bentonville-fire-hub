import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, ChevronDown, Clock, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const STATUS_CONFIG = {
  normal: { label: 'Normal', color: 'bg-emerald-500', text: 'text-emerald-400', border: 'border-emerald-500/40', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  delay:  { label: 'Delay',  color: 'bg-amber-500',   text: 'text-amber-400',   border: 'border-amber-500/40',   badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  divert: { label: 'Divert', color: 'bg-red-500',     text: 'text-red-400',     border: 'border-red-500/40',     badge: 'bg-red-500/20 text-red-300 border-red-500/30' },
};

function HospitalRow({ hospital, onUpdate, isAdmin, onDelete }) {
  const [showModal, setShowModal] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const cfg = STATUS_CONFIG[hospital.status] || STATUS_CONFIG.normal;

  const { data: logs = [] } = useQuery({
    queryKey: ['hospital-log', hospital.id],
    queryFn: () => base44.entities.HospitalStatusLog.filter({ hospital_id: hospital.id }, '-created_date', 10),
    enabled: showLog,
  });

  return (
    <>
      <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border bg-slate-900/60 ${cfg.border} group`}>
        {/* Status dot */}
        <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.color} shadow-lg`} style={{ boxShadow: `0 0 6px currentColor` }} />

        {/* Name */}
        <span className="text-white text-sm font-medium flex-1 truncate">
          {hospital.abbreviation || hospital.name}
        </span>

        {/* Status badge - click to change */}
        <button
          onClick={() => setShowModal(true)}
          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border transition-all hover:opacity-80 ${cfg.badge}`}
        >
          {cfg.label}
        </button>

        {/* Log toggle */}
        <button
          onClick={() => setShowLog(!showLog)}
          className="text-slate-600 hover:text-slate-400 transition-colors"
          title="View log"
        >
          <Clock className="w-3.5 h-3.5" />
        </button>

        {/* Admin delete */}
        {isAdmin && (
          <button
            onClick={() => onDelete(hospital.id)}
            className="text-slate-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Log */}
      <AnimatePresence>
        {showLog && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mx-2 mb-1 bg-slate-950/60 rounded-lg px-3 py-2 space-y-1.5">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Status Log</p>
              {logs.length === 0 && <p className="text-slate-600 text-xs">No changes recorded</p>}
              {logs.map(log => {
                const from = STATUS_CONFIG[log.old_status];
                const to = STATUS_CONFIG[log.new_status];
                return (
                  <div key={log.id} className="text-xs text-slate-400 flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      {from && <span className={`${from.text} font-semibold`}>{from.label}</span>}
                      <span className="text-slate-600">→</span>
                      <span className={`${to?.text} font-semibold`}>{to?.label}</span>
                      <span className="text-slate-600 ml-auto">{formatDistanceToNow(new Date(log.created_date), { addSuffix: true })}</span>
                    </div>
                    <span className="text-slate-500">{log.changed_by_name}{log.note ? `: ${log.note}` : ''}</span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Change Modal */}
      {showModal && (
        <StatusChangeModal
          hospital={hospital}
          onClose={() => setShowModal(false)}
          onSave={onUpdate}
        />
      )}
    </>
  );
}

function StatusChangeModal({ hospital, onClose, onSave }) {
  const [status, setStatus] = useState(hospital.status);
  const [note, setNote] = useState('');

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-slate-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-bold">{hospital.name}</h3>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg"><X className="w-4 h-4 text-slate-400" /></button>
        </div>

        <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold mb-2">Set ER Status</p>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {['normal', 'delay', 'divert'].map(s => {
            const c = STATUS_CONFIG[s];
            return (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`py-2.5 rounded-xl text-sm font-bold uppercase border-2 transition-all ${
                  status === s
                    ? s === 'normal' ? 'bg-emerald-500 border-emerald-400 text-white'
                      : s === 'delay' ? 'bg-amber-500 border-amber-400 text-black'
                      : 'bg-red-500 border-red-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >{c.label}</button>
            );
          })}
        </div>

        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Add a note (optional)..."
          rows={2}
          className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 resize-none mb-4"
        />

        <button
          onClick={() => { onSave(hospital, status, note); onClose(); }}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition-colors"
        >
          Update Status
        </button>
      </div>
    </div>
  );
}

function AddHospitalModal({ onClose, onAdd }) {
  const [name, setName] = useState('');
  const [abbr, setAbbr] = useState('');

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-slate-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-bold">Add Hospital</h3>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg"><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Hospital full name..."
            className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500"
          />
          <input
            value={abbr}
            onChange={e => setAbbr(e.target.value)}
            placeholder="Abbreviation (e.g. NMC)..."
            className="w-full bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={() => { onAdd(name, abbr); onClose(); }}
            disabled={!name}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors"
          >
            Add Hospital
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ERStatusBoard({ isAdmin, currentUser }) {
  const [showAdd, setShowAdd] = useState(false);
  const queryClient = useQueryClient();

  const { data: hospitals = [], isLoading } = useQuery({
    queryKey: ['hospitals'],
    queryFn: () => base44.entities.Hospital.filter({ is_active: true }, 'order', 50),
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ hospital, newStatus, note }) => {
      const now = new Date().toISOString();
      // Log the change
      await base44.entities.HospitalStatusLog.create({
        hospital_id: hospital.id,
        hospital_name: hospital.name,
        old_status: hospital.status,
        new_status: newStatus,
        note: note || '',
        changed_by_name: currentUser?.full_name || currentUser?.email || 'Unknown',
        changed_by_email: currentUser?.email || '',
      });
      // Update the hospital
      return base44.entities.Hospital.update(hospital.id, {
        status: newStatus,
        status_note: note || '',
        status_updated_by: currentUser?.full_name || currentUser?.email || 'Unknown',
        status_updated_by_email: currentUser?.email || '',
        status_updated_at: now,
      });
    },
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const addMutation = useMutation({
    mutationFn: ({ name, abbr }) => base44.entities.Hospital.create({
      name,
      abbreviation: abbr,
      status: 'normal',
      is_active: true,
      order: hospitals.length,
    }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Hospital.update(id, { is_active: false }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const handleUpdate = (hospital, newStatus, note) => {
    updateMutation.mutate({ hospital, newStatus, note });
  };

  const diverts = hospitals.filter(h => h.status === 'divert').length;
  const delays = hospitals.filter(h => h.status === 'delay').length;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-white text-sm font-bold">ER Status</span>
          {diverts > 0 && <span className="text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded">{diverts} DIVERT</span>}
          {delays > 0 && <span className="text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded">{delays} DELAY</span>}
        </div>
        {isAdmin && (
          <button onClick={() => setShowAdd(true)} className="text-slate-500 hover:text-emerald-400 transition-colors">
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Hospital list */}
      <div className="flex-1 space-y-1.5 overflow-y-auto">
        {isLoading && <p className="text-slate-500 text-xs text-center py-4">Loading...</p>}
        {!isLoading && hospitals.length === 0 && (
          <p className="text-slate-500 text-xs text-center py-4">
            {isAdmin ? 'No hospitals added yet. Click + to add.' : 'No hospitals configured.'}
          </p>
        )}
        {hospitals.map(h => (
          <HospitalRow
            key={h.id}
            hospital={h}
            onUpdate={handleUpdate}
            isAdmin={isAdmin}
            onDelete={(id) => deleteMutation.mutate(id)}
          />
        ))}
      </div>

      {showAdd && (
        <AddHospitalModal
          onClose={() => setShowAdd(false)}
          onAdd={(name, abbr) => addMutation.mutate({ name, abbr })}
        />
      )}
    </div>
  );
}