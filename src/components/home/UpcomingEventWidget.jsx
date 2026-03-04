import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Clock, MapPin, Users, BookOpen, X, ChevronRight } from 'lucide-react';
import { format, parseISO, isAfter, startOfDay } from 'date-fns';

const TYPE_COLORS = {
  training:    'bg-blue-500/20 text-blue-300 border-blue-500/30',
  general:     'bg-slate-500/20 text-slate-300 border-slate-500/30',
  afa:         'bg-purple-500/20 text-purple-300 border-purple-500/30',
  maintenance: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
};

function EventDetailModal({ event, onClose }) {
  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative bg-slate-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm p-5"
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0">
            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border mb-2 inline-block ${TYPE_COLORS[event.type] || TYPE_COLORS.general}`}>
              {event.type}
            </span>
            <h3 className="text-white font-bold text-base leading-tight">{event.title}</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg ml-2 flex-shrink-0">
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="space-y-2 text-sm text-slate-300">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <span>{format(parseISO(event.date), 'EEEE, MMMM d, yyyy')}</span>
          </div>
          {event.time && (
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>{event.time}{event.end_time ? ` – ${event.end_time}` : ''}</span>
            </div>
          )}
          {event.location && (
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>{event.location}</span>
            </div>
          )}
          {event.shift && event.shift !== 'All' && (
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>Shift {event.shift}</span>
            </div>
          )}
          {event.ceu_hours && (
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>{event.ceu_hours} CEU hours — {event.training_type}</span>
            </div>
          )}
          {event.instructor && (
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>Instructor: {event.instructor}</span>
            </div>
          )}
        </div>

        {event.description && (
          <div className="mt-4 pt-4 border-t border-white/5">
            <p className="text-slate-400 text-sm leading-relaxed">{event.description}</p>
          </div>
        )}
      </motion.div>
    </div>
  );
}

export default function UpcomingEventWidget({ userShift }) {
  const [selectedEvent, setSelectedEvent] = useState(null);

  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['upcoming-events', userShift],
    queryFn: async () => {
      const all = await base44.entities.Event.filter({}, 'date', 20);
      return all.filter(e => e.date >= today);
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  // Filter by shift: show events for user's shift OR for "All" shifts
  const filtered = events.filter(e => {
    if (!e.shift || e.shift === 'All') return true;
    if (!userShift) return true;
    return e.shift === userShift;
  }).slice(0, 4);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-white text-sm font-bold">Upcoming</span>
        {userShift && (
          <span className="text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 px-1.5 py-0.5 rounded">
            Shift {userShift}
          </span>
        )}
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto">
        {isLoading && <p className="text-slate-500 text-xs text-center py-4">Loading...</p>}
        {!isLoading && filtered.length === 0 && (
          <p className="text-slate-500 text-xs text-center py-6">No upcoming events</p>
        )}
        {filtered.map(event => {
          const isToday = event.date === today;
          return (
            <button
              key={event.id}
              onClick={() => setSelectedEvent(event)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-900/60 border border-white/5 hover:border-white/15 hover:bg-slate-800/60 transition-all text-left group"
            >
              {/* Date block */}
              <div className={`flex-shrink-0 w-9 h-9 rounded-lg flex flex-col items-center justify-center ${isToday ? 'bg-blue-500/30 border border-blue-500/40' : 'bg-slate-800/80 border border-white/5'}`}>
                <span className="text-[9px] font-bold uppercase text-slate-500 leading-none">
                  {format(parseISO(event.date), 'MMM')}
                </span>
                <span className={`text-sm font-bold leading-none ${isToday ? 'text-blue-300' : 'text-white'}`}>
                  {format(parseISO(event.date), 'd')}
                </span>
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold truncate leading-tight">{event.title}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {isToday && <span className="text-[9px] font-bold text-blue-400 uppercase">Today</span>}
                  <span className={`text-[9px] uppercase font-semibold px-1 py-0.5 rounded border ${TYPE_COLORS[event.type] || TYPE_COLORS.general}`}>
                    {event.type}
                  </span>
                  {event.ceu_hours && <span className="text-[9px] text-emerald-400">{event.ceu_hours}h CEU</span>}
                </div>
              </div>

              <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 flex-shrink-0 transition-colors" />
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {selectedEvent && (
          <EventDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}