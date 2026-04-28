import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isSameDay, addMonths, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Trash2, Wrench } from 'lucide-react';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { useApparatusData } from '../hooks/useApparatusData';
import { toast } from 'sonner';

export default function MaintenanceCalendar({ stations, currentUser }) {
  const isAdminByRank = useIsAdmin(currentUser);
  const isAdmin = isAdminByRank || currentUser?.role === 'admin';
  const queryClient = useQueryClient();
  const { categories } = useApparatusData();

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedApparatus, setSelectedApparatus] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMaintenance, setNewMaintenance] = useState({ title: '', description: '', type: 'routine' });

  const { data: maintenanceEvents = [] } = useQuery({
    queryKey: ['maintenance-events'],
    queryFn: () => base44.entities.Event.filter({ type: 'maintenance' }, '-date'),
    staleTime: 30 * 1000
  });

  const addMaintenanceMutation = useMutation({
    mutationFn: async (data) => {
      const year = data.date.getFullYear();
      const month = String(data.date.getMonth() + 1).padStart(2, '0');
      const day = String(data.date.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;

      return base44.entities.Event.create({
        title: data.title,
        description: data.description,
        date: dateString,
        type: 'maintenance',
        location: data.location
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-events'] });
      setNewMaintenance({ title: '', description: '', type: 'routine' });
      setShowAddModal(false);
      toast.success('Maintenance scheduled');
    }
  });

  const deleteMaintenanceMutation = useMutation({
    mutationFn: (id) => base44.entities.Event.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-events'] });
      toast.success('Maintenance removed');
    }
  });

  const handleAddMaintenance = async () => {
    if (!newMaintenance.title || !selectedDate || !selectedApparatus) {
      toast.error('Title, date, and apparatus are required');
      return;
    }

    const apparatus = categories.find(c => c.id === selectedApparatus);
    const location = apparatus?.name || '';

    addMaintenanceMutation.mutate({
      ...newMaintenance,
      date: selectedDate,
      location
    });
  };

  const handleDayClick = (day) => {
    setSelectedDate(day);
    if (isAdmin) {
      setShowAddModal(true);
    }
  };

  const renderHeader = () => (
    <div className="flex items-center justify-between mb-6">
      <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-2.5 hover:bg-white/5 rounded-xl border border-transparent hover:border-white/10 transition-all">
        <ChevronLeft className="w-5 h-5 text-slate-400" />
      </button>
      <h2 className="text-xl font-bold text-white bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">{format(currentMonth, 'MMMM yyyy')}</h2>
      <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2.5 hover:bg-white/5 rounded-xl border border-transparent hover:border-white/10 transition-all">
        <ChevronRight className="w-5 h-5 text-slate-400" />
      </button>
    </div>
  );

  const renderDays = () => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return (
      <div className="grid grid-cols-7 mb-2">
        {days.map(day => (
          <div key={day} className="text-center text-slate-400 text-sm font-medium py-2">{day}</div>
        ))}
      </div>
    );
  };

  const renderCells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const rows = [];
    let days = [];
    let day = startDate;

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        const cloneDay = day;
        const dayEvents = maintenanceEvents.filter(e => {
          const eventDate = new Date(e.date + 'T00:00:00');
          return isSameDay(eventDate, cloneDay);
        });
        const isToday = isSameDay(day, new Date());
        const isCurrentMonth = isSameMonth(day, monthStart);

        days.push(
          <div
            key={day.toString()}
            onClick={() => {
              if (isAdmin) handleDayClick(cloneDay);
            }}
            className={`min-h-[80px] md:min-h-[100px] p-1 border border-slate-700/50 transition-colors
              ${!isCurrentMonth ? 'bg-slate-900/50 text-slate-600' : 'bg-slate-800/30 hover:bg-slate-700/50'}
              ${isToday ? 'ring-2 ring-amber-500' : ''}
              ${isAdmin && isCurrentMonth ? 'cursor-pointer' : ''}`}
          >
            <div className={`text-sm font-medium mb-1 ${isToday ? 'text-amber-400' : isCurrentMonth ? 'text-white' : 'text-slate-600'}`}>
              {format(day, 'd')}
            </div>
            <div className="space-y-1">
              {dayEvents.slice(0, 2).map((event, idx) => (
                <div key={idx} className="text-xs bg-amber-600/80 text-white px-1 py-0.5 rounded truncate flex items-center gap-1">
                  <Wrench className="w-2.5 h-2.5 flex-shrink-0" />
                  {event.title}
                </div>
              ))}
              {dayEvents.length > 2 && (
                <div className="text-xs text-slate-400">+{dayEvents.length - 2} more</div>
              )}
            </div>
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(<div key={day.toString()} className="grid grid-cols-7">{days}</div>);
      days = [];
    }
    return <div>{rows}</div>;
  };

  const dayEvents = selectedDate ? maintenanceEvents.filter(e => {
    const eventDate = new Date(e.date + 'T00:00:00');
    return isSameDay(eventDate, selectedDate);
  }) : [];

  if (!isAdmin) {
    return (
      <div className="bg-slate-900/40 backdrop-blur-xl rounded-2xl border border-white/10 p-6 shadow-xl text-center text-slate-400">
        <p>Maintenance calendar is only available to administrators.</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/40 backdrop-blur-xl rounded-2xl border border-white/10 p-4 md:p-6 shadow-xl">
      {renderHeader()}
      {renderDays()}
      {renderCells()}

      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-xl">{selectedDate && format(selectedDate, 'MMMM d, yyyy')}</DialogTitle>
          </DialogHeader>

          {dayEvents.length > 0 && (
            <div className="space-y-2 mb-4">
              <h4 className="text-sm font-medium text-slate-400">Maintenance scheduled:</h4>
              {dayEvents.map((event) => (
                <div key={event.id} className="flex items-center justify-between bg-slate-800/50 backdrop-blur-sm rounded-xl p-3 border border-white/5">
                  <div>
                    <p className="font-medium flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-amber-400" />
                      {event.title}
                    </p>
                    {event.description && <p className="text-sm text-slate-400 mt-1">{event.description}</p>}
                    {event.location && <p className="text-xs text-slate-500 mt-1">{event.location}</p>}
                  </div>
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    onClick={() => deleteMaintenanceMutation.mutate(event.id)} 
                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <h4 className="text-sm font-medium text-slate-400">Schedule maintenance:</h4>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Apparatus</label>
              <Select value={selectedApparatus} onValueChange={setSelectedApparatus}>
                <SelectTrigger className="bg-slate-800/50 border-white/10">
                  <SelectValue placeholder="Select apparatus..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {categories.map(cat => (
                    <SelectItem key={cat.id} value={cat.id} className="text-white">
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Input
              placeholder="Maintenance title"
              value={newMaintenance.title}
              onChange={(e) => setNewMaintenance({ ...newMaintenance, title: e.target.value })}
              className="bg-slate-800/50 border-white/10 focus:border-amber-500/50"
            />
            <Textarea
              placeholder="Description"
              value={newMaintenance.description}
              onChange={(e) => setNewMaintenance({ ...newMaintenance, description: e.target.value })}
              className="bg-slate-800/50 border-white/10 focus:border-amber-500/50"
            />
            <Button onClick={handleAddMaintenance} className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 shadow-lg shadow-amber-500/25">
              <Plus className="w-4 h-4 mr-2" /> Schedule Maintenance
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}