import React from 'react';
import { Button } from '@/components/ui/button';
import { X, ChevronDown, ChevronUp, GripHorizontal } from 'lucide-react';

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
    <div className="bg-slate-800/50 rounded-lg border border-slate-700 h-full flex flex-col">
      <div className="p-2 border-b border-slate-700/50 flex items-center justify-between cursor-move flex-shrink-0">
        <div className="flex items-center gap-2">
          <GripHorizontal className="w-4 h-4 text-slate-500" />
          <h3 className="text-xs font-semibold whitespace-nowrap">Standby Events</h3>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {isAdmin && (
            <Button size="sm" onClick={onCreateEvent} className="bg-amber-600 hover:bg-amber-700 h-6 px-2 text-[10px]">
              + Event
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onToggleCollapse} className="h-6 w-6 p-0">
            {collapsed ? <ChevronDown className="w-3 h-3 rotate-90" /> : <ChevronUp className="w-3 h-3 -rotate-90" />}
          </Button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-2 space-y-2 overflow-y-auto flex-1">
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
                      <div className="text-white text-xs font-medium">{event.event_name}</div>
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
      )}
    </div>
  );
}