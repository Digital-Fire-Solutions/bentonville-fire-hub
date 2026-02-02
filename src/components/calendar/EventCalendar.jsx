import React, { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth, isSameDay, addMonths, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Trash2, Clock, MapPin, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { motion, AnimatePresence } from 'framer-motion';
import NotificationService from '../notifications/NotificationService';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';

export default function EventCalendar({ events, isAdmin, onAddEvent, onDeleteEvent, eventType = 'general' }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [newEvent, setNewEvent] = useState({ title: '', description: '', time: '', location: '', specialty_team: '' });
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const user = await base44.auth.me();
        setCurrentUser(user);
      } catch (e) {}
    };
    fetchUser();
  }, []);

  const { data: userPreferences } = useQuery({
    queryKey: ['user-prefs', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const userSpecialtyTeam = userPreferences?.specialty_team;
  
  const filteredEvents = events.filter(e => {
    if (e.type !== eventType) return false;
    // If event has a specialty_team restriction, only show to users in that team
    if (e.specialty_team && e.specialty_team !== userSpecialtyTeam) return false;
    return true;
  });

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
        const dayEvents = filteredEvents.filter(e => {
          const eventDate = new Date(e.date + 'T00:00:00');
          return isSameDay(eventDate, cloneDay);
        });
        const isToday = isSameDay(day, new Date());
        const isCurrentMonth = isSameMonth(day, monthStart);

        days.push(
          <div
            key={day.toString()}
            onClick={() => { 
              setSelectedDate(cloneDay); 
              if (isAdmin) {
                setShowAddModal(true);
              } else if (dayEvents.length > 0) {
                setShowViewModal(true);
              }
            }}
            className={`min-h-[80px] md:min-h-[100px] p-1 border border-slate-700/50 cursor-pointer transition-colors
              ${!isCurrentMonth ? 'bg-slate-900/50 text-slate-600' : 'bg-slate-800/30 hover:bg-slate-700/50'}
              ${isToday ? 'ring-2 ring-red-500' : ''}`}
          >
            <div className={`text-sm font-medium mb-1 ${isToday ? 'text-red-400' : isCurrentMonth ? 'text-white' : 'text-slate-600'}`}>
              {format(day, 'd')}
            </div>
            <div className="space-y-1">
              {dayEvents.slice(0, 2).map((event, idx) => (
                <div key={idx} className="text-xs bg-red-600/80 text-white px-1 py-0.5 rounded truncate">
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

  const handleAddEvent = async () => {
    if (newEvent.title && selectedDate) {
      // Create date string in local timezone
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;
      
      const eventData = {
        ...newEvent,
        date: dateString,
        type: eventType
      };
      await onAddEvent(eventData);
      
      // Send notification to subscribed users
      const dateStr = format(selectedDate, 'MMMM d, yyyy');
      await NotificationService.sendEventNotification(
        'New Event Added',
        `${newEvent.title} on ${dateStr}${newEvent.time ? ` at ${newEvent.time}` : ''}`
      );
      
      setNewEvent({ title: '', description: '', time: '', location: '', specialty_team: '' });
      setShowAddModal(false);
    }
  };

  const dayEvents = selectedDate ? filteredEvents.filter(e => {
    const eventDate = new Date(e.date + 'T00:00:00');
    return isSameDay(eventDate, selectedDate);
  }) : [];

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
              <h4 className="text-sm font-medium text-slate-400">Events on this day:</h4>
              {dayEvents.map((event) => (
                <div key={event.id} className="flex items-center justify-between bg-slate-800/50 backdrop-blur-sm rounded-xl p-3 border border-white/5">
                  <div>
                    <p className="font-medium">{event.title}</p>
                    {event.time && <p className="text-sm text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" />{event.time}</p>}
                    {event.location && <p className="text-sm text-slate-400 flex items-center gap-1"><MapPin className="w-3 h-3" />{event.location}</p>}
                  </div>
                  {isAdmin && (
                    <Button size="icon" variant="ghost" onClick={() => onDeleteEvent(event.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {isAdmin && (
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-slate-400">Add new event:</h4>
              <Input
                placeholder="Event title"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                className="bg-slate-800/50 border-white/10 focus:border-amber-500/50"
              />
              <Input
                placeholder="Time (e.g., 9:00 AM)"
                value={newEvent.time}
                onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })}
                className="bg-slate-800/50 border-white/10 focus:border-amber-500/50"
              />
              <Input
                placeholder="Location"
                value={newEvent.location}
                onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                className="bg-slate-800/50 border-white/10 focus:border-amber-500/50"
              />
              <div className="space-y-2">
                <Label className="text-slate-300 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400" />
                  Specialty Team (Optional)
                </Label>
                <Select
                  value={newEvent.specialty_team || ''}
                  onValueChange={(value) => setNewEvent({ ...newEvent, specialty_team: value })}
                >
                  <SelectTrigger className="bg-slate-800/50 border-white/10 text-white">
                    <SelectValue placeholder="All personnel" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value={null} className="text-white">All Personnel</SelectItem>
                    <SelectItem value="TRT" className="text-white">TRT Only</SelectItem>
                    <SelectItem value="Hazmat" className="text-white">Hazmat Only</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500">Event will only be visible to selected specialty team members</p>
              </div>
              <Textarea
                placeholder="Description"
                value={newEvent.description}
                onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                className="bg-slate-800/50 border-white/10 focus:border-amber-500/50"
              />
              <Button onClick={handleAddEvent} className="w-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 shadow-lg shadow-amber-500/25">
                <Plus className="w-4 h-4 mr-2" /> Add Event
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* View Events Modal for non-admins */}
      <Dialog open={showViewModal} onOpenChange={setShowViewModal}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-md sm:max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="text-xl">{selectedDate && format(selectedDate, 'MMMM d, yyyy')}</DialogTitle>
          </DialogHeader>
          
          {dayEvents.length > 0 ? (
            <div className="space-y-3">
              {dayEvents.map((event) => (
                <div key={event.id} className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-4 space-y-2 border border-white/5">
                  <h3 className="font-semibold text-lg">{event.title}</h3>
                  {event.time && (
                    <p className="text-sm text-slate-300 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400" />
                      {event.time}
                    </p>
                  )}
                  {event.location && (
                    <p className="text-sm text-slate-300 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-amber-400" />
                      {event.location}
                    </p>
                  )}
                  {event.description && (
                    <p className="text-sm text-slate-400 mt-2 pt-2 border-t border-white/5">
                      {event.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-400 text-center py-4">No events on this day.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}