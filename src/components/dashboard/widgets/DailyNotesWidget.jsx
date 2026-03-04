import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { FileText, Plus } from 'lucide-react';
import { format } from 'date-fns';
import GlassCard from '@/components/ui/GlassCard';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function DailyNotesWidget() {
  const { data: notes = [] } = useQuery({
    queryKey: ['daily-notes-widget'],
    queryFn: () => base44.entities.DailyNote.list(),
    staleTime: 5 * 60 * 1000
  });

  const today = new Date().toISOString().split('T')[0];
  const todayNotes = notes.filter(n => n.note_date === today).slice(0, 2);

  return (
    <GlassCard padding="p-5" className="h-full">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
            <FileText className="w-4 h-4 text-violet-400" />
          </div>
          <h3 className="font-semibold text-white text-sm">Daily Notes</h3>
        </div>
      </div>

      {todayNotes.length > 0 ? (
        <div className="space-y-2">
          {todayNotes.map(note => (
            <div key={note.id} className="bg-slate-800/40 rounded-lg p-2 border border-slate-700/50">
              <p className="text-[10px] font-medium text-slate-300 line-clamp-2">{note.content}</p>
              <p className="text-[8px] text-slate-500 mt-1">{format(new Date(note.created_date), 'h:mm a')}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-400 text-xs">No notes added today</p>
      )}

      <Link to={createPageUrl('EmployeeScheduler')} className="mt-3 pt-3 border-t border-slate-700/50 flex items-center justify-center">
        <button className="text-xs text-violet-400 font-medium flex items-center gap-1 hover:text-violet-300">
          <Plus className="w-3 h-3" /> Add Note
        </button>
      </Link>
    </GlassCard>
  );
}