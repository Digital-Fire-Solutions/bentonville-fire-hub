import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, X, Filter, Calendar, Clock, MapPin, User, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import GlassCard from '../ui/GlassCard';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, isToday, getDay, addMonths, subMonths } from 'date-fns';
import { toast } from 'sonner';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';

const SHIFT_COLORS = {
  A: 'bg-blue-500/80 border-blue-400/50',
  B: 'bg-red-500/80 border-red-400/50',
  C: 'bg-green-500/80 border-green-400/50',
  D: 'bg-orange-500/80 border-orange-400/50',
  E: 'bg-cyan-500/80 border-cyan-400/50',
  F: 'bg-pink-500/80 border-pink-400/50',
  All: 'bg-purple-500/80 border-purple-400/50',
};
const SHIFT_BADGE = {
  A: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  B: 'bg-red-500/20 text-red-300 border-red-500/30',
  C: 'bg-green-500/20 text-green-300 border-green-500/30',
  D: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  E: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  F: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
  All: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
};
const TYPE_COLORS = {
  training: 'bg-emerald-500/80',
  afa: 'bg-blue-500/80',
  general: 'bg-slate-500/80',
};

export default function TrainingCalendar({ isAdmin, currentUser }) {
  const { platoons } = usePlatoonOptions();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [shiftFilter, setShiftFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('all');
  const [form, setForm] = useState({ title: '', description: '', date: '', time: '', end_time: '', location: '', shift: 'All', type: 'training', training_type: 'General', ceu_hours: '', instructor: '' });
  const queryClient = useQueryClient();

  const { data: events = [] } = useQuery({
    queryKey: ['training-events-all'],
    queryFn: () => base44.entities.Event.filter({ type: ['training', 'afa', 'general'] })
  });

  const addMutation = useMutation({
    mutationFn: (data) => base44.entities.Event.create({ ...data, ceu_hours: data.ceu_hours ? parseFloat(data.ceu_hours) : undefined }),
    onSuccess: () => { queryClient.invalidateQueries(['training-events-all']); setShowAddModal(false); toast.success('Event added'); setForm({ title: '', description: '', date: '', time: '', end_time: '', location: '', shift: 'All', type: 'training', training_type: 'General', ceu_hours: '', instructor: '' }); }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Event.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['training-events-all'])
  });

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPadding = getDay(monthStart);

  const filteredEvents = events.filter(e => {
    if (shiftFilter !== 'All' && e.shift && e.shift !== 'All' && e.shift !== shiftFilter) return false;
    if (typeFilter !== 'all' && e.type !== typeFilter) return false;
    return true;
  });

  const getEventsForDay = (day) => filteredEvents.filter(e => e.date && isSameDay(new Date(e.date + 'T12:00:00'), day));

  const selectedDayEvents = selectedDay ? getEventsForDay(selectedDay) : [];

  const upcomingEvents = filteredEvents
    .filter(e => e.date && new Date(e.date + 'T12:00:00') >= new Date())
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <span className="text-sm text-slate-400">Shift:</span>
          {['All', ...platoons].map(s => (
            <button key={s} onClick={() => setShiftFilter(s)} className={`px-3 py-1 rounded-full text-sm font-semibold border transition-all ${shiftFilter === s ? SHIFT_BADGE[s] + ' border opacity-100' : 'bg-slate-800 text-slate-400 border-slate-700 opacity-60 hover:opacity-80'}`}>{s}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-slate-400">Type:</span>
          {[['all', 'All'], ['training', 'Training'], ['afa', 'AFA']].map(([v, l]) => (
            <button key={v} onClick={() => setTypeFilter(v)} className={`px-3 py-1 rounded-full text-sm border transition-all ${typeFilter === v ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-slate-800 text-slate-400 border-slate-700 hover:border-slate-600'}`}>{l}</button>
          ))}
          {isAdmin && (
            <Button size="sm" onClick={() => setShowAddModal(true)} className="ml-auto bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-1" /> Add Event
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Calendar */}
        <div className="lg:col-span-2">
          <GlassCard padding="p-4">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                <ChevronLeft className="w-5 h-5 text-slate-300" />
              </button>
              <h2 className="text-lg font-bold text-white">{format(currentMonth, 'MMMM yyyy')}</h2>
              <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                <ChevronRight className="w-5 h-5 text-slate-300" />
              </button>
            </div>

            {/* Day headers */}
            <div className="grid grid-cols-7 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} className="text-center text-xs font-semibold text-slate-500 py-1">{d}</div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-px">
              {Array(startPadding).fill(null).map((_, i) => <div key={`pad-${i}`} />)}
              {calDays.map(day => {
                const dayEvents = getEventsForDay(day);
                const isSelected = selectedDay && isSameDay(day, selectedDay);
                const isCurrentDay = isToday(day);
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDay(isSelected ? null : day)}
                    className={`min-h-[52px] p-1 rounded-lg text-left transition-all ${isSelected ? 'bg-emerald-500/20 ring-1 ring-emerald-500/50' : isCurrentDay ? 'bg-blue-500/10' : 'hover:bg-white/5'}`}
                  >
                    <span className={`text-xs font-semibold block text-center mb-1 w-6 h-6 rounded-full flex items-center justify-center mx-auto ${isCurrentDay ? 'bg-blue-500 text-white' : 'text-slate-300'}`}>
                      {format(day, 'd')}
                    </span>
                    <div className="space-y-0.5">
                      {dayEvents.slice(0, 2).map(e => (
                        <div key={e.id} className={`text-[9px] px-1 py-0.5 rounded text-white truncate ${SHIFT_COLORS[e.shift || 'All']}`}>
                          {e.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && <div className="text-[9px] text-slate-400 text-center">+{dayEvents.length - 2}</div>}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-white/5">
              {Object.entries(SHIFT_COLORS).map(([s, c]) => (
                <div key={s} className="flex items-center gap-1.5">
                  <div className={`w-3 h-3 rounded-sm ${c}`} />
                  <span className="text-xs text-slate-400">Shift {s}</span>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Selected day detail */}
          {selectedDay && (
            <GlassCard padding="p-4" className="mt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-white">{format(selectedDay, 'EEEE, MMMM d, yyyy')}</h3>
                <button onClick={() => setSelectedDay(null)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              {selectedDayEvents.length === 0 ? (
                <p className="text-slate-400 text-sm">No events this day</p>
              ) : (
                <div className="space-y-3">
                  {selectedDayEvents.map(e => (
                    <div key={e.id} className="bg-slate-800/50 rounded-xl p-3 border border-white/5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-white">{e.title}</p>
                          {e.description && <p className="text-xs text-slate-400 mt-1">{e.description}</p>}
                          <div className="flex flex-wrap gap-2 mt-2">
                            {e.time && <span className="flex items-center gap-1 text-xs text-slate-400"><Clock className="w-3 h-3" />{e.time}{e.end_time && ` - ${e.end_time}`}</span>}
                            {e.location && <span className="flex items-center gap-1 text-xs text-slate-400"><MapPin className="w-3 h-3" />{e.location}</span>}
                            {e.instructor && <span className="flex items-center gap-1 text-xs text-slate-400"><User className="w-3 h-3" />{e.instructor}</span>}
                          </div>
                          <div className="flex gap-2 mt-2">
                            {e.shift && <span className={`text-xs px-2 py-0.5 rounded-full border ${SHIFT_BADGE[e.shift || 'All']}`}>Shift {e.shift}</span>}
                            {e.ceu_hours && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">{e.ceu_hours} CEU hrs</span>}
                            {e.training_type && <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">{e.training_type}</span>}
                          </div>
                        </div>
                        {isAdmin && (
                          <button onClick={() => deleteMutation.mutate(e.id)} className="text-slate-600 hover:text-red-400">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {isAdmin && (
                <Button size="sm" className="mt-3 bg-emerald-600 hover:bg-emerald-700" onClick={() => { setForm(f => ({ ...f, date: format(selectedDay, 'yyyy-MM-dd') })); setShowAddModal(true); }}>
                  <Plus className="w-4 h-4 mr-1" /> Add to This Day
                </Button>
              )}
            </GlassCard>
          )}
        </div>

        {/* Upcoming events sidebar */}
        <div>
          <GlassCard padding="p-4">
            <h3 className="font-semibold text-white mb-3 flex items-center gap-2"><Calendar className="w-4 h-4 text-emerald-400" /> Upcoming</h3>
            {upcomingEvents.length === 0 ? (
              <p className="text-slate-400 text-sm">No upcoming events</p>
            ) : (
              <div className="space-y-3">
                {upcomingEvents.map(e => (
                  <div key={e.id} className="border-l-2 border-emerald-500/50 pl-3">
                    <p className="text-white font-medium text-sm">{e.title}</p>
                    <p className="text-xs text-slate-400">{format(new Date(e.date + 'T12:00:00'), 'EEE, MMM d')}{e.time && ` · ${e.time}`}</p>
                    <div className="flex gap-1 mt-1">
                      {e.shift && <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${SHIFT_BADGE[e.shift || 'All']}`}>Shift {e.shift}</span>}
                      {e.ceu_hours && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">{e.ceu_hours}h CEU</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </div>

      {/* Add Event Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white max-w-lg w-[95vw] max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader><DialogTitle>Add Training Event</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="e.g., Pump Operations, Trauma Assessment" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Date</Label>
                <Input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
              <div>
                <Label>Event Type</Label>
                <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="training" className="text-white">BFD Training</SelectItem>
                    <SelectItem value="afa" className="text-white">AFA/IFSTA Class</SelectItem>
                    <SelectItem value="general" className="text-white">General</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Start Time</Label>
                <Input type="time" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
              <div>
                <Label>End Time</Label>
                <Input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Shift</Label>
                <Select value={form.shift} onValueChange={v => setForm({ ...form, shift: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {['All', ...platoons].map(s => <SelectItem key={s} value={s} className="text-white">Shift {s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>CEU Hours</Label>
                <Input type="number" step="0.5" min="0" value={form.ceu_hours} onChange={e => setForm({ ...form, ceu_hours: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="0" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Training Category</Label>
                <Select value={form.training_type} onValueChange={v => setForm({ ...form, training_type: v })}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    {['EMS', 'Fire', 'HazMat', 'TRT', 'General', 'Leadership'].map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Instructor</Label>
                <Input value={form.instructor} onChange={e => setForm({ ...form, instructor: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="Name" />
              </div>
            </div>
            <div>
              <Label>Location</Label>
              <Input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="Station, classroom, etc." />
            </div>
            <div>
              <Label>Description</Label>
              <Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="bg-slate-800 border-slate-700 text-white mt-1" placeholder="Brief description..." />
            </div>
            <Button onClick={() => addMutation.mutate(form)} disabled={!form.title || !form.date || addMutation.isPending} className="w-full bg-emerald-600 hover:bg-emerald-700">
              {addMutation.isPending ? 'Adding...' : 'Add Event'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}