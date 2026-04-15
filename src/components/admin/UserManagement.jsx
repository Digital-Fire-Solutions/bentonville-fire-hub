import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Flame, Stethoscope } from 'lucide-react';
import { Users, Shield, UserCheck, UserX, Search, MoreVertical, Check, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import { getUserDisplayName } from '../utils/userUtils';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';

const ROLES = [
  { value: 'admin', label: 'Admin', color: 'bg-purple-500', description: 'Full access to all features' },
  { value: 'user', label: 'User', color: 'bg-blue-500', description: 'Standard access' }
];

function UserRow({ user, currentUserEmail, onRoleChange, onStatusChange, onDelete, onScheduleChange, stations, departmentRanks, emsLevels }) {
  const isCurrentUser = user.email === currentUserEmail;
  const isActive = user.is_active !== false;
  const [isExpanded, setIsExpanded] = useState(false);
  const userRank = departmentRanks?.find(r => r.id === user.department_rank_id);
  const [localFirstName, setLocalFirstName] = useState(user.first_name || '');
  const [localLastName, setLocalLastName] = useState(user.last_name || '');
  const [localStateLicense, setLocalStateLicense] = useState(user.state_license_number || '');
  const [localNationalRegistry, setLocalNationalRegistry] = useState(user.national_registry_number || '');
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`border-b border-slate-700/50 last:border-0 ${!isActive ? 'opacity-50' : ''}`}
    >
      <div className="flex items-center justify-between p-4 hover:bg-slate-700/30 transition-colors">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-medium ${user.role === 'admin' ? 'bg-purple-600' : 'bg-blue-600'}`}>
            {user.first_name?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-white font-medium truncate">
                {getUserDisplayName(user) || 'No name'}
              </p>
              {isCurrentUser && (
                <span className="text-xs bg-slate-600 text-slate-300 px-2 py-0.5 rounded">You</span>
              )}
              {!isActive && (
                <span className="text-xs bg-red-600/30 text-red-400 px-2 py-0.5 rounded">Inactive</span>
              )}
              {user.assigned_shift && (
                <span className={`text-xs px-2 py-0.5 rounded ${
                  user.assigned_shift === 'A' ? 'bg-blue-500/20 text-blue-300' :
                  user.assigned_shift === 'B' ? 'bg-red-500/20 text-red-300' :
                  'bg-green-500/20 text-green-300'
                }`}>
                  {user.assigned_shift}-Shift
                </span>
              )}
              {userRank && (
                <span className={`text-xs px-2 py-0.5 rounded text-white ${userRank.color || 'bg-slate-600'}`}>
                  {userRank.abbreviation || userRank.name}
                </span>
              )}
              {user.ems_level && user.ems_level !== 'None' && (
                <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  {user.ems_level}
                </span>
              )}
            </div>
            <p className="text-slate-400 text-sm truncate">{user.email}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <Select
            value={user.role || 'user'}
            onValueChange={(value) => onRoleChange(user, value)}
            disabled={isCurrentUser}
          >
            <SelectTrigger className={`w-28 h-8 text-xs ${user.role === 'admin' ? 'border-purple-500/50 text-purple-300' : 'border-blue-500/50 text-blue-300'} bg-transparent`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              {ROLES.map(role => (
                <SelectItem key={role.value} value={role.value} className="text-white">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${role.color}`} />
                    {role.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={isCurrentUser}>
              <button className="p-2 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                <MoreVertical className="w-4 h-4 text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-slate-800 border-slate-700">
              <DropdownMenuItem 
                onClick={() => onStatusChange(user, !isActive)}
                className="text-white hover:bg-slate-700 cursor-pointer"
              >
                {isActive ? (
                  <>
                    <UserX className="w-4 h-4 mr-2 text-red-400" />
                    Deactivate Account
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4 mr-2 text-green-400" />
                    Activate Account
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => onDelete(user)}
                className="text-red-400 hover:bg-slate-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete User
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      
      {isExpanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="px-4 pb-4 border-t border-slate-700/30"
        >
          <div className="space-y-3 pt-4">
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">First Name</label>
                <Input
                  value={localFirstName}
                  onChange={(e) => setLocalFirstName(e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value !== user.first_name) {
                      onScheduleChange(user, { 
                        first_name: e.target.value,
                        full_name: `${e.target.value} ${localLastName}`.trim()
                      });
                    }
                  }}
                  placeholder="First name"
                  className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Last Name</label>
                <Input
                  value={localLastName}
                  onChange={(e) => setLocalLastName(e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value !== user.last_name) {
                      onScheduleChange(user, { 
                        last_name: e.target.value,
                        full_name: `${localFirstName} ${e.target.value}`.trim()
                      });
                    }
                  }}
                  placeholder="Last name"
                  className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Assigned Shift</label>
                <Select
                  value={user.assigned_shift || 'none'}
                  onValueChange={(value) => onScheduleChange(user, { assigned_shift: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8">
                    <SelectValue placeholder="Select shift" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-slate-400 text-xs">No Shift</SelectItem>
                    <SelectItem value="A" className="text-white text-xs">A-Shift</SelectItem>
                    <SelectItem value="B" className="text-white text-xs">B-Shift</SelectItem>
                    <SelectItem value="C" className="text-white text-xs">C-Shift</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Home Station</label>
                <Select
                  value={user.assigned_station || 'none'}
                  onValueChange={(value) => onScheduleChange(user, { assigned_station: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8">
                    <SelectValue placeholder="Select station" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-slate-400 text-xs">No Station</SelectItem>
                    {stations.map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-white text-xs">
                        Station {station.number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">State License Number</label>
                <Input
                  value={localStateLicense}
                  onChange={(e) => setLocalStateLicense(e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value !== user.state_license_number) {
                      onScheduleChange(user, { state_license_number: e.target.value });
                    }
                  }}
                  placeholder="State license/cert #"
                  className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">National Registry (NREMT) #</label>
                <Input
                  value={localNationalRegistry}
                  onChange={(e) => setLocalNationalRegistry(e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value !== user.national_registry_number) {
                      onScheduleChange(user, { national_registry_number: e.target.value });
                    }
                  }}
                  placeholder="A-XXXXXXX"
                  className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8"
                />
              </div>
            </div>
            {/* Department Rank & EMS Level */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1 flex items-center gap-1">
                  <Flame className="w-3 h-3 text-red-400" /> Department Rank
                </label>
                <Select
                  value={user.department_rank_id || 'none'}
                  onValueChange={(value) => onScheduleChange(user, { department_rank_id: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8">
                    <SelectValue placeholder="Select rank" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-slate-400 text-xs">No Rank</SelectItem>
                    {departmentRanks.map(r => (
                      <SelectItem key={r.id} value={r.id} className="text-white text-xs">
                        <span className="flex items-center gap-2">
                          <span className={`inline-block w-2 h-2 rounded-full ${r.color || 'bg-slate-500'}`} />
                          {r.name}{r.abbreviation ? ` (${r.abbreviation})` : ''}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1 flex items-center gap-1">
                  <Stethoscope className="w-3 h-3 text-blue-400" /> EMS Level
                </label>
                <Select
                  value={user.ems_level || 'none'}
                  onValueChange={(value) => onScheduleChange(user, { ems_level: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700/50 border-slate-600/50 text-white text-xs h-8">
                    <SelectValue placeholder="Select EMS level" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-slate-400 text-xs">No EMS Level</SelectItem>
                    {emsLevels.map(l => (
                      <SelectItem key={l.id} value={l.name} className="text-white text-xs">
                        <span className="flex items-center gap-2">
                          <span className={`inline-block w-2 h-2 rounded-full ${l.color || 'bg-blue-500'}`} />
                          {l.name}{l.abbreviation ? ` (${l.abbreviation})` : ''}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            </div>
        </motion.div>
      )}
    </motion.div>
  );
}

export default function UserManagement({ currentUserEmail, defaultCollapsed = false }) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [confirmDialog, setConfirmDialog] = useState({ open: false, user: null, action: null });
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['all-users-management'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: stations = [] } = useQuery({
    queryKey: ['stations-user-mgmt'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number')
  });

  const { data: departmentRanks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: emsLevels = [] } = useQuery({
    queryKey: ['ems-levels'],
    queryFn: () => base44.entities.EMSLevel.list('order'),
    staleTime: 5 * 60 * 1000,
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ userId, data }) => base44.entities.User.update(userId, data),
    onSuccess: async () => {
      await queryClient.refetchQueries(['all-users-management']);
      queryClient.invalidateQueries(['all-users']);
      setConfirmDialog({ open: false, user: null, action: null });
    }
  });

  const deleteUserMutation = useMutation({
    mutationFn: (userId) => base44.entities.User.delete(userId),
    onSuccess: () => {
      queryClient.invalidateQueries(['all-users-management']);
      queryClient.invalidateQueries(['all-users']);
      setConfirmDialog({ open: false, user: null, action: null });
    }
  });

  const handleRoleChange = (user, newRole) => {
    setConfirmDialog({
      open: true,
      user,
      action: 'role',
      newValue: newRole
    });
  };

  const handleStatusChange = (user, activate) => {
    setConfirmDialog({
      open: true,
      user,
      action: 'status',
      newValue: activate
    });
  };

  const handleDelete = (user) => {
    setConfirmDialog({
      open: true,
      user,
      action: 'delete'
    });
  };

  const handleScheduleChange = async (user, updates) => {
    // Update chat display name if first/last name changed
    if (updates.first_name || updates.last_name || updates.full_name) {
      try {
        const displayName = updates.full_name || `${updates.first_name || user.first_name || ''} ${updates.last_name || user.last_name || ''}`.trim();
        const prefs = await base44.entities.UserPreferences.filter({ created_by: user.email });
        if (prefs.length > 0) {
          await base44.entities.UserPreferences.update(prefs[0].id, {
            chat_display_name: displayName
          });
        }
      } catch (error) {
        console.error('Failed to update display name:', error);
      }
    }
    
    updateUserMutation.mutate({
      userId: user.id,
      data: updates
    });
  };

  const confirmAction = () => {
    if (confirmDialog.action === 'role') {
      updateUserMutation.mutate({
        userId: confirmDialog.user.id,
        data: { role: confirmDialog.newValue }
      });
    } else if (confirmDialog.action === 'status') {
      updateUserMutation.mutate({
        userId: confirmDialog.user.id,
        data: { is_active: confirmDialog.newValue }
      });
    } else if (confirmDialog.action === 'delete') {
      deleteUserMutation.mutate(confirmDialog.user.id);
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      getUserDisplayName(user)?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const adminCount = users.filter(u => u.role === 'admin').length;
  const activeCount = users.filter(u => u.is_active !== false).length;

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
      <button 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="w-full p-5 flex items-center justify-between hover:bg-slate-700/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <h3 className="text-white font-semibold">User Management</h3>
            <p className="text-slate-400 text-sm">{users.length} users • {adminCount} admins • {activeCount} active</p>
          </div>
        </div>
        {isCollapsed ? <ChevronRight className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>

      {!isCollapsed && (
        <>
        <div className="px-5 pb-5 border-b border-slate-700/50">
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-slate-700/50 border-slate-600/50 text-white"
            />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-32 bg-slate-700/50 border-slate-600/50 text-white">
              <SelectValue placeholder="Filter role" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="all" className="text-white">All Roles</SelectItem>
              <SelectItem value="admin" className="text-white">Admins</SelectItem>
              <SelectItem value="user" className="text-white">Users</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="max-h-[400px] overflow-y-auto">
        {isLoading ? (
          <div className="p-8 text-center text-slate-400">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-slate-400">No users found</div>
        ) : (
          <AnimatePresence>
            {filteredUsers.map(user => (
              <UserRow
                key={user.id}
                user={user}
                currentUserEmail={currentUserEmail}
                onRoleChange={handleRoleChange}
                onStatusChange={handleStatusChange}
                onDelete={handleDelete}
                onScheduleChange={handleScheduleChange}
                stations={stations}
                departmentRanks={departmentRanks}
                emsLevels={emsLevels}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
      </>
      )}

      <Dialog open={confirmDialog.open} onOpenChange={(open) => setConfirmDialog({ ...confirmDialog, open })}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle>
              {confirmDialog.action === 'role' ? 'Change User Role' : confirmDialog.action === 'delete' ? 'Delete User' : 'Change Account Status'}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {confirmDialog.action === 'role' ? (
              <p className="text-slate-300">
                Are you sure you want to change <span className="text-white font-medium">{getUserDisplayName(confirmDialog.user) || confirmDialog.user?.email}</span>'s role to <span className="text-white font-medium">{confirmDialog.newValue}</span>?
              </p>
            ) : confirmDialog.action === 'delete' ? (
              <div>
                <p className="text-red-400 font-medium mb-2">⚠️ This action cannot be undone!</p>
                <p className="text-slate-300">
                  This will permanently delete <span className="text-white font-medium">{getUserDisplayName(confirmDialog.user) || confirmDialog.user?.email}</span> and all their data from the system.
                </p>
              </div>
            ) : (
              <p className="text-slate-300">
                Are you sure you want to {confirmDialog.newValue ? 'activate' : 'deactivate'} <span className="text-white font-medium">{getUserDisplayName(confirmDialog.user) || confirmDialog.user?.email}</span>'s account?
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDialog({ open: false, user: null, action: null })} className="border-slate-600 text-slate-300 hover:bg-slate-800">
              Cancel
            </Button>
            <Button 
              onClick={confirmAction}
              disabled={updateUserMutation.isPending || deleteUserMutation.isPending}
              className={confirmDialog.action === 'delete' || (confirmDialog.action === 'status' && !confirmDialog.newValue) ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'}
            >
              {updateUserMutation.isPending || deleteUserMutation.isPending ? 'Processing...' : confirmDialog.action === 'delete' ? 'Delete User' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}