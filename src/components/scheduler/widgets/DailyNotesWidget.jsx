import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { X, ChevronDown, ChevronUp, GripHorizontal, Plus } from 'lucide-react';

export default function DailyNotesWidget({
  notes,
  isAdmin,
  currentUser,
  onCreateNote,
  onDeleteNote,
  collapsed,
  onToggleCollapse
}) {
  const [showAddNote, setShowAddNote] = useState(false);
  const [noteContent, setNoteContent] = useState('');

  const handleAddNote = () => {
    if (!noteContent.trim()) return;
    onCreateNote(noteContent);
    setNoteContent('');
    setShowAddNote(false);
  };

  return (
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 flex flex-col">
      <div className="p-2 border-b border-slate-700/50 flex items-center justify-between flex-shrink-0">
        <h3 className="text-xs font-semibold">Daily Notes</h3>
        {isAdmin && (
          <Button size="sm" onClick={() => setShowAddNote(!showAddNote)} className="bg-blue-600 hover:bg-blue-700 h-6 px-2 text-[10px]">
            <Plus className="w-3 h-3" />
          </Button>
        )}
      </div>

      <div className="p-2 space-y-2 overflow-y-auto flex-1 max-h-80">
          {showAddNote && (
            <div className="bg-slate-700/50 p-2 rounded border border-slate-600">
              <Textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Add a note for today..."
                className="bg-slate-800/50 border-slate-600 text-white text-xs min-h-[60px] mb-2"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleAddNote} className="flex-1 bg-blue-600 hover:bg-blue-700 h-7 text-xs">
                  Add Note
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setShowAddNote(false); setNoteContent(''); }} className="h-7 text-xs">
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {notes.length === 0 ? (
            <p className="text-slate-500 text-[10px]">No notes for today</p>
          ) : (
            notes.map(note => (
              <div key={note.id} className="bg-slate-700/50 p-2 rounded border border-slate-600">
                <div className="flex items-start justify-between mb-1">
                  <span className="text-xs font-medium text-white">{note.author_name}</span>
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-5 w-5 p-0 hover:bg-red-500/20"
                      onClick={() => onDeleteNote(note.id)}
                    >
                      <X className="w-3 h-3 text-red-400" />
                    </Button>
                  )}
                </div>
                <p className="text-xs text-slate-300 whitespace-pre-wrap">{note.content}</p>
                <div className="text-[9px] text-slate-500 mt-1">
                  {new Date(note.created_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))
          )}
        </div>
    </div>
  );
}