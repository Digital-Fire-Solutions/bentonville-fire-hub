import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Clock, Trash2, Calendar, MapPin, BookOpen, Users } from 'lucide-react';
import { formatDistanceToNow, subHours, format, parseISO } from 'date-fns';

// ─────────────────────────────────────────
// ER Status Board
// ─────────────────────────────────────────

const STATUS_CONFIG = {
  normal: { label: 'Normal', dot: 'bg-emerald-400', text: 'text-emerald-400', pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  delay:  { label: 'Delay',  dot: 'bg-amber-400',   text: 'text-amber-400',   pill: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  divert: { label: 'Divert', dot: 'bg-red-500',      text: 'text-red-400',     pill: 'bg-red-500/15 text-red-300 border-red-500/30' },
};

function StatusChangeSheet({ hospital, onClose, onSave }) {
  const [status, setStatus] = useState(hospital.status);
  const [note, setNote] = useState('');

  const options = [
    { value: 'normal', label: 'Normal', active: 'bg-emerald-500 border-emerald-400 text-white', inactive: 'bg-slate-800 border-slate-600 text-slate-300' },
    { value: 'delay',  label: 'Delay',  active: 'bg-amber-400 border-amber-300 text-black',     inactive: 'bg-slate-800 border-slate-600 text-slate-300' },
    { value: 'divert', label: 'Divert', active: 'bg-red-500 border-red-400 text-white',          inactive: 'bg-slate-800 border-slate-600 text-slate-300' },
  ];

  return (
    <div className="fixed inset-0 z-[99999] flex flex-col justify-end">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 280 }}
        className="relative bg-slate-900 border-t border-white/10 rounded-t-3xl shadow-2xl w-full"
        style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
      >
        <div className="px-5 pt-5 pb-6">
          <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-5" />
          <div className="flex items-start justify-between mb-6">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-0.5">ER Status</p>
              <h3 className="text-white font-bold text-xl">{hospital.name}</h3>
            </div>
            <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-5">
            {options.map(opt => (
              <button
                key={opt.value}
                onClick={() => setStatus(opt.value)}
                className={`py-5 rounded-2xl text-sm font-black uppercase border-2 transition-all active:scale-95 ${status === opt.value ? opt.active : opt.inactive}`}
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
            className="w-full bg-blue-600 active:bg-blue-800 text-white font-bold py-4 rounded-2xl text-base transition-colors"
          >
            Update Status
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function HospitalItem({ hospital, onUpdate, isAdmin, onDelete }) {
  const [showSheet, setShowSheet] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const cfg = STATUS_CONFIG[hospital.status] || STATUS_CONFIG.normal;
  const cutoff = subHours(new Date(), 24).toISOString();

  const { data: rawLogs = [] } = useQuery({
    queryKey: ['hospital-log', hospital.id],
    queryFn: () => base44.entities.HospitalStatusLog.filter({ hospital_id: hospital.id }, '-created_date', 20),
    enabled: showLog,
  });
  const logs = rawLogs.filter(l => l.created_date >= cutoff);

  return (
    <div>
      <div className="flex items-center gap-2 py-1.5">
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${cfg.dot}`} />
        <span className="text-white/90 text-sm font-medium flex-1 truncate">{hospital.abbreviation || hospital.name}</span>
        <button
          onClick={() => setShowSheet(true)}
          className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg border transition-all active:scale-95 ${cfg.pill}`}
        >
          {cfg.label}
        </button>
        <button onClick={() => setShowLog(!showLog)} className={`p-1 rounded transition-colors ${showLog ? 'text-blue-400' : 'text-slate-600 hover:text-slate-400'}`}>
          <Clock className="w-3.5 h-3.5" />
        </button>
        {isAdmin && (
          <button onClick={() => onDelete(hospital.id)} className="p-1 text-slate-700 hover:text-red-400 transition-colors">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <AnimatePresence>
        {showLog && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="ml-4 mb-1 pl-3 border-l border-white/10 py-1 space-y-1">
              {logs.length === 0 && <p className="text-slate-600 text-xs">No changes in last 24h</p>}
              {logs.map(log => {
                const from = STATUS_CONFIG[log.old_status];
                const to = STATUS_CONFIG[log.new_status];
                return (
                  <div key={log.id} className="flex items-center gap-1.5 text-xs">
                    {from && <span className={`${from.text} font-semibold`}>{from.label}</span>}
                    <span className="text-slate-600">→</span>
                    <span className={`${to?.text} font-semibold`}>{to?.label}</span>
                    <span className="text-slate-500 ml-auto truncate max-w-[80px]">{log.changed_by_name}</span>
                    <span className="text-slate-600 flex-shrink-0">{formatDistanceToNow(new Date(log.created_date), { addSuffix: true })}</span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSheet && <StatusChangeSheet hospital={hospital} onClose={() => setShowSheet(false)} onSave={onUpdate} />}
      </AnimatePresence>
    </div>
  );
}

function ERSection({ isAdmin, currentUser }) {
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState('');
  const [addAbbr, setAddAbbr] = useState('');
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
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const addMutation = useMutation({
    mutationFn: ({ name, abbr }) => base44.entities.Hospital.create({ name, abbreviation: abbr, status: 'normal', is_active: true, order: hospitals.length }),
    onSuccess: () => { queryClient.invalidateQueries(['hospitals']); setShowAdd(false); setAddName(''); setAddAbbr(''); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Hospital.update(id, { is_active: false }),
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const diverts = hospitals.filter(h => h.status === 'divert').length;
  const delays = hospitals.filter(h => h.status === 'delay').length;

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-bold text-white/60 uppercase tracking-widest">ER Status</span>
        {diverts > 0 && <span className="text-[10px] font-black bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded">{diverts} Divert</span>}
        {delays > 0 && <span className="text-[10px] font-black bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded">{delays} Delay</span>}
        {isAdmin && (
          <button onClick={() => setShowAdd(!showAdd)} className="ml-auto text-slate-500 hover:text-emerald-400 transition-colors">
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {showAdd && (
        <div className="bg-slate-800/60 rounded-xl p-3 mb-2 space-y-2">
          <input value={addName} onChange={e => setAddName(e.target.value)} placeholder="Hospital name..." className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500" />
          <input value={addAbbr} onChange={e => setAddAbbr(e.target.value)} placeholder="Abbreviation (e.g. NMC)..." className="w-full bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500" />
          <button onClick={() => addMutation.mutate({ name: addName, abbr: addAbbr })} disabled={!addName} className="w-full bg-emerald-600 disabled:opacity-40 text-white font-semibold text-sm py-2 rounded-lg">Add</button>
        </div>
      )}

      <div className="divide-y divide-white/5">
        {hospitals.length === 0 && <p className="text-slate-500 text-xs py-2">{isAdmin ? 'No hospitals yet. Tap + to add.' : 'No hospitals configured.'}</p>}
        {hospitals.map(h => (
          <HospitalItem key={h.id} hospital={h} onUpdate={(hosp, s, n) => updateMutation.mutate({ hospital: hosp, newStatus: s, note: n })} isAdmin={isAdmin} onDelete={(id) => deleteMutation.mutate(id)} />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// Events Section
// ─────────────────────────────────────────

const TYPE_COLORS = {
  training:    'text-blue-400',
  general:     'text-slate-400',
  afa:         'text-purple-400',
  maintenance: 'text-orange-400',
};

function EventDetailSheet({ event, onClose }) {
  return (
    <div className="fixed inset-0 z-[99999] flex flex-col justify-end">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 280 }}
        className="relative bg-slate-900 border-t border-white/10 rounded-t-3xl shadow-2xl"
        style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
      >
        <div className="px-5 pt-5 pb-4">
          <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-5" />
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-bold uppercase mb-1 ${TYPE_COLORS[event.type] || TYPE_COLORS.general}`}>{event.type}</p>
              <h3 className="text-white font-bold text-xl leading-snug">{event.title}</h3>
            </div>
            <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl ml-3 flex-shrink-0"><X className="w-5 h-5 text-slate-400" /></button>
          </div>
          <div className="space-y-2.5 text-sm text-slate-300">
            <div className="flex items-center gap-2.5"><Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{format(parseISO(event.date), 'EEEE, MMMM d, yyyy')}</span></div>
            {event.time && <div className="flex items-center gap-2.5"><Clock className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{event.time}{event.end_time ? ` – ${event.end_time}` : ''}</span></div>}
            {event.location && <div className="flex items-center gap-2.5"><MapPin className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{event.location}</span></div>}
            {event.shift && event.shift !== 'All' && <div className="flex items-center gap-2.5"><Users className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>Shift {event.shift}</span></div>}
            {event.ceu_hours && <div className="flex items-center gap-2.5"><BookOpen className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{event.ceu_hours} CEU hrs — {event.training_type}</span></div>}
          </div>
          {event.description && <p className="mt-4 pt-4 border-t border-white/5 text-slate-400 text-sm leading-relaxed">{event.description}</p>}
        </div>
      </motion.div>
    </div>
  );
}

function EventsSection({ userShift }) {
  const [selectedEvent, setSelectedEvent] = useState(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: events = [] } = useQuery({
    queryKey: ['upcoming-events-strip', userShift],
    queryFn: async () => {
      const all = await base44.entities.Event.filter({}, 'date', 20);
      return all.filter(e => e.date >= today);
    },
    staleTime: 5 * 60 * 1000,
  });

  const filtered = events.filter(e => !e.shift || e.shift === 'All' || !userShift || e.shift === userShift).slice(0, 4);

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-bold text-white/60 uppercase tracking-widest">Upcoming</span>
        {userShift && <span className="text-[10px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30 px-1.5 py-0.5 rounded">Shift {userShift}</span>}
      </div>

      <div className="space-y-1">
        {filtered.length === 0 && <p className="text-slate-500 text-xs py-1">No upcoming events</p>}
        {filtered.map(event => {
          const isToday = event.date === today;
          return (
            <button key={event.id} onClick={() => setSelectedEvent(event)}
              className="w-full flex items-center gap-2.5 py-1.5 text-left active:opacity-70 transition-opacity"
            >
              <div className={`flex-shrink-0 text-center w-8 ${isToday ? 'text-blue-400' : 'text-slate-500'}`}>
                <div className="text-[9px] font-bold uppercase leading-none">{format(parseISO(event.date), 'MMM')}</div>
                <div className="text-sm font-black leading-tight">{format(parseISO(event.date), 'd')}</div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white/90 text-sm font-medium leading-tight truncate">{event.title}</p>
                <p className={`text-[11px] leading-none mt-0.5 ${TYPE_COLORS[event.type] || TYPE_COLORS.general}`}>
                  {event.type}{event.ceu_hours ? ` · ${event.ceu_hours}h CEU` : ''}
                  {isToday ? ' · Today' : ''}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {selectedEvent && <EventDetailSheet event={selectedEvent} onClose={() => setSelectedEvent(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ─────────────────────────────────────────
// Combined Strip
// ─────────────────────────────────────────

export default function HomeInfoStrip({ isAdmin, currentUser, userShift }) {
  return (
    <>
      {/* Desktop: thin single row */}
      <div
        className="hidden md:flex items-stretch sticky z-[9998] border-b border-white/8 bg-slate-950/90 backdrop-blur-xl"
        style={{ top: 'calc(var(--header-height, 82px) + 40px)', height: '36px' }}
      >
        <div className="flex items-center px-4 flex-1 min-w-0 border-r border-white/8 overflow-hidden">
          {/* Desktop events: compact inline */}
          <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold flex-shrink-0 mr-2">Events</span>
          {userShift && <span className="text-[9px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30 px-1.5 py-0.5 rounded flex-shrink-0 mr-2">Sft {userShift}</span>}
          <DesktopEventPills userShift={userShift} />
        </div>
        <div className="flex items-center px-4 flex-1 min-w-0 overflow-visible">
          <DesktopERPills isAdmin={isAdmin} currentUser={currentUser} />
        </div>
      </div>

      {/* Mobile: two proper cards */}
      <div className="md:hidden mx-3 mt-3 mb-1 grid grid-cols-2 gap-2">
        <div className="bg-slate-900/80 border border-white/8 rounded-2xl p-3 backdrop-blur-sm">
          <EventsSection userShift={userShift} />
        </div>
        <div className="bg-slate-900/80 border border-white/8 rounded-2xl p-3 backdrop-blur-sm">
          <ERSection isAdmin={isAdmin} currentUser={currentUser} />
        </div>
      </div>
    </>
  );
}

// Minimal desktop-only inline components
function DesktopEventPills({ userShift }) {
  const [selected, setSelected] = useState(null);
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data: events = [] } = useQuery({
    queryKey: ['upcoming-events-strip', userShift],
    queryFn: async () => { const all = await base44.entities.Event.filter({}, 'date', 20); return all.filter(e => e.date >= today); },
    staleTime: 5 * 60 * 1000,
  });
  const filtered = events.filter(e => !e.shift || e.shift === 'All' || !userShift || e.shift === userShift).slice(0, 5);

  return (
    <>
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none flex-1">
        {filtered.length === 0 && <span className="text-slate-600 text-xs italic">No upcoming events</span>}
        {filtered.map(event => {
          const isToday = event.date === today;
          return (
            <button key={event.id} onClick={() => setSelected(event)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 bg-slate-800/60 hover:bg-slate-700/60 text-xs text-white/80 hover:text-white transition-all flex-shrink-0"
            >
              {isToday && <span className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />}
              <span className="font-medium truncate max-w-[110px]">{event.title}</span>
              <span className="text-slate-500">{format(parseISO(event.date), 'M/d')}</span>
            </button>
          );
        })}
      </div>
      <AnimatePresence>
        {selected && <EventDetailSheet event={selected} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </>
  );
}

function DesktopERPills({ isAdmin, currentUser }) {
  const queryClient = useQueryClient();
  const [activeSheet, setActiveSheet] = useState(null);
  const { data: hospitals = [] } = useQuery({ queryKey: ['hospitals'], queryFn: () => base44.entities.Hospital.filter({ is_active: true }, 'order', 50), refetchInterval: 60000 });

  const updateMutation = useMutation({
    mutationFn: async ({ hospital, newStatus, note }) => {
      await base44.entities.HospitalStatusLog.create({ hospital_id: hospital.id, hospital_name: hospital.name, old_status: hospital.status, new_status: newStatus, note: note || '', changed_by_name: currentUser?.full_name || currentUser?.email || 'Unknown', changed_by_email: currentUser?.email || '' });
      return base44.entities.Hospital.update(hospital.id, { status: newStatus, status_note: note || '', status_updated_by: currentUser?.full_name || currentUser?.email || 'Unknown', status_updated_by_email: currentUser?.email || '', status_updated_at: new Date().toISOString() });
    },
    onSuccess: () => queryClient.invalidateQueries(['hospitals']),
  });

  const diverts = hospitals.filter(h => h.status === 'divert').length;
  const delays = hospitals.filter(h => h.status === 'delay').length;

  return (
    <>
      <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold flex-shrink-0 mr-2">ER</span>
      {diverts > 0 && <span className="text-[9px] font-black bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded flex-shrink-0 mr-1">{diverts} DVT</span>}
      {delays > 0 && <span className="text-[9px] font-black bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded flex-shrink-0 mr-1">{delays} DLY</span>}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none flex-1">
        {hospitals.map(h => {
          const cfg = STATUS_CONFIG[h.status] || STATUS_CONFIG.normal;
          return (
            <button key={h.id} onClick={() => setActiveSheet(h)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold flex-shrink-0 transition-all hover:brightness-110 active:scale-95 ${cfg.pill}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
              <span className="truncate max-w-[70px]">{h.abbreviation || h.name}</span>
            </button>
          );
        })}
      </div>
      <AnimatePresence>
        {activeSheet && <StatusChangeSheet hospital={activeSheet} onClose={() => setActiveSheet(null)} onSave={(hosp, s, n) => { updateMutation.mutate({ hospital: hosp, newStatus: s, note: n }); setActiveSheet(null); }} />}
      </AnimatePresence>
    </>
  );
}