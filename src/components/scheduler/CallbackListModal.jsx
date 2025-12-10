import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GripVertical, X, ChevronsDown, Phone } from 'lucide-react';

export default function CallbackListModal({ isOpen, onClose, users }) {
  const queryClient = useQueryClient();
  const [standbyRoleFilter, setStandbyRoleFilter] = useState([]);
  const [shiftRoleFilter, setShiftRoleFilter] = useState([]);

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
    if (existing?.user_order?.length > 0) {
      return existing;
    }

    const sorted = [...users]
      .filter(u => !existing?.user_order?.find(o => o.email === u.email && o.hidden))
      .sort((a, b) => a.full_name.localeCompare(b.full_name))
      .map((u, idx) => ({
        email: u.email,
        name: u.full_name,
        role: u.role,
        position: idx,
        hidden: false
      }));

    return { id: existing?.id, list_type: type, user_order: sorted };
  };

  const [standbyList, setStandbyList] = useState(getListForType('standby'));
  const [shiftList, setShiftList] = useState(getListForType('shift'));

  useEffect(() => {
    if (isOpen) {
      setStandbyList(getListForType('standby'));
      setShiftList(getListForType('shift'));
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

  const handleRoleToggle = (listType, role) => {
    if (listType === 'standby') {
      setStandbyRoleFilter(prev => 
        prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
      );
    } else {
      setShiftRoleFilter(prev => 
        prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
      );
    }
  };

  const renderList = (list, listType) => {
    const roleFilter = listType === 'standby' ? standbyRoleFilter : shiftRoleFilter;
    
    const filterByRole = (users) => {
      if (roleFilter.length === 0) return users;
      // OR logic: show users with ANY of the selected roles
      return users.filter(u => {
        const userRole = u.role || '';
        return roleFilter.includes(userRole);
      });
    };

    const visible = filterByRole(list.user_order.filter(u => !u.hidden));
    const hidden = filterByRole(list.user_order.filter(u => u.hidden));

    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-slate-300 text-sm font-medium">Filter by Role</label>
          <div className="grid grid-cols-3 gap-2">
            {['captain', 'engineer', 'firefighter', 'paramedic', 'emt'].map(role => (
              <Button
                key={role}
                size="sm"
                onClick={() => handleRoleToggle(listType, role)}
                className={roleFilter.includes(role) 
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600' 
                  : 'bg-slate-700/50 hover:bg-slate-700 text-slate-300 border-slate-600/50'}
              >
                {role.charAt(0).toUpperCase() + role.slice(1)}
              </Button>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-400 mb-2">Active List</div>
        {visible.map((user, idx) => {
          const userObj = users.find(u => u.email === user.email);
          const phoneNumber = userObj?.phone_number;
          
          return (
          <div key={user.email} className="flex items-center gap-2 p-2 bg-slate-800/50 rounded border border-slate-700">
            <GripVertical className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-white truncate">{user.name}</span>
                {phoneNumber && (
                  <a href={`tel:${phoneNumber}`} className="text-blue-400 hover:text-blue-300">
                    <Phone className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="text-xs text-slate-400 capitalize">{user.role}</div>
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