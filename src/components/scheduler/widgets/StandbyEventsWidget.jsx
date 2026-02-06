import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { X, ChevronDown, ChevronUp, GripHorizontal, Info } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { format } from 'date-fns';

export default function StandbyEventsWidget({
  events,
  isAdmin,
  currentUser,
  onCreateEvent,
  onDeleteEvent,
  onSignup,
  getDisplayName,
  collapsed,
  onToggleCollapse
}) {
  const [selectedEvent, setSelectedEvent] = useState(null);
  const getRoleLabel = (role) => {
    const labels = {
      captain: 'Captain',
      engineer: 'Engineer',
      firefighter: 'Firefighter',
      paramedic: 'Paramedic',
      emt: 'EMT'
    };
    return labels[role] || role;
  };

  return (
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 flex flex-col">
      <div className="p-2 border-b border-slate-700/50 flex flex-col md:flex-row md:items-center md:justify-between gap-2 flex-shrink-0">
        <h3 className="text-xs font-semibold">Standby</h3>
        {isAdmin && (
          <Button size="sm" onClick={onCreateEvent} className="bg-amber-600 hover:bg-amber-700 h-6 px-2 text-[10px] w-full md:w-auto">
            + Event
          </Button>
        )}
      </div>

      <div className="p-2 space-y-2 overflow-y-auto flex-1 max-h-48">
          {events.length === 0 ? (
            <p className="text-slate-500 text-[10px]">No standby events</p>
          ) : (
            events.map(event => {
              const filledRoles = event.signups?.reduce((acc, s) => {
                acc[s.role] = (acc[s.role] || 0) + 1;
                return acc;
              }, {}) || {};
              
              return (
                <div key={event.id} className="bg-amber-500/10 border border-amber-500/30 p-2 rounded">
                  <div className="flex items-start justify-between mb-1">
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5">
                        <div className="text-white text-xs font-medium">{event.event_name}</div>
                        <button
                          onClick={() => setSelectedEvent(event)}
                          className="p-0.5 hover:bg-amber-500/20 rounded transition-colors"
                          title="View details"
                        >
                          <Info className="w-3 h-3 text-amber-400" />
                        </button>
                      </div>
                      <div className="text-[10px] text-amber-300 mt-0.5">
                        {event.signups?.length || 0}/{event.personnel_needed} filled • {event.start_time}-{event.end_time}
                      </div>
                      {event.location && (
                        <div className="text-[10px] text-amber-200/70">📍 {event.location}</div>
                      )}
                    </div>
                    {isAdmin && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-5 w-5 p-0 hover:bg-red-500/20"
                        onClick={() => onDeleteEvent(event)}
                      >
                        <X className="w-3 h-3 text-red-400" />
                      </Button>
                    )}
                  </div>
                  
                  {event.roles_needed?.length > 0 && (
                    <div className="space-y-1 mt-2">
                      {event.roles_needed.map(role => {
                        const filled = filledRoles[role] >= 1;
                        const signup = event.signups?.find(s => s.role === role);
                        const isMySignup = signup?.employee_email === currentUser?.email;
                        
                        return (
                          <div key={role} className="flex items-center justify-between text-[10px]">
                            <span className="capitalize text-amber-200">{getRoleLabel(role)}</span>
                            {filled ? (
                              <span className={`text-[10px] ${isMySignup ? 'text-green-400 font-semibold' : 'text-amber-300'}`}>
                                ✓ {getDisplayName(signup.employee_email, signup.employee_name)}
                              </span>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => onSignup(event, role)}
                                className="h-5 px-1.5 bg-green-600 hover:bg-green-700 text-[9px]"
                              >
                                Sign Up
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

      {/* Event Details Dialog */}
      <Dialog open={!!selectedEvent} onOpenChange={() => setSelectedEvent(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
          <DialogHeader>
            <DialogTitle>Standby Event Details</DialogTitle>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-4 py-2">
              <div>
                <h3 className="text-lg font-semibold text-amber-400">{selectedEvent.event_name}</h3>
                {selectedEvent.location && (
                  <p className="text-sm text-slate-300 mt-1">📍 {selectedEvent.location}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500 uppercase">Start Time</p>
                  <p className="text-sm text-white">{selectedEvent.start_time}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 uppercase">End Time</p>
                  <p className="text-sm text-white">{selectedEvent.end_time}</p>
                </div>
              </div>

              {selectedEvent.description && (
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-1">Description</p>
                  <p className="text-sm text-slate-300">{selectedEvent.description}</p>
                </div>
              )}

              <div>
                <p className="text-xs text-slate-500 uppercase mb-1">Personnel</p>
                <p className="text-sm text-white">
                  {selectedEvent.signups?.length || 0} / {selectedEvent.personnel_needed} filled
                </p>
              </div>

              {selectedEvent.roles_needed?.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 uppercase mb-2">Roles Needed</p>
                  <div className="space-y-1.5">
                    {selectedEvent.roles_needed.map(role => {
                      const signup = selectedEvent.signups?.find(s => s.role === role);
                      return (
                        <div key={role} className="flex items-center justify-between bg-slate-800/50 p-2 rounded border border-slate-700/50">
                          <span className="text-sm text-slate-300 capitalize">{getRoleLabel(role)}</span>
                          {signup ? (
                            <span className="text-sm text-green-400 font-medium">
                              ✓ {getDisplayName(signup.employee_email, signup.employee_name)}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">Open</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="border-t border-slate-700 pt-3 mt-4">
                <p className="text-xs text-slate-500 uppercase mb-1">Created</p>
                <p className="text-sm text-slate-300">
                  {format(new Date(selectedEvent.created_date), 'MMM d, yyyy h:mm a')}
                </p>
                {selectedEvent.created_by && (
                  <p className="text-xs text-slate-500 mt-1">by {selectedEvent.created_by}</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}