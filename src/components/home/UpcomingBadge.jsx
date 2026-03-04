import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, Calendar, MapPin, BookOpen, Users } from 'lucide-react';
import { format, parseISO } from 'date-fns';

const TYPE_COLOR = {
  training:    'text-blue-400',
  general:     'text-slate-400',
  afa:         'text-purple-400',
  maintenance: 'text-orange-400',
};

function EventDetailModal({ event, onClose }) {
  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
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
        <div className="flex items-start justify-between p-5 border-b border-white/5">
          <div className="flex-1 min-w-0">
            <p className={`text-xs font-bold uppercase mb-1 ${TYPE_COLOR[event.type] || TYPE_COLOR.general}`}>{event.type}</p>
            <h3 className="text-white font-bold text-xl leading-snug">{event.title}</h3>
          </div>
          <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl ml-3 flex-shrink-0 transition-colors">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>
        <div className="p-5 space-y-3 text-sm text-slate-300">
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
          {event.description && (
            <p className="pt-3 border-t border-white/5 text-slate-400 text-sm leading-relaxed">{event.description}</p>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function EventsModal({ onClose, events, today, userShift }) {
  const [selectedEvent, setSelectedEvent] = useState(null);

  return (
    <>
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
              <h3 className="text-white font-bold text-lg">Upcoming Events</h3>
              {userShift && <p className="text-slate-500 text-xs mt-0.5">Shift {userShift} + All</p>}
            </div>
            <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>

          <div className="overflow-y-auto max-h-[60vh]">
            {events.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-slate-500 text-sm">No upcoming events</p>
              </div>
            ) : (
              <div className="py-2">
                {events.map((event) => {
                  const isToday = event.date === today;
                  const isTomorrow = event.date === format(new Date(Date.now() + 86400000), 'yyyy-MM-dd');
                  return (
                    <button
                      key={event.id}
                      onClick={() => setSelectedEvent(event)}
                      className="w-full flex items-center gap-3 px-5 py-3 hover:bg-white/5 active:bg-white/8 transition-colors text-left"
                    >
                      <div className={`w-10 flex-shrink-0 text-center rounded-lg py-1 ${isToday ? 'bg-blue-500/20' : 'bg-slate-800'}`}>
                        <div className={`text-[9px] font-bold uppercase leading-none ${isToday ? 'text-blue-400' : 'text-slate-500'}`}>
                          {format(parseISO(event.date), 'MMM')}
                        </div>
                        <div className={`text-sm font-black leading-tight ${isToday ? 'text-blue-300' : 'text-white/80'}`}>
                          {format(parseISO(event.date), 'd')}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-semibold leading-tight truncate">{event.title}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {isToday && <span className="text-[10px] font-bold text-blue-400 bg-blue-500/15 px-1.5 py-0.5 rounded">TODAY</span>}
                          {isTomorrow && !isToday && <span className="text-[10px] font-bold text-slate-400 bg-slate-700 px-1.5 py-0.5 rounded">TMW</span>}
                          {event.shift && event.shift !== 'All' && <span className="text-[10px] text-slate-500">Shift {event.shift}</span>}
                          <span className={`text-[10px] capitalize ${TYPE_COLOR[event.type] || TYPE_COLOR.general}`}>{event.type}</span>
                          {event.ceu_hours && <span className="text-[10px] text-slate-500">· {event.ceu_hours}h CEU</span>}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {selectedEvent && <EventDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />}
      </AnimatePresence>
    </>
  );
}

export default function UpcomingBadge({ userShift }) {
  const [open, setOpen] = useState(false);
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: events = [] } = useQuery({
    queryKey: ['upcoming-events-badge', userShift],
    queryFn: async () => {
      const all = await base44.entities.Event.filter({}, 'date', 30);
      return all.filter(e => e.date >= today);
    },
    staleTime: 5 * 60 * 1000,
  });

  const filtered = events
    .filter(e => !e.shift || e.shift === 'All' || !userShift || e.shift === userShift)
    .slice(0, 10);

  const hasToday = filtered.some(e => e.date === today);
  const count = filtered.length;

  return (
    <>
      <motion.button
        whileTap={{ scale: 0.88 }}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 bg-slate-900/80 backdrop-blur-sm border border-white/10 rounded-xl px-2 py-1.5 shadow-lg hover:bg-slate-800/90 transition-colors"
      >
        <span className="text-sm">📅</span>
        {count > 0 && (
          <span className={`text-[11px] font-bold leading-none ${hasToday ? 'text-blue-300' : 'text-slate-400'}`}>
            {count}
          </span>
        )}
        {hasToday && (
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-70" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-400" />
          </span>
        )}
      </motion.button>

      {open && createPortal(
        <AnimatePresence>
          <EventsModal
            onClose={() => setOpen(false)}
            events={filtered}
            today={today}
            userShift={userShift}
          />
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}