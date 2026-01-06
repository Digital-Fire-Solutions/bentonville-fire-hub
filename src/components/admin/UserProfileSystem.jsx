import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Users, Search, UserPlus, Mail, Phone, Calendar, 
  MapPin, Shield, Briefcase, Clock, Award, FileText,
  Edit2, Save, X, ChevronRight, Building
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { toast } from 'sonner';

function UserProfileCard({ user, onClick }) {
  const initials = user.full_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase() || user.email?.[0]?.toUpperCase() || '?';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.02 }}
      onClick={onClick}
      className="bg-slate-900/50 border border-slate-700/50 rounded-xl p-4 cursor-pointer hover:border-slate-600/50 transition-all"
    >
      <div className="flex items-center gap-3">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg ${
          user.role === 'admin' ? 'bg-gradient-to-br from-purple-500 to-purple-600' : 'bg-gradient-to-br from-blue-500 to-blue-600'
        }`}>
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-white font-medium truncate">{user.full_name || 'No name'}</h4>
            {user.role === 'admin' && (
              <Shield className="w-4 h-4 text-purple-400" />
            )}
          </div>
          <p className="text-slate-400 text-sm truncate">{user.email}</p>
          {user.assigned_shift && (
            <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded ${
              user.assigned_shift === 'A' ? 'bg-blue-500/20 text-blue-300' :
              user.assigned_shift === 'B' ? 'bg-red-500/20 text-red-300' :
              'bg-green-500/20 text-green-300'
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

function UserProfileModal({ user, isOpen, onClose, currentUserEmail }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedUser, setEditedUser] = useState(user);
  const queryClient = useQueryClient();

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
    mutationFn: ({ userId, data }) => base44.entities.User.update(userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['all-users-profiles']);
      toast.success('Profile updated successfully');
      setIsEditing(false);
    }
  });

  const handleSave = () => {
    updateUserMutation.mutate({
      userId: editedUser.id,
      data: editedUser
    });
  };

  if (!user) return null;

  const isCurrentUser = user.email === currentUserEmail;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-3xl max-h-[90vh] overflow-y-auto !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>User Profile</span>
            <div className="flex gap-2">
              {!isEditing ? (
                <Button
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  disabled={isCurrentUser}
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit
                </Button>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditedUser(user);
                      setIsEditing(false);
                    }}
                    className="border-slate-600 text-slate-300"
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={updateUserMutation.isPending}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {updateUserMutation.isPending ? 'Saving...' : 'Save'}
                  </Button>
                </>
              )}
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Header */}
          <div className="flex items-center gap-4">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center text-white font-bold text-2xl ${
              user?.role === 'admin' ? 'bg-gradient-to-br from-purple-500 to-purple-600' : 'bg-gradient-to-br from-blue-500 to-blue-600'
            }`}>
              {user?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white">{user?.full_name || 'No name'}</h3>
              <p className="text-slate-400">{user?.email}</p>
              <div className="flex gap-2 mt-1">
                {user?.role === 'admin' && (
                  <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-1 rounded">Admin</span>
                )}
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
                <label className="text-xs text-slate-400 block mb-1">Full Name</label>
                {isEditing ? (
                  <Input
                    value={editedUser.full_name || ''}
                    onChange={(e) => setEditedUser({ ...editedUser, full_name: e.target.value })}
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                ) : (
                  <p className="text-white">{user?.full_name || 'Not set'}</p>
                )}
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Email</label>
                <p className="text-white flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-400" />
                  {user?.email}
                </p>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Phone Number</label>
                {isEditing ? (
                  <Input
                    value={editedUser?.phone_number || ''}
                    onChange={(e) => setEditedUser({ ...editedUser, phone_number: e.target.value })}
                    placeholder="+1 (555) 000-0000"
                    className="bg-slate-700 border-slate-600 text-white"
                  />
                ) : (
                  <p className="text-white flex items-center gap-2">
                    <Phone className="w-4 h-4 text-slate-400" />
                    {user?.phone_number || 'Not set'}
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Role</label>
                {isEditing ? (
                  <Select
                    value={editedUser.role || 'user'}
                    onValueChange={(value) => setEditedUser({ ...editedUser, role: value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-slate-400" />
                    {user?.role === 'admin' ? 'Admin' : 'User'}
                  </p>
                )}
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
                {isEditing ? (
                  <Select
                    value={editedUser.assigned_shift || 'none'}
                    onValueChange={(value) => setEditedUser({ ...editedUser, assigned_shift: value === 'none' ? null : value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue placeholder="Select shift" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      <SelectItem value="none">No Shift</SelectItem>
                      <SelectItem value="A">A-Shift</SelectItem>
                      <SelectItem value="B">B-Shift</SelectItem>
                      <SelectItem value="C">C-Shift</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-white">{user?.assigned_shift ? `${user.assigned_shift}-Shift` : 'Not assigned'}</p>
                )}
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Home Station</label>
                {isEditing ? (
                  <Select
                    value={editedUser?.assigned_station || 'none'}
                    onValueChange={(value) => setEditedUser({ ...editedUser, assigned_station: value === 'none' ? null : value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue placeholder="Select station" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      <SelectItem value="none">No Station</SelectItem>
                      {stations.map(station => (
                        <SelectItem key={station.id} value={station.id}>
                          Station {station.number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-white flex items-center gap-2">
                    <Building className="w-4 h-4 text-slate-400" />
                    {user?.assigned_station ? `Station ${stations.find(s => s.id === user?.assigned_station)?.number || user?.assigned_station}` : 'Not assigned'}
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Primary Role</label>
                {isEditing ? (
                  <Select
                    value={editedUser.assigned_role || 'none'}
                    onValueChange={(value) => setEditedUser({ ...editedUser, assigned_role: value === 'none' ? null : value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      <SelectItem value="none">No Role</SelectItem>
                      <SelectItem value="captain">Captain</SelectItem>
                      <SelectItem value="engineer">Engineer</SelectItem>
                      <SelectItem value="firefighter">Firefighter</SelectItem>
                      <SelectItem value="paramedic">Paramedic</SelectItem>
                      <SelectItem value="emt">EMT</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-white">{user?.assigned_role ? user.assigned_role.charAt(0).toUpperCase() + user.assigned_role.slice(1) : 'Not assigned'}</p>
                )}
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Secondary Role</label>
                {isEditing ? (
                  <Select
                    value={editedUser?.assigned_role_secondary || 'none'}
                    onValueChange={(value) => setEditedUser({ ...editedUser, assigned_role_secondary: value === 'none' ? null : value })}
                  >
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      <SelectItem value="none">No Role</SelectItem>
                      <SelectItem value="captain">Captain</SelectItem>
                      <SelectItem value="engineer">Engineer</SelectItem>
                      <SelectItem value="firefighter">Firefighter</SelectItem>
                      <SelectItem value="paramedic">Paramedic</SelectItem>
                      <SelectItem value="emt">EMT</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-white">{user?.assigned_role_secondary ? user.assigned_role_secondary.charAt(0).toUpperCase() + user.assigned_role_secondary.slice(1) : 'Not assigned'}</p>
                )}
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
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function UserProfileSystem({ currentUserEmail }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState(null);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['all-users-profiles'],
    queryFn: () => base44.entities.User.list()
  });

  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    const matchesShift = shiftFilter === 'all' || user.assigned_shift === shiftFilter;
    return matchesSearch && matchesRole && matchesShift;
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
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-32 bg-slate-700/50 border-slate-600/50 text-white">
            <SelectValue placeholder="Role" />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="admin">Admins</SelectItem>
            <SelectItem value="user">Users</SelectItem>
          </SelectContent>
        </Select>
        <Select value={shiftFilter} onValueChange={setShiftFilter}>
          <SelectTrigger className="w-32 bg-slate-700/50 border-slate-600/50 text-white">
            <SelectValue placeholder="Shift" />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700">
            <SelectItem value="all">All Shifts</SelectItem>
            <SelectItem value="A">A-Shift</SelectItem>
            <SelectItem value="B">B-Shift</SelectItem>
            <SelectItem value="C">C-Shift</SelectItem>
          </SelectContent>
        </Select>
      </div>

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
      />
    </div>
  );
}