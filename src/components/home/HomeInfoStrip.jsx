import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, Trash2, Calendar, MapPin, BookOpen, Users, ChevronDown, Plus } from 'lucide-react';
import { formatDistanceToNow, subHours, format, parseISO } from 'date-fns';

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_CFG = {
  normal: { label: 'Normal', dot: 'bg-emerald-400', text: 'text-emerald-400', ring: 'ring-emerald-500/40', pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  delay:  { label: 'Delay',  dot: 'bg-amber-400',   text: 'text-amber-400',   ring: 'ring-amber-400/40',   pill: 'bg-amber-500/15  text-amber-300  border-amber-500/30'  },
  divert: { label: 'Divert', dot: 'bg-red-500',      text: 'text-red-400',     ring: 'ring-red-500/40',     pill: 'bg-red-500/15    text-red-300    border-red-500/30'    },
};

const TYPE_COLOR = {
  training:    'text-blue-400',
  general:     'text-slate-400',
  afa:         'text-purple-400',
  maintenance: 'text-orange-400',
};

// ─── Shared: bottom sheet wrapper ─────────────────────────────────────────────

function BottomSheet({ onClose, children }) {
  return (
    <div className="fixed inset-0 z-[99999] flex flex-col justify-end">
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="relative bg-slate-900 border-t border-white/10 rounded-t-3xl shadow-2xl max-h-[85vh] flex flex-col"
        style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-3 mb-1 flex-shrink-0" />
        <div className="overflow-y-auto">{children}</div>
      </motion.div>
    </div>
  );
}

// ─── Shared: dropdown wrapper (for desktop/larger) ────────────────────────────

function Dropdown({ anchorRef, onClose, children, width = 320, align = 'left' }) {
  const dropRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target) && anchorRef.current && !anchorRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const rect = anchorRef.current?.getBoundingClientRect();
  const top = rect ? rect.bottom : 100;
  let left;
  if (align === 'right') {
    left = rect ? Math.max(8, rect.right - width) : 8;
  } else {
    left = rect ? Math.min(rect.left, window.innerWidth - width - 8) : 8;
  }

  return (
    <motion.div
      ref={dropRef}
      initial={{ opacity: 0, y: -6, scaleY: 0.94 }}
      animate={{ opacity: 1, y: 0, scaleY: 1 }}
      exit={{ opacity: 0, y: -6, scaleY: 0.94 }}
      transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
      style={{ position: 'fixed', top, left, width, zIndex: 99999, transformOrigin: 'top center' }}
      className="bg-slate-900 border border-white/12 border-t-0 rounded-b-2xl shadow-2xl shadow-black/70 overflow-hidden"
    >
      {/* connector notch to make it look attached */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      {children}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// EVENTS SIDE
// ═══════════════════════════════════════════════════════════════════════════════

function EventDetailSheet({ event, onClose }) {
  return (
    <BottomSheet onClose={onClose}>
      <div className="px-5 pt-2 pb-4">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0">
            <p className={`text-xs font-bold uppercase mb-1 ${TYPE_COLOR[event.type] || TYPE_COLOR.general}`}>{event.type}</p>
            <h3 className="text-white font-bold text-xl leading-snug">{event.title}</h3>
          </div>
          <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl ml-3 flex-shrink-0 transition-colors">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>
        <div className="space-y-3 text-sm text-slate-300">
          <div className="flex items-center gap-3">
            <Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <span>{format(parseISO(event.date), 'EEEE, MMMM d, yyyy')}</span>
          </div>
          {event.time && (
            <div className="flex items-center gap-3">
              <Clock className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>{event.time}{event.end_time ? ` – ${event.end_time}` : ''}</span>
            </div>
          )}
          {event.location && (
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>{event.location}</span>
            </div>
          )}
          {event.shift && event.shift !== 'All' && (
            <div className="flex items-center gap-3">
              <Users className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>Shift {event.shift}</span>
            </div>
          )}
          {event.ceu_hours && (
            <div className="flex items-center gap-3">
              <BookOpen className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>{event.ceu_hours} CEU hrs — {event.training_type}</span>
            </div>
          )}
        </div>
        {event.description && (
          <p className="mt-4 pt-4 border-t border-white/5 text-slate-400 text-sm leading-relaxed">{event.description}</p>
        )}
      </div>
    </BottomSheet>
  );
}

function EventsDropdownContent({ events, today, onSelectEvent }) {
  if (events.length === 0) {
    return (
      <div className="px-4 py-6 text-center">
        <p className="text-slate-500 text-sm">No upcoming events</p>
      </div>
    );
  }
  return (
    <div className="py-2">
      {events.map((event, i) => {
        const isToday = event.date === today;
        const isTomorrow = event.date === format(new Date(Date.now() + 86400000), 'yyyy-MM-dd');
        return (
          <button
            key={event.id}
            onClick={() => onSelectEvent(event)}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 active:bg-white/8 transition-colors text-left"
          >
            {/* Date badge */}
            <div className={`w-10 flex-shrink-0 text-center rounded-lg py-1 ${isToday ? 'bg-blue-500/20' : 'bg-slate-800'}`}>
              <div className={`text-[9px] font-bold uppercase leading-none ${isToday ? 'text-blue-400' : 'text-slate-500'}`}>
                {format(parseISO(event.date), 'MMM')}
              </div>
              <div className={`text-sm font-black leading-tight ${isToday ? 'text-blue-300' : 'text-white/80'}`}>
                {format(parseISO(event.date), 'd')}
              </div>
            </div>
            {/* Info */}
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-semibold leading-tight truncate">{event.title}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                {isToday && <span className="text-[10px] font-bold text-blue-400 bg-blue-500/15 px-1.5 py-0.5 rounded">TODAY</span>}
                {isTomorrow && !isToday && <span className="text-[10px] font-bold text-slate-400 bg-slate-700 px-1.5 py-0.5 rounded">TMW</span>}
                {event.shift && event.shift !== 'All' && (
                  <span className="text-[10px] text-slate-500">Shift {event.shift}</span>
                )}
                <span className={`text-[10px] capitalize ${TYPE_COLOR[event.type] || TYPE_COLOR.general}`}>{event.type}</span>
                {event.ceu_hours && <span className="text-[10px] text-slate-500">· {event.ceu_hours}h CEU</span>}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function UpcomingWidget({ userShift }) {
  const [open, setOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const btnRef = useRef(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: events = [] } = useQuery({
    queryKey: ['upcoming-events-strip', userShift],
    queryFn: async () => {
      const all = await base44.entities.Event.filter({}, 'date', 30);
      return all.filter(e => e.date >= today);
    },
    staleTime: 5 * 60 * 1000,
  });

  const filtered = events
    .filter(e => !e.shift || e.shift === 'All' || !userShift || e.shift === userShift)
    .slice(0, 8);

  const hasToday = filtered.some(e => e.date === today);
  const count = filtered.length;

  return (
    <>
      <button
        ref={btnRef}
        onClick={() => setOpen(o => !o)}
        className={`flex-1 h-full flex items-center gap-2 px-3 md:px-4 transition-colors border-r border-white/8 min-w-0 ${open ? 'bg-white/6' : 'hover:bg-white/4'}`}
      >
        <span className="text-xs font-semibold text-slate-400 flex-shrink-0">Upcoming</span>
        {/* Visual indicator dots */}
        {count > 0 && (
          <div className="flex items-center gap-1 ml-1">
            {hasToday && (
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-400" />
              </span>
            )}
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${hasToday ? 'bg-blue-500/25 text-blue-300' : 'bg-slate-700 text-slate-400'}`}>
              {count}
            </span>
          </div>
        )}
        {count === 0 && <span className="text-[10px] text-slate-600 italic">none</span>}
        <ChevronDown className={`w-3 h-3 text-slate-500 ml-auto flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Mobile: bottom sheet */}
            <div className="md:hidden">
              <BottomSheet onClose={() => setOpen(false)}>
                <div className="px-4 pt-2 pb-1 flex items-center justify-between">
                  <div>
                    <h3 className="text-white font-bold text-lg">Upcoming Events</h3>
                    {userShift && (
                      <p className="text-slate-500 text-xs mt-0.5">Showing Shift {userShift} + All</p>
                    )}
                  </div>
                  <button onClick={() => setOpen(false)} className="p-2 bg-white/5 rounded-xl"><X className="w-4 h-4 text-slate-400" /></button>
                </div>
                <div className="border-t border-white/5 mt-2">
                  <EventsDropdownContent events={filtered} today={today} onSelectEvent={(e) => { setOpen(false); setSelectedEvent(e); }} />
                </div>
              </BottomSheet>
            </div>

            {/* Desktop: attached dropdown */}
            <div className="hidden md:block">
              <Dropdown anchorRef={btnRef} onClose={() => setOpen(false)} width={320} align="left">
                <div className="px-4 pt-4 pb-2 border-b border-white/5">
                  <h3 className="text-white font-bold text-sm">Upcoming Events</h3>
                  {userShift && <p className="text-slate-500 text-xs mt-0.5">Shift {userShift} + All</p>}
                </div>
                <EventsDropdownContent events={filtered} today={today} onSelectEvent={(e) => { setOpen(false); setSelectedEvent(e); }} />
              </Dropdown>
            </div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedEvent && <EventDetailSheet event={selectedEvent} onClose={() => setSelectedEvent(null)} />}
      </AnimatePresence>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ER STATUS SIDE
// ═══════════════════════════════════════════════════════════════════════════════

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

      {/* Latest note */}
      {hospital.status_note && !editing && (
        <p className="ml-5 mt-0.5 text-xs text-slate-500 italic leading-snug truncate">"{hospital.status_note}"</p>
      )}

      {/* Edit form */}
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

      {/* Logs */}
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

function ERStatusWidget({ isAdmin, currentUser }) {
  const [open, setOpen] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState('');
  const [addAbbr, setAddAbbr] = useState('');
  const btnRef = useRef(null);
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
    onSuccess: () => { queryClient.invalidateQueries(['hospitals']); setShowAdd(false); setAddName(''); setAddAbbr(''); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Hospital.update(id, { is_active: false }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const normals = hospitals.filter(h => h.status === 'normal').length;
  const delays  = hospitals.filter(h => h.status === 'delay').length;
  const diverts = hospitals.filter(h => h.status === 'divert').length;

  const DetailContent = () => (
    <>
      <div className="px-4 pt-2 pb-3 flex items-center justify-between border-b border-white/5">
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
          <button onClick={() => setOpen(false)} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>
      </div>

      <div className="px-4 pb-4">
        {showAdd && (
          <div className="bg-slate-800/60 rounded-2xl p-3 mt-3 space-y-2">
            <input value={addName} onChange={e => setAddName(e.target.value)} placeholder="Hospital name..." className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500" />
            <input value={addAbbr} onChange={e => setAddAbbr(e.target.value)} placeholder="Abbreviation (e.g. NMC)..." className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500" />
            <button onClick={() => addMutation.mutate({ name: addName, abbr: addAbbr })} disabled={!addName} className="w-full bg-emerald-600 disabled:opacity-40 text-white font-bold text-sm py-2 rounded-xl">Add Hospital</button>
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
              onUpdate={(hosp, s, n) => updateMutation.mutate({ hospital: hosp, newStatus: s, note: n })}
              isAdmin={isAdmin}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          ))}
        </div>
      </div>
    </>
  );

  return (
    <>
      <button
        ref={btnRef}
        onClick={() => setOpen(o => !o)}
        className={`flex-1 h-full flex items-center gap-2 px-3 md:px-4 transition-colors min-w-0 ${open ? 'bg-white/6' : 'hover:bg-white/4'}`}
      >
        <span className="text-xs font-semibold text-slate-400 flex-shrink-0">ER Status</span>

        {/* Status dot summary — only show colors that have facilities */}
        <div className="flex items-center gap-2 ml-1">
          {normals > 0 && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
              <span className="text-[10px] font-bold text-emerald-400">{normals}</span>
            </div>
          )}
          {delays > 0 && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
              <span className="text-[10px] font-bold text-amber-400">{delays}</span>
            </div>
          )}
          {diverts > 0 && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
              <span className="text-[10px] font-bold text-red-400">{diverts}</span>
            </div>
          )}
          {hospitals.length === 0 && <span className="text-[10px] text-slate-600 italic">—</span>}
        </div>

        <ChevronDown className={`w-3 h-3 text-slate-500 ml-auto flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Mobile: bottom sheet */}
            <div className="md:hidden">
              <BottomSheet onClose={() => setOpen(false)}>
                <DetailContent />
              </BottomSheet>
            </div>

            {/* Desktop: attached dropdown */}
            <div className="hidden md:block">
              <Dropdown anchorRef={btnRef} onClose={() => setOpen(false)} width={380} align="right">
                <DetailContent />
              </Dropdown>
            </div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN STRIP
// ═══════════════════════════════════════════════════════════════════════════════

export default function HomeInfoStrip({ isAdmin, currentUser, userShift }) {
  return (
    <div
      className="sticky z-[9998] border-b border-white/8 bg-slate-950/92 backdrop-blur-xl shadow-sm"
      style={{ top: 'calc(var(--header-height, 82px) + 40px)', height: '40px' }}
    >
      <div className="flex items-stretch h-full">
        <UpcomingWidget userShift={userShift} />
        <ERStatusWidget isAdmin={isAdmin} currentUser={currentUser} />
      </div>
    </div>
  );
}