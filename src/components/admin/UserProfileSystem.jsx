import React, { useState, useEffect } from 'react';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';

const SHIFT_BADGE = {
  A: 'bg-blue-500/20 text-blue-300',
  B: 'bg-red-500/20 text-red-300',
  C: 'bg-green-500/20 text-green-300',
  D: 'bg-orange-500/20 text-orange-300',
  E: 'bg-cyan-500/20 text-cyan-300',
  F: 'bg-pink-500/20 text-pink-300',
  Administration: 'bg-slate-500/20 text-slate-300',
};
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Users, Search, UserPlus, Mail, Phone, Calendar, 
  MapPin, Shield, Briefcase, Clock, Award, FileText,
  Edit2, Save, X, ChevronRight, Building, Trash2
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { toast } from 'sonner';
import AddUserDialog from '@/components/admin/AddUserDialog';
import PendingInvitesList from '@/components/admin/PendingInvitesList';

function UserProfileCard({ user, onClick }) {
  if (!user) return null;
  
  const displayName = user.first_name && user.last_name ? `${user.first_name} ${user.last_name}` : user.full_name || 'No name';
  const initials = user.first_name?.charAt(0)?.toUpperCase() || user.full_name?.charAt(0)?.toUpperCase() || user.email?.[0]?.toUpperCase() || '?';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.02 }}
      onClick={onClick}
      className="bg-slate-900/50 border border-slate-700/50 rounded-xl p-4 cursor-pointer hover:border-slate-600/50 transition-all"
    >
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg bg-gradient-to-br from-blue-500 to-blue-600">
            {initials}
          </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
              <h4 className="text-white font-medium truncate">{displayName}</h4>
            </div>
          <p className="text-slate-400 text-sm truncate">{user.email}</p>
          {user.assigned_shift && (
            <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded ${
              SHIFT_BADGE[user.assigned_shift] || 'bg-slate-500/20 text-slate-300'
            }`}>
              {user.assigned_shift}-Shift
            </span>
          )}
        </div>
        <ChevronRight className="w-5 h-5 text-slate-500" />
      </div>
    </motion.div>
  );
}

function UserProfileModal({ user, isOpen, onClose, currentUserEmail, onDelete }) {
  const { platoons } = usePlatoonOptions();
  const [isEditing, setIsEditing] = useState(true);
  const [editedUser, setEditedUser] = useState(user || {});
  const [localFirstName, setLocalFirstName] = useState(user?.first_name || '');
  const [localLastName, setLocalLastName] = useState(user?.last_name || '');
  const queryClient = useQueryClient();

  const { data: departmentRanks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order')
  });

  const { data: emsLevels = [] } = useQuery({
    queryKey: ['ems-levels'],
    queryFn: () => base44.entities.EMSLevel.list('order')
  });

  useEffect(() => {
    if (user && isOpen) {
      setEditedUser(user);
      setLocalFirstName(user.first_name || '');
      setLocalLastName(user.last_name || '');
    }
  }, [user, isOpen]);

  const { data: stations = [] } = useQuery({
    queryKey: ['stations-profiles'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number')
  });

  const { data: leaveBalance } = useQuery({
    queryKey: ['leave-balance', user?.id],
    queryFn: async () => {
      const balances = await base44.entities.LeaveBalance.filter({ employee_email: user.email });
      return balances[0] || null;
    },
    enabled: !!user
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ userId, data }) => {
      // Update user record
      await base44.entities.User.update(userId, data);

      // Assignment changed — rebuild this employee's upcoming rotation shifts so
      // the schedule reflects the new station / shift / role immediately.
      if (data.assigned_shift !== undefined || data.assigned_station !== undefined || data.department_rank_id !== undefined) {
        try {
          await base44.functions.invoke('syncEmployeeRotation', { email: user.email, days: 120 });
        } catch (e) {
          console.error('Rotation sync failed:', e);
        }
      }
      
      // Texts are sent to the number stored on UserPreferences, so a number added
      // here is copied across when the crew member has not set one of their own.
      if (data.phone_number) {
        const digits = String(data.phone_number).replace(/\D/g, '');
        const normalized = digits.length === 10
          ? `+1${digits}`
          : digits.length === 11 && digits.startsWith('1')
          ? `+${digits}`
          : '';
        if (normalized) {
          const smsPrefs = await base44.entities.UserPreferences.filter({ created_by: user.email });
          if (smsPrefs.length > 0 && !smsPrefs[0].phone_number) {
            await base44.entities.UserPreferences.update(smsPrefs[0].id, { phone_number: normalized });
          }
        }
      }

      // Update display name in UserPreferences
      if (data.first_name || data.last_name || data.full_name) {
        const displayName = data.full_name || `${data.first_name || ''} ${data.last_name || ''}`.trim();
        const userEmail = user.email;
        const prefs = await base44.entities.UserPreferences.filter({ created_by: userEmail });
        if (prefs.length > 0) {
          await base44.entities.UserPreferences.update(prefs[0].id, {
            chat_display_name: displayName
          });
        }
      }
    },
    onSuccess: async () => {
      await queryClient.refetchQueries(['all-users-profiles']);
      queryClient.invalidateQueries(['all-users']);
      queryClient.invalidateQueries(['users-list']);
      queryClient.invalidateQueries(['user-preferences']);
      queryClient.invalidateQueries(['employee-shifts']);
      toast.success('Profile updated successfully');
      setIsEditing(false);
      onClose();
    }
  });

  const handleSave = () => {
    const updates = {
      first_name: localFirstName,
      last_name: localLastName,
      phone_number: editedUser.phone_number,
      assigned_shift: editedUser.assigned_shift,
      assigned_station: editedUser.assigned_station,
      department_rank_id: editedUser.department_rank_id,
      ems_level: editedUser.ems_level,
      state_license_number: editedUser.state_license_number,
      national_registry_number: editedUser.national_registry_number
    };

    updateUserMutation.mutate({
      userId: editedUser.id,
      data: updates
    });
  };

  if (!user) return null;

  const isCurrentUser = user.email === currentUserEmail;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-3xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Edit User Profile</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Header */}
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full flex items-center justify-center text-white font-bold text-2xl bg-gradient-to-br from-blue-500 to-blue-600">
              {user?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white">
                {user?.first_name && user?.last_name ? `${user.first_name} ${user.last_name}` : user?.full_name || 'No name'}
              </h3>
              <p className="text-slate-400">{user?.email}</p>
              <div className="flex gap-2 mt-1">
                {user?.is_active === false && (
                  <span className="text-xs bg-red-500/20 text-red-300 px-2 py-1 rounded">Inactive</span>
                )}
              </div>
            </div>
          </div>

          {/* Basic Information */}
          <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
            <h4 className="text-white font-semibold flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-400" />
              Basic Information
            </h4>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">First Name</label>
                <Input
                  value={localFirstName}
                  onChange={(e) => setLocalFirstName(e.target.value)}
                  placeholder="First name"
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Last Name</label>
                <Input
                  value={localLastName}
                  onChange={(e) => setLocalLastName(e.target.value)}
                  placeholder="Last name"
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Email</label>
                <p className="text-white flex items-center gap-2 py-2">
                  <Mail className="w-4 h-4 text-slate-400" />
                  {user?.email}
                </p>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Phone Number</label>
                <Input
                  value={editedUser?.phone_number || ''}
                  onChange={(e) => setEditedUser({ ...editedUser, phone_number: e.target.value })}
                  placeholder="+1 (555) 000-0000"
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              </div>
              </div>

          {/* Assignment Information */}
          <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
            <h4 className="text-white font-semibold flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-orange-400" />
              Assignment Information
            </h4>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Assigned Shift</label>
                <Select
                  value={editedUser?.assigned_shift || 'none'}
                  onValueChange={(value) => setEditedUser({ ...editedUser, assigned_shift: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                    <SelectValue placeholder="Select shift" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-white">No Shift</SelectItem>
                    {platoons.map(p => <SelectItem key={p} value={p} className="text-white">{p}-Shift</SelectItem>)}
                    <SelectItem value="Administration" className="text-white">Administration</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Home Station</label>
                <Select
                  value={editedUser?.assigned_station || 'none'}
                  onValueChange={(value) => setEditedUser({ ...editedUser, assigned_station: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                    <SelectValue placeholder="Select station" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-white">No Station</SelectItem>
                    {stations.map(station => (
                      <SelectItem key={station.id} value={station.id} className="text-white">
                        Station {station.number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Department Rank</label>
                <Select
                  value={editedUser?.department_rank_id || 'none'}
                  onValueChange={(value) => setEditedUser({ ...editedUser, department_rank_id: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                    <SelectValue placeholder="Select rank" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-white">No Rank</SelectItem>
                    {departmentRanks.map(r => (
                      <SelectItem key={r.id} value={r.id} className="text-white">
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">EMS Level</label>
                <Select
                  value={editedUser?.ems_level || 'none'}
                  onValueChange={(value) => setEditedUser({ ...editedUser, ems_level: value === 'none' ? null : value })}
                >
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                    <SelectValue placeholder="Select EMS level" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700 text-white">
                    <SelectItem value="none" className="text-white">No EMS Level</SelectItem>
                    {emsLevels.map(l => (
                      <SelectItem key={l.id} value={l.name} className="text-white">
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">State License Number</label>
                <Input
                  value={editedUser?.state_license_number || ''}
                  onChange={(e) => setEditedUser({ ...editedUser, state_license_number: e.target.value })}
                  placeholder="State license/cert #"
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">National Registry (NREMT) #</label>
                <Input
                  value={editedUser?.national_registry_number || ''}
                  onChange={(e) => setEditedUser({ ...editedUser, national_registry_number: e.target.value })}
                  placeholder="A-XXXXXXX"
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>
              </div>
              </div>

              {/* Leave Balance */}
          {leaveBalance && (
            <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
              <h4 className="text-white font-semibold flex items-center gap-2">
                <Clock className="w-5 h-5 text-green-400" />
                Leave Balance
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Vacation Hours</label>
                  <p className="text-2xl font-bold text-green-400">{leaveBalance.vacation_hours || 0}</p>
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Sick Hours</label>
                  <p className="text-2xl font-bold text-blue-400">{leaveBalance.sick_hours || 0}</p>
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Personal Hours</label>
                  <p className="text-2xl font-bold text-purple-400">{leaveBalance.personal_hours || 0}</p>
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">FMLA Hours</label>
                  <p className="text-2xl font-bold text-orange-400">{leaveBalance.fmla_hours || 0}</p>
                </div>
              </div>
            </div>
          )}

          {/* Account Details */}
          <div className="bg-slate-800/50 rounded-xl p-4 space-y-2">
            <h4 className="text-white font-semibold flex items-center gap-2 mb-3">
              <Calendar className="w-5 h-5 text-purple-400" />
              Account Details
            </h4>
            <div className="grid md:grid-cols-2 gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Created:</span>
                <span className="text-white">{user?.created_date ? format(new Date(user.created_date), 'MMM d, yyyy') : 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Last Updated:</span>
                <span className="text-white">{user?.updated_date ? format(new Date(user.updated_date), 'MMM d, yyyy') : 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Account Status:</span>
                <span className={user?.is_active === false ? 'text-red-400' : 'text-green-400'}>
                  {user?.is_active === false ? 'Inactive' : 'Active'}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between pt-4 border-t border-slate-700">
            <Button
              onClick={onDelete}
              disabled={isCurrentUser}
              variant="destructive"
              className="bg-red-600 hover:bg-red-700"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete User
            </Button>
            <Button
              onClick={handleSave}
              disabled={updateUserMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              <Save className="w-4 h-4 mr-2" />
              {updateUserMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function UserProfileSystem({ currentUserEmail }) {
  const { platoons } = usePlatoonOptions();
  const [searchQuery, setSearchQuery] = useState('');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [showAddUser, setShowAddUser] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['all-users-profiles'],
    queryFn: () => base44.entities.User.list()
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId) => {
      const user = users.find(u => u.id === userId);
      if (!user) throw new Error('User not found');
      
      // Delete all related scheduler records
      const [shifts, timeOffRequests, swaps, leaveBalances, callbackOrders, preferences] = await Promise.all([
        base44.entities.EmployeeShift.filter({ employee_email: user.email }),
        base44.entities.TimeOffRequest.filter({ employee_email: user.email }),
        base44.entities.ShiftSwap.list(),
        base44.entities.LeaveBalance.filter({ employee_email: user.email }),
        base44.entities.CallbackListOrder.list(),
        base44.entities.UserPreferences.filter({ created_by: user.email })
      ]);
      
      // Delete related records
      await Promise.all([
        ...shifts.map(s => base44.entities.EmployeeShift.delete(s.id)),
        ...timeOffRequests.map(r => base44.entities.TimeOffRequest.delete(r.id)),
        ...swaps.filter(s => s.requesting_employee_email === user.email || s.target_employee_email === user.email)
          .map(s => base44.entities.ShiftSwap.delete(s.id)),
        ...leaveBalances.map(b => base44.entities.LeaveBalance.delete(b.id)),
        ...callbackOrders.filter(c => c.user_email === user.email)
          .map(c => base44.entities.CallbackListOrder.delete(c.id)),
        ...preferences.map(p => base44.entities.UserPreferences.delete(p.id))
      ]);
      
      // Finally delete the user
      await base44.entities.User.delete(userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['all-users-profiles']);
      queryClient.invalidateQueries(['all-users']);
      queryClient.invalidateQueries(['employee-shifts']);
      queryClient.invalidateQueries(['time-off-requests']);
      queryClient.invalidateQueries(['shift-swaps']);
      queryClient.invalidateQueries(['leave-balance']);
      toast.success('User and all related records deleted successfully');
      setSelectedUser(null);
      setDeleteConfirm(false);
    }
  });

  const filteredUsers = users.filter(user => {
    const fullName = user.first_name && user.last_name ? `${user.first_name} ${user.last_name}` : user.full_name || '';
    const matchesSearch = 
      fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesShift = shiftFilter === 'all'
      ? true
      : shiftFilter === 'unassigned'
        ? !user.assigned_shift
        : user.assigned_shift === shiftFilter;
    return matchesSearch && matchesShift;
  });

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <Input
            placeholder="Search users by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-slate-700/50 border-slate-600/50 text-white"
          />
        </div>
        <Select value={shiftFilter} onValueChange={setShiftFilter}>
          <SelectTrigger className="w-36 bg-slate-700/50 border-slate-600/50 text-white">
            <SelectValue placeholder="Shift" />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700 text-white">
            <SelectItem value="all" className="text-white focus:bg-slate-700 focus:text-white">All Shifts</SelectItem>
            {platoons.map(p => (
              <SelectItem key={p} value={p} className="text-white focus:bg-slate-700 focus:text-white">{p}-Shift</SelectItem>
            ))}
            <SelectItem value="unassigned" className="text-white focus:bg-slate-700 focus:text-white">Unassigned</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => setShowAddUser(true)} className="bg-orange-600 hover:bg-orange-700">
          <UserPlus className="w-4 h-4 mr-2" />
          Add User
        </Button>
      </div>

      <PendingInvitesList />

      {/* User Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-slate-400">Loading users...</div>
      ) : filteredUsers.length === 0 ? (
        <div className="text-center py-12 text-slate-400">No users found</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filteredUsers.map(user => (
              <UserProfileCard
                key={user.id}
                user={user}
                onClick={() => setSelectedUser(user)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Profile Modal */}
      <UserProfileModal
        user={selectedUser}
        isOpen={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        currentUserEmail={currentUserEmail}
        onDelete={() => setDeleteConfirm(true)}
      />

      <AddUserDialog
        isOpen={showAddUser}
        onClose={() => setShowAddUser(false)}
        invitedBy={currentUserEmail}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-red-400 font-medium mb-2">⚠️ This action cannot be undone!</p>
            <p className="text-slate-300">
              This will permanently delete <span className="text-white font-medium">{selectedUser?.first_name && selectedUser?.last_name ? `${selectedUser.first_name} ${selectedUser.last_name}` : selectedUser?.full_name || selectedUser?.email}</span> and all their data from the system.
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleteConfirm(false)} className="border-slate-600 text-slate-300 hover:bg-slate-800">
              Cancel
            </Button>
            <Button 
              onClick={() => deleteUserMutation.mutate(selectedUser.id)}
              disabled={deleteUserMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteUserMutation.isPending ? 'Deleting...' : 'Delete User'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}