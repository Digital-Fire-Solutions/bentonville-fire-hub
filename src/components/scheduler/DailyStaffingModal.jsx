import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { Users, Plus, X, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

const ROLE_ORDER = {
  'captain': 1,
  'paramedic_engineer': 2,
  'engineer': 3,
  'paramedic': 4,
  'firefighter': 5
};

export default function DailyStaffingModal({ isOpen, onClose, date, stations, shifts, users }) {
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [selectedStation, setSelectedStation] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [moveMode, setMoveMode] = useState(null); // { shiftId, fromStation }
  const queryClient = useQueryClient();

  const dateStr = date ? format(date, 'yyyy-MM-dd') : '';
  const dayShifts = shifts.filter(s => s.start_date === dateStr);

  const createShiftMutation = useMutation({
    mutationFn: (shiftData) => base44.entities.EmployeeShift.create(shiftData),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Staff member added');
      setSelectedEmployee('');
      setSelectedStation('');
      setSelectedRole('');
    }
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.EmployeeShift.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Staff member moved');
      setMoveMode(null);
    }
  });

  const deleteShiftMutation = useMutation({
    mutationFn: (id) => base44.entities.EmployeeShift.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Staff member removed');
    }
  });

  // Group shifts by station
  const shiftsByStation = useMemo(() => {
    const grouped = {};
    stations.forEach(station => {
      grouped[station.id] = [];
    });
    grouped['unassigned'] = [];

    dayShifts.forEach(shift => {
      const stationId = shift.station || 'unassigned';
      if (grouped[stationId]) {
        grouped[stationId].push(shift);
      }
    });

    // Sort by role order
    Object.keys(grouped).forEach(stationId => {
      grouped[stationId].sort((a, b) => {
        const orderA = ROLE_ORDER[a.role] || 999;
        const orderB = ROLE_ORDER[b.role] || 999;
        return orderA - orderB;
      });
    });

    return grouped;
  }, [dayShifts, stations]);

  const availableUsers = users.filter(u => {
    return !dayShifts.some(s => s.employee_email === u.email);
  });

  const handleAddStaff = () => {
    if (!selectedEmployee || !selectedStation || !selectedRole) {
      toast.error('Please select employee, station, and role');
      return;
    }

    const user = users.find(u => u.email === selectedEmployee);
    createShiftMutation.mutate({
      employee_email: selectedEmployee,
      employee_name: user?.full_name || '',
      shift_type: 'A', // Default, can be adjusted
      station: selectedStation,
      role: selectedRole,
      start_date: dateStr,
      end_date: dateStr,
      start_time: '07:00',
      end_time: '07:00',
      status: 'scheduled'
    });
  };

  const handleMoveStaff = (shiftId, newStationId) => {
    const shift = dayShifts.find(s => s.id === shiftId);
    if (!shift) return;

    updateShiftMutation.mutate({
      id: shiftId,
      data: { ...shift, station: newStationId }
    });
  };

  const getRoleLabel = (role) => {
    const labels = {
      'captain': 'Captain',
      'paramedic_engineer': 'Paramedic/Engineer',
      'engineer': 'Engineer',
      'paramedic': 'Paramedic',
      'firefighter': 'Firefighter',
      'emt': 'EMT'
    };
    return labels[role] || role;
  };

  if (!date) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-6xl max-h-[90vh] overflow-y-auto !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <Users className="w-5 h-5" />
            Daily Staffing - {format(date, 'MMMM d, yyyy')}
          </DialogTitle>
        </DialogHeader>

        {/* Add Staff Section */}
        <div className="bg-slate-800/50 rounded-lg p-4 mb-4">
          <h3 className="text-sm font-semibold text-white mb-3">Add Staff Member</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                <SelectValue placeholder="Select employee" />
              </SelectTrigger>
              <SelectContent className="bg-slate-700 border-slate-600 max-h-60">
                {availableUsers.map(user => (
                  <SelectItem key={user.email} value={user.email}>
                    {user.full_name || user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedStation} onValueChange={setSelectedStation}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                <SelectValue placeholder="Select station" />
              </SelectTrigger>
              <SelectContent className="bg-slate-700 border-slate-600">
                {stations.map(station => (
                  <SelectItem key={station.id} value={station.id}>
                    Station {station.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedRole} onValueChange={setSelectedRole}>
              <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent className="bg-slate-700 border-slate-600">
                <SelectItem value="captain">Captain</SelectItem>
                <SelectItem value="paramedic_engineer">Paramedic/Engineer</SelectItem>
                <SelectItem value="engineer">Engineer</SelectItem>
                <SelectItem value="paramedic">Paramedic</SelectItem>
                <SelectItem value="firefighter">Firefighter</SelectItem>
                <SelectItem value="emt">EMT</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleAddStaff} className="bg-gradient-to-r from-green-500 to-emerald-600">
              <Plus className="w-4 h-4 mr-2" />
              Add
            </Button>
          </div>
        </div>

        {/* Staffing by Station */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {stations.map(station => (
            <div key={station.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-3 flex items-center justify-between">
                <span>Station {station.number}</span>
                <span className="text-sm text-slate-400">({shiftsByStation[station.id]?.length || 0})</span>
              </h3>
              <div className="space-y-2">
                {shiftsByStation[station.id]?.length > 0 ? (
                  shiftsByStation[station.id].map(shift => {
                    const user = users.find(u => u.email === shift.employee_email);
                    const secondaryRole = user?.assigned_role_secondary;
                    return (
                      <div key={shift.id} className="bg-slate-700/50 rounded-lg p-3 flex items-center justify-between group">
                        <div className="flex-1">
                          <div className="font-semibold text-white text-sm">
                            {shift.employee_name}
                          </div>
                          <div className="text-xs text-slate-400 capitalize">
                            {getRoleLabel(shift.role)}
                            {secondaryRole && ` / ${getRoleLabel(secondaryRole)}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {moveMode?.shiftId === shift.id ? (
                            <Select
                              value=""
                              onValueChange={(newStationId) => {
                                handleMoveStaff(shift.id, newStationId);
                              }}
                            >
                              <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-8 w-32 text-xs">
                                <SelectValue placeholder="Move to..." />
                              </SelectTrigger>
                              <SelectContent className="bg-slate-700 border-slate-600">
                                {stations.filter(s => s.id !== station.id).map(s => (
                                  <SelectItem key={s.id} value={s.id} className="text-xs">
                                    Station {s.number}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => setMoveMode({ shiftId: shift.id, fromStation: station.id })}
                            >
                              <ArrowRight className="w-3 h-3" />
                            </Button>
                          )}
                          {!shift.is_auto_generated && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                              onClick={() => deleteShiftMutation.mutate(shift.id)}
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center text-slate-500 py-4 text-sm">No staff assigned</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}