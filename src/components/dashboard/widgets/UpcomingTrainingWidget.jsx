import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Calendar, Clock, ArrowRight } from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import GlassCard from '@/components/ui/GlassCard';

export default function UpcomingTrainingWidget({ currentUser }) {
  const { data: events = [] } = useQuery({
    queryKey: ['upcoming-events', currentUser?.email],
    queryFn: () => base44.entities.Event.filter({ type: 'training' }),
    enabled: !!currentUser
  });

  const upcomingEvents = events
    .filter(e => new Date(e.date) >= new Date())
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 3);

  return (
    <Link to={createPageUrl('Training')} className="block h-full">
      <GlassCard padding="p-5" className="h-full hover:border-emerald-500/40 transition-all cursor-pointer">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-emerald-400" />
            </div>
            <h3 className="font-semibold text-white text-sm">Upcoming Training</h3>
          </div>
          <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded-full">
            {upcomingEvents.length}
          </span>
        </div>

        {upcomingEvents.length > 0 ? (
          <div className="space-y-2">
            {upcomingEvents.map((event, idx) => (
              <div key={event.id} className="bg-slate-800/40 rounded-lg p-3 border border-slate-700/50">
                <p className="text-xs text-slate-300 font-medium truncate">{event.title}</p>
                <div className="flex items-center gap-2 mt-2">
                  <Clock className="w-3 h-3 text-slate-500" />
                  <span className="text-[10px] text-slate-400">
                    {format(new Date(event.date), 'MMM d, h:mm a')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-400 text-xs">No upcoming training scheduled</p>
        )}

        <div className="mt-4 pt-3 border-t border-slate-700/50 flex items-center justify-between">
          <span className="text-xs text-slate-400">View all training</span>
          <ArrowRight className="w-3 h-3 text-emerald-400" />
        </div>
      </GlassCard>
    </Link>
  );
}