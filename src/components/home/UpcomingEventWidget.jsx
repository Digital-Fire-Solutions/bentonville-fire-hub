import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Clock, MapPin, Users, BookOpen, X, ChevronRight } from 'lucide-react';
import { format, parseISO } from 'date-fns';

const TYPE_COLORS = {
  training:    'bg-blue-500/20 text-blue-300 border-blue-500/30',
  general:     'bg-slate-500/20 text-slate-300 border-slate-500/30',
  afa:         'bg-purple-500/20 text-purple-300 border-purple-500/30',
  maintenance: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
};

function EventDetailModal({ event, onClose }) {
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
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0">
            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border mb-2 inline-block ${TYPE_COLORS[event.type] || TYPE_COLORS.general}`}>{event.type}</span>
            <h3 className="text-white font-bold text-lg leading-tight">{event.title}</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl ml-2 flex-shrink-0"><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="space-y-2 text-sm text-slate-300">
          <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{format(parseISO(event.date), 'EEEE, MMMM d, yyyy')}</span></div>
          {event.time && <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{event.time}{event.end_time ? ` – ${event.end_time}` : ''}</span></div>}
          {event.location && <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{event.location}</span></div>}
          {event.shift && event.shift !== 'All' && <div className="flex items-center gap-2"><Users className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>Shift {event.shift}</span></div>}
          {event.ceu_hours && <div className="flex items-center gap-2"><BookOpen className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>{event.ceu_hours} CEU hours — {event.training_type}</span></div>}
          {event.instructor && <div className="flex items-center gap-2"><Users className="w-4 h-4 text-slate-500 flex-shrink-0" /><span>Instructor: {event.instructor}</span></div>}
        </div>
        {event.description && <div className="mt-4 pt-4 border-t border-white/5"><p className="text-slate-400 text-sm leading-relaxed">{event.description}</p></div>}
      </motion.div>
    </div>
  );
}

export default function UpcomingEventWidget({ userShift }) {
  const [selectedEvent, setSelectedEvent] = useState(null);
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: events = [] } = useQuery({
    queryKey: ['upcoming-events', userShift],
    queryFn: async () => {
      const all = await base44.entities.Event.filter({}, 'date', 20);
      return all.filter(e => e.date >= today);
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  const filtered = events.filter(e => {
    if (!e.shift || e.shift === 'All') return true;
    if (!userShift) return true;
    return e.shift === userShift;
  }).slice(0, 5);

  return (
    <div className="flex items-center gap-2 flex-1 overflow-hidden">
      {/* Label */}
      <span className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold flex-shrink-0">Events</span>
      {userShift && <span className="text-[9px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30 px-1.5 py-0.5 rounded flex-shrink-0">Sft {userShift}</span>}

      {/* Event pills */}
      <div className="flex items-center gap-2 flex-1 overflow-x-auto scrollbar-none">
        {filtered.length === 0 && <span className="text-slate-600 text-xs italic">No upcoming events</span>}
        {filtered.map(event => {
          const isToday = event.date === today;
          return (
            <button
              key={event.id}
              onClick={() => setSelectedEvent(event)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 bg-slate-800/60 hover:bg-slate-700/60 text-xs text-white/80 hover:text-white transition-all flex-shrink-0 active:scale-95"
            >
              {isToday && <span className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />}
              <span className="font-medium truncate max-w-[120px]">{event.title}</span>
              <span className="text-slate-500 flex-shrink-0">{format(parseISO(event.date), 'M/d')}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {selectedEvent && <EventDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />}
      </AnimatePresence>
    </div>
  );
}