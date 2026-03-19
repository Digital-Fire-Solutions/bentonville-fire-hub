import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { base44 } from '@/api/base44Client';
import { format, parseISO, isBefore, startOfDay } from 'date-fns';
import ShiftCalendarPicker from '../ShiftCalendarPicker';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, DollarSign, Clock, MapPin, Zap, Users } from 'lucide-react';
import { toast } from 'sonner';

export default function QuickOTWidget({ isAdmin, currentUser }) {
  const [filter, setFilter] = useState('all'); // 'all', 'shift', 'standby'
  const queryClient = useQueryClient();

  const { data: openShifts = [] } = useQuery({
    queryKey: ['open-shifts-ot'],
    queryFn: async () => {
      // Get both 'open' status AND shifts with no employee assigned
      const [openStatus, noEmployee] = await Promise.all([
        base44.entities.EmployeeShift.filter({ status: 'open' }),
        base44.entities.EmployeeShift.filter({ employee_email: null })
      ]);
      const combined = [...openStatus];
      noEmployee.forEach(s => {
        if (!combined.find(x => x.id === s.id)) combined.push(s);
      });
      return combined.filter(s => !isBefore(parseISO(s.start_date), startOfDay(new Date())));
    },
    refetchInterval: 30000
  });

  const { data: standbyEvents = [] } = useQuery({
    queryKey: ['standby-events'],
    queryFn: async () => {
      const events = await base44.entities.StandbyEvent.list();
      return events.filter(e => {
        // Show standby events that still have open role slots
        const filledCount = (e.signups || []).length;
        const needed = e.personnel_needed || 1;
        return filledCount < needed && !isBefore(parseISO(e.date), startOfDay(new Date()));
      });
    },
    refetchInterval: 30000
  });

  const { data: stations = [] } = useQuery({
    queryKey: ['stations'],
    queryFn: () => base44.entities.Station.list(),
    staleTime: 5 * 60 * 1000
  });

  // Admin: post an open shift
  const [showPostShift, setShowPostShift] = useState(false);
  const [postForm, setPostForm] = useState({ date: '', start_time: '07:00', end_time: '19:00', role: 'firefighter', station: '' });

  const postShiftMutation = useMutation({
    mutationFn: async (data) => {
      await base44.entities.EmployeeShift.create({
        start_date: data.date,
        end_date: data.date,
        start_time: data.start_time,
        end_time: data.end_time,
        role: data.role,
        station: data.station,
        status: 'open',
        shift_type: 'OT',
        employee_email: '',
        employee_name: 'Open'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['open-shifts-ot'] });
      queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
      toast.success('Open shift posted!');
      setShowPostShift(false);
      setPostForm({ date: '', start_time: '07:00', end_time: '19:00', role: 'firefighter', station: '' });
    },
    onError: (err) => {
      toast.error('Failed to post shift: ' + (err?.message || 'Unknown error'));
    }
  });

  const claimShiftMutation = useMutation({
    mutationFn: async (shift) => {
      // Conflict check: does user already have a shift on this date?
      const existing = await base44.entities.EmployeeShift.filter({ employee_email: currentUser.email });
      const conflict = existing.find(s => s.start_date === shift.start_date && s.id !== shift.id);
      if (conflict) throw new Error(`You already have a shift on ${shift.start_date}`);
      await base44.entities.EmployeeShift.update(shift.id, {
        employee_email: currentUser.email,
        employee_name: currentUser.full_name,
        status: 'scheduled'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['open-shifts-ot'] });
      queryClient.invalidateQueries({ queryKey: ['employee-shifts'] });
      toast.success('💰 Shift claimed! Get that OT!');
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to claim shift');
    }
  });

  const [standbyRolePicker, setStandbyRolePicker] = useState(null); // { event }
  const [chosenRole, setChosenRole] = useState('');

  const claimStandbyMutation = useMutation({
    mutationFn: async ({ event, role }) => {
      const existingSignup = event.signups?.find(s => s.employee_email === currentUser.email);
      if (existingSignup) throw new Error('You are already signed up for this event');
      const roleSignups = event.signups?.filter(s => s.role === role) || [];
      if (roleSignups.length >= 1) throw new Error('That role is already filled');
      const updatedSignups = [...(event.signups || []), {
        employee_email: currentUser.email,
        employee_name: currentUser.full_name,
        role
      }];
      await base44.entities.StandbyEvent.update(event.id, { signups: updatedSignups });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['standby-events'] });
      toast.success('🔥 Standby claimed!');
      setStandbyRolePicker(null);
      setChosenRole('');
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to claim standby');
    }
  });

  const getStationName = (stationId) => {
    const station = stations.find(s => s.id === stationId);
    return station ? `Station ${station.number}` : stationId;
  };

  const calculateHours = (shift) => {
    if (!shift.start_time || !shift.end_time) return 12;
    const [startH, startM] = shift.start_time.split(':').map(Number);
    const [endH, endM] = shift.end_time.split(':').map(Number);
    const start = startH + startM / 60;
    const end = endH + endM / 60;
    return end > start ? end - start : (24 - start) + end;
  };

  const filteredItems = useMemo(() => {
    const shifts = filter === 'standby' ? [] : openShifts.map(s => ({
      type: 'shift',
      data: s,
      date: parseISO(s.start_date),
      hours: calculateHours(s),
      sortKey: s.start_date
    }));

    const standby = filter === 'shift' ? [] : standbyEvents.map(e => ({
      type: 'standby',
      data: e,
      date: parseISO(e.date),
      hours: e.hours || 12,
      sortKey: e.date
    }));

    return [...shifts, ...standby].sort((a, b) => 
      a.date.getTime() - b.date.getTime()
    );
  }, [openShifts, standbyEvents, filter]);

  const totalOTHours = filteredItems.reduce((sum, item) => sum + item.hours, 0);

  return (
    <div className="bg-gradient-to-br from-green-900/20 to-emerald-900/20 backdrop-blur-sm rounded-lg border border-green-500/30 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center">
            <DollarSign className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Quick OT Board</h3>
            <p className="text-[10px] text-green-400">
              {filteredItems.length} opportunities • {totalOTHours}hrs available
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={() => setShowPostShift(!showPostShift)}
              className="text-xs px-2 py-1 rounded-lg bg-green-600/20 border border-green-500/30 text-green-400 hover:bg-green-600/30 transition-all"
            >
              + Post Shift
            </button>
          )}
          <Zap className="w-5 h-5 text-yellow-400 animate-pulse" />
        </div>
      </div>

      {/* Admin Post Shift Form */}
      {isAdmin && showPostShift && (
        <div className="mb-3 p-3 bg-slate-800/60 rounded-lg border border-slate-700/50 space-y-2">
          <p className="text-xs font-semibold text-slate-300">Post Open Shift</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2">
              <label className="text-[10px] text-slate-400">Date</label>
              <ShiftCalendarPicker
                value={postForm.date}
                onChange={date => setPostForm({...postForm, date})}
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Role</label>
              <select value={postForm.role} onChange={e => setPostForm({...postForm, role: e.target.value})}
                className="w-full bg-slate-700 border border-slate-600 text-white text-xs rounded px-2 py-1.5">
                <option value="firefighter">Firefighter</option>
                <option value="captain">Captain</option>
                <option value="engineer">Engineer</option>
                <option value="paramedic">Paramedic</option>
                <option value="emt">EMT</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Start</label>
              <input type="time" step="3600" value={postForm.start_time} onChange={e => setPostForm({...postForm, start_time: e.target.value})}
                className="w-full bg-slate-700 border border-slate-600 text-white text-xs rounded px-2 py-1.5" />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">End</label>
              <input type="time" step="3600" value={postForm.end_time} onChange={e => setPostForm({...postForm, end_time: e.target.value})}
                className="w-full bg-slate-700 border border-slate-600 text-white text-xs rounded px-2 py-1.5" />
            </div>
          </div>
          <div>
            <label className="text-[10px] text-slate-400">Station</label>
            <select value={postForm.station} onChange={e => setPostForm({...postForm, station: e.target.value})}
              className="w-full bg-slate-700 border border-slate-600 text-white text-xs rounded px-2 py-1.5">
              <option value="">Select station...</option>
              {stations.map(s => <option key={s.id} value={s.id}>Station {s.number}</option>)}
            </select>
          </div>
          <button
            onClick={() => postShiftMutation.mutate(postForm)}
            disabled={!postForm.date || !postForm.station || postShiftMutation.isPending}
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-xs font-semibold py-1.5 rounded-lg transition-colors"
          >
            Post Open Shift
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-3">
        <button
          onClick={() => setFilter('all')}
          className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            filter === 'all'
              ? 'bg-green-500 text-white shadow-lg'
              : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
          }`}
        >
          All ({openShifts.length + standbyEvents.length})
        </button>
        <button
          onClick={() => setFilter('shift')}
          className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            filter === 'shift'
              ? 'bg-blue-500 text-white shadow-lg'
              : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Users className="w-3 h-3 inline mr-1" />
          Shifts ({openShifts.length})
        </button>
        <button
          onClick={() => setFilter('standby')}
          className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            filter === 'standby'
              ? 'bg-orange-500 text-white shadow-lg'
              : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Clock className="w-3 h-3 inline mr-1" />
          Standby ({standbyEvents.length})
        </button>
      </div>

      {/* OT List */}
      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
        {filteredItems.length === 0 ? (
          <div className="text-center py-6 text-slate-400">
            <DollarSign className="w-12 h-12 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No OT available right now</p>
            <p className="text-xs mt-1">Check back later!</p>
          </div>
        ) : (
          filteredItems.map((item, idx) => (
            <div
              key={`${item.type}-${item.data.id}`}
              className={`relative overflow-hidden rounded-lg border p-3 transition-all ${
                item.type === 'shift'
                  ? 'bg-blue-500/10 border-blue-500/30 hover:border-blue-500/50'
                  : 'bg-orange-500/10 border-orange-500/30 hover:border-orange-500/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge className={`text-[10px] ${
                      item.type === 'shift' 
                        ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                        : 'bg-orange-500/20 text-orange-300 border-orange-500/30'
                    }`}>
                      {item.type === 'shift' ? '👔 SHIFT' : '⏰ STANDBY'}
                    </Badge>
                    <div className="flex items-center gap-1 text-[10px] text-green-400 font-bold">
                      <Clock className="w-3 h-3" />
                      {item.hours}hrs
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-1.5 text-xs text-white mb-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span className="font-medium">
                      {format(item.date, 'EEE, MMM d')}
                    </span>
                  </div>

                  {item.type === 'shift' ? (
                    <>
                      <div className="flex items-center gap-1.5 text-xs text-slate-300">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {getStationName(item.data.station)}
                      </div>
                      {item.data.role && (
                        <div className="text-[10px] text-slate-400 mt-1 capitalize">
                          Role: {item.data.role}
                        </div>
                      )}
                      {item.data.start_time && (
                        <div className="text-[10px] text-slate-400">
                          {item.data.start_time} - {item.data.end_time}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="text-xs text-slate-300 capitalize">
                        {item.data.type || 'Standby'}
                      </div>
                      {item.data.location && (
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1">
                          <MapPin className="w-3 h-3" />
                          {item.data.location}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <Button
                 size="sm"
                 onClick={() => {
                   if (item.type === 'shift') {
                     // Conflict check: does user already have a shift on this date?
                     // We check via openShifts query data or just proceed — real conflict check is in EmployeeScheduler
                     claimShiftMutation.mutate(item.data);
                   } else {
                     setStandbyRolePicker(item.data);
                     setChosenRole(item.data.roles_needed?.[0] || '');
                   }
                 }}
                  disabled={claimShiftMutation.isPending || claimStandbyMutation.isPending}
                  className={`${
                    item.type === 'shift'
                      ? 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700'
                      : 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700'
                  } text-white border-0 shadow-lg text-xs h-8 px-3 font-bold`}
                >
                  💰 Claim
                </Button>
              </div>

              {/* Shimmer effect on hover */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 pointer-events-none" />
            </div>
          ))
        )}
      </div>

    {/* Standby Role Picker Dialog */}
    <Dialog open={!!standbyRolePicker} onOpenChange={() => { setStandbyRolePicker(null); setChosenRole(''); }}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-sm !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="text-sm">Select Your Role</DialogTitle>
        </DialogHeader>
        {standbyRolePicker && (
          <div className="space-y-3 py-2">
            <p className="text-xs text-slate-400">{standbyRolePicker.event_name}</p>
            <div className="space-y-1">
              {(standbyRolePicker.roles_needed?.length > 0 ? standbyRolePicker.roles_needed : ['firefighter','paramedic','emt','engineer','captain']).map(role => {
                const filled = standbyRolePicker.signups?.find(s => s.role === role);
                return (
                  <button
                    key={role}
                    disabled={!!filled}
                    onClick={() => setChosenRole(role)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm capitalize transition-colors ${
                      filled ? 'opacity-40 cursor-not-allowed bg-slate-800 text-slate-500' :
                      chosenRole === role ? 'bg-orange-500/30 border border-orange-500/60 text-white' :
                      'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {role} {filled ? `— ${filled.employee_name}` : ''}
                  </button>
                );
              })}
            </div>
            <Button
              onClick={() => claimStandbyMutation.mutate({ event: standbyRolePicker, role: chosenRole })}
              disabled={!chosenRole || claimStandbyMutation.isPending}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white"
            >
              Claim Standby
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </div>
  );
}