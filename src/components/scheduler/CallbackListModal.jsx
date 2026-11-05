import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GripVertical, X, ChevronsDown, TrendingUp } from 'lucide-react';
import { getUserDisplayName } from '../utils/userUtils';
import { fetchAll } from '@/utils/fetchAll';

export default function CallbackListModal({ isOpen, onClose, users }) {
  const [standbyRoleFilter, setStandbyRoleFilter] = useState('all');
  const [shiftRoleFilter, setShiftRoleFilter] = useState('all');
  const [sortByOT, setSortByOT] = useState(false);
  const queryClient = useQueryClient();

  const { data: otAssignments = [] } = useQuery({
    queryKey: ['ot-assignments-callback'],
    queryFn: () => fetchAll(base44.entities.OvertimeAssignment, {}, { sort: '-shift_date' }),
    enabled: isOpen,
    staleTime: 5 * 60 * 1000
  });

  // Calculate OT hours per employee
  const otHoursMap = useMemo(() => {
    const map = {};
    otAssignments.forEach(a => {
      if (!map[a.employee_email]) map[a.employee_email] = 0;
      map[a.employee_email] += (a.hours || 0);
    });
    return map;
  }, [otAssignments]);

  const { data: callbackLists = [] } = useQuery({
    queryKey: ['callback-lists'],
    queryFn: () => base44.entities.CallbackListOrder.list(),
    enabled: isOpen
  });

  const updateListMutation = useMutation({
    mutationFn: ({ id, data }) => {
      if (id) {
        return base44.entities.CallbackListOrder.update(id, data);
      }
      return base44.entities.CallbackListOrder.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['callback-lists']);
    }
  });

  const getListForType = (type) => {
    const existing = callbackLists.find(l => l.list_type === type);
    
    // Get existing users in the list
    const existingUsers = existing?.user_order || [];
    const existingEmails = new Set(existingUsers.map(u => u.email));
    
    // Find new users that aren't in the list yet
    const newUsers = users
      .filter(u => !existingEmails.has(u.email))
      .sort((a, b) => getUserDisplayName(a).localeCompare(getUserDisplayName(b)))
      .map(u => ({
        email: u.email,
        name: getUserDisplayName(u),
        role: u.role,
        position: 0,
        hidden: false
      }));
    
    // Combine existing users with new users (new users go at the end)
    const allUsers = [...existingUsers, ...newUsers].map((u, idx) => ({
      ...u,
      position: idx
    }));
    
    // If there were no existing users, sort alphabetically
    if (existingUsers.length === 0) {
      allUsers.sort((a, b) => a.name.localeCompare(b.name));
      allUsers.forEach((u, idx) => u.position = idx);
    }

    return { id: existing?.id, list_type: type, user_order: allUsers };
  };

  const [standbyList, setStandbyList] = useState(getListForType('standby'));
  const [shiftList, setShiftList] = useState(getListForType('shift'));

  useEffect(() => {
    if (isOpen) {
      const standby = getListForType('standby');
      const shift = getListForType('shift');
      
      setStandbyList(standby);
      setShiftList(shift);
      
      // Auto-save if new users were added
      const existingStandby = callbackLists.find(l => l.list_type === 'standby');
      const existingShift = callbackLists.find(l => l.list_type === 'shift');
      
      if (standby.user_order.length > (existingStandby?.user_order?.length || 0)) {
        updateListMutation.mutate({ id: standby.id, data: standby });
      }
      if (shift.user_order.length > (existingShift?.user_order?.length || 0)) {
        updateListMutation.mutate({ id: shift.id, data: shift });
      }
    }
  }, [isOpen, callbackLists, users]);

  const handleMoveToBottom = (listType, email) => {
    const list = listType === 'standby' ? standbyList : shiftList;
    const updated = list.user_order
      .filter(u => u.email !== email)
      .concat(list.user_order.filter(u => u.email === email))
      .map((u, idx) => ({ ...u, position: idx }));

    const newList = { ...list, user_order: updated };
    if (listType === 'standby') {
      setStandbyList(newList);
    } else {
      setShiftList(newList);
    }
    updateListMutation.mutate({ id: list.id, data: newList });
  };

  const handleRemove = (listType, email) => {
    const list = listType === 'standby' ? standbyList : shiftList;
    const updated = list.user_order
      .map(u => u.email === email ? { ...u, hidden: true } : u)
      .sort((a, b) => {
        if (a.hidden && !b.hidden) return 1;
        if (!a.hidden && b.hidden) return -1;
        return a.position - b.position;
      })
      .map((u, idx) => ({ ...u, position: idx }));

    const newList = { ...list, user_order: updated };
    if (listType === 'standby') {
      setStandbyList(newList);
    } else {
      setShiftList(newList);
    }
    updateListMutation.mutate({ id: list.id, data: newList });
  };

  const handleRestore = (listType, email) => {
    const list = listType === 'standby' ? standbyList : shiftList;
    const updated = list.user_order.map(u => 
      u.email === email ? { ...u, hidden: false } : u
    );

    const newList = { ...list, user_order: updated };
    if (listType === 'standby') {
      setStandbyList(newList);
    } else {
      setShiftList(newList);
    }
    updateListMutation.mutate({ id: list.id, data: newList });
  };

  const renderList = (list, listType) => {
    const roleFilter = listType === 'standby' ? standbyRoleFilter : shiftRoleFilter;
    let visible = list.user_order.filter(u => {
      if (u.hidden) return false;
      if (roleFilter === 'all') return true;
      const userRecord = users.find(usr => usr.email === u.email);
      return userRecord?.assigned_role === roleFilter || 
             userRecord?.secondary_role === roleFilter || 
             u.role === roleFilter;
    });

    if (sortByOT) {
      visible = [...visible].sort((a, b) => (otHoursMap[a.email] || 0) - (otHoursMap[b.email] || 0));
    }
    const hidden = list.user_order.filter(u => u.hidden);

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="text-xs text-slate-400">Active List</div>
            <button
              onClick={() => setSortByOT(s => !s)}
              className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                sortByOT
                  ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                  : 'bg-slate-700 border-slate-600 text-slate-400 hover:text-white'
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              Sort by OT hrs
            </button>
          </div>
          <select
            value={roleFilter}
            onChange={(e) => listType === 'standby' ? setStandbyRoleFilter(e.target.value) : setShiftRoleFilter(e.target.value)}
            className="text-xs bg-slate-800 border border-slate-700 rounded px-2 py-1 text-slate-300"
          >
            <option value="all">All Roles</option>
            <option value="captain">Captain</option>
            <option value="engineer">Engineer</option>
            <option value="firefighter">Firefighter</option>
            <option value="paramedic">Paramedic</option>
            <option value="emt">EMT</option>
          </select>
        </div>
        {visible.map((user, idx) => {
          const userRecord = users.find(usr => usr.email === user.email);
          const displayRole = userRecord?.assigned_role || user.role;
          const secondaryRole = userRecord?.secondary_role;
          return (
            <div key={user.email} className="flex items-center gap-2 p-2 bg-slate-800/50 rounded border border-slate-700">
              <GripVertical className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-white truncate">{user.name}</span>
                  <span className="text-xs px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 capitalize">{displayRole}</span>
                  {secondaryRole && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-slate-600 text-slate-400 capitalize">{secondaryRole}</span>
                  )}
                  {(otHoursMap[user.email] || 0) > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {otHoursMap[user.email]}h OT
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs text-slate-500 mr-2">#{idx + 1}</div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleMoveToBottom(listType, user.email)}
                className="h-7 px-2 hover:bg-blue-500/20"
              >
                <ChevronsDown className="w-3 h-3 text-blue-400" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleRemove(listType, user.email)}
                className="h-7 px-2 hover:bg-red-500/20"
              >
                <X className="w-3 h-3 text-red-400" />
              </Button>
            </div>
          );
        })}

        {hidden.length > 0 && (
          <>
            <div className="text-xs text-slate-400 mt-4 mb-2">Removed</div>
            {hidden.map((user) => (
              <div key={user.email} className="flex items-center gap-2 p-2 bg-slate-900/50 rounded border border-slate-800 opacity-50">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-500 truncate">{user.name}</div>
                  <div className="text-xs text-slate-600 capitalize">{user.role}</div>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleRestore(listType, user.email)}
                  className="h-7 px-3 bg-green-600 hover:bg-green-700 text-xs"
                >
                  Restore
                </Button>
              </div>
            ))}
          </>
        )}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl max-h-[80vh] overflow-hidden !fixed !inset-0 !m-auto !translate-x-0 !translate-y-0">
        <DialogHeader>
          <DialogTitle>Call Back Lists</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="standby" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-slate-800">
            <TabsTrigger value="standby">Standby List</TabsTrigger>
            <TabsTrigger value="shift">Shift List</TabsTrigger>
          </TabsList>
          <TabsContent value="standby" className="overflow-y-auto max-h-[60vh] pr-2">
            {renderList(standbyList, 'standby')}
          </TabsContent>
          <TabsContent value="shift" className="overflow-y-auto max-h-[60vh] pr-2">
            {renderList(shiftList, 'shift')}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}