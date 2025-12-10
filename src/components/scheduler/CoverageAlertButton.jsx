import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Send } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

export default function CoverageAlertButton() {
  const [showDialog, setShowDialog] = useState(false);
  const [message, setMessage] = useState('');
  const [targetType, setTargetType] = useState('all');
  const [selectedShifts, setSelectedShifts] = useState([]);
  const [selectedRoles, setSelectedRoles] = useState([]);

  const { data: users = [] } = useQuery({
    queryKey: ['all-users-coverage'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: preferences = [] } = useQuery({
    queryKey: ['all-preferences-coverage'],
    queryFn: () => base44.entities.UserPreferences.list()
  });

  const getFilteredUsers = () => {
    if (targetType === 'all') return users;
    
    let filtered = users;
    
    if (targetType === 'shifts' && selectedShifts.length > 0) {
      filtered = filtered.filter(u => selectedShifts.includes(u.assigned_shift));
    }
    
    if (selectedRoles.length > 0) {
      // AND logic: user must have ALL selected roles
      filtered = filtered.filter(u => {
        const userRole = u.role || u.assigned_role;
        return selectedRoles.includes(userRole);
      });
    }
    
    return filtered;
  };

  const handleRoleToggle = (role) => {
    setSelectedRoles(prev => 
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role]
    );
  };

  const sendCoverageMutation = useMutation({
    mutationFn: async (message) => {
      const targetUsers = getFilteredUsers();
      const targetEmails = targetUsers.map(u => u.email);
      const usersWithSMS = preferences.filter(p => 
        p.sms_notifications_enabled && p.phone_number && targetEmails.includes(p.created_by)
      );
      
      for (const pref of usersWithSMS) {
        try {
          await base44.functions.invoke('sendSMS', {
            to: pref.phone_number,
            message: `🚨 COVERAGE NEEDED: ${message}`
          });
        } catch (error) {
          console.error(`Failed to send SMS to ${pref.phone_number}:`, error);
        }
      }
      
      // Send email notifications to filtered users
      for (const user of targetUsers) {
        try {
          await base44.integrations.Core.SendEmail({
            to: user.email,
            subject: '🚨 Coverage Alert',
            body: `<h2>Coverage Needed</h2><p>${message}</p>`
          });
        } catch (error) {
          console.error(`Failed to send email to ${user.email}:`, error);
        }
      }

      return { sms: usersWithSMS.length, email: targetUsers.length };
    },
    onSuccess: (counts) => {
      toast.success(`Alert sent: ${counts.sms} SMS, ${counts.email} emails`);
      setShowDialog(false);
      setMessage('');
      setTargetType('all');
      setSelectedShifts([]);
      setSelectedRoles([]);
    },
    onError: () => {
      toast.error('Failed to send coverage alerts');
    }
  });

  return (
    <>
      <Button 
        size="sm"
        onClick={() => setShowDialog(true)} 
        className="bg-red-600 hover:bg-red-700 h-7 px-2 text-xs"
      >
        Coverage
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-slate-900 border-slate-700/50 text-white !fixed !top-[50%] !left-[50%] !-translate-x-1/2 !-translate-y-1/2">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400" />
              Send Coverage Alert
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-slate-300 text-sm font-medium">Send To</label>
              <Select value={targetType} onValueChange={(val) => { setTargetType(val); setSelectedShifts([]); setSelectedRoles([]); }}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700">
                  <SelectItem value="all">All Users</SelectItem>
                  <SelectItem value="shifts">Specific Shifts</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {targetType === 'shifts' && (
              <div className="space-y-2">
                <label className="text-slate-300 text-sm font-medium">Shifts</label>
                <div className="flex gap-2">
                  {['A', 'B', 'C'].map(shift => (
                    <Button
                      key={shift}
                      size="sm"
                      onClick={() => setSelectedShifts(prev => 
                        prev.includes(shift) ? prev.filter(s => s !== shift) : [...prev, shift]
                      )}
                      className={selectedShifts.includes(shift) 
                        ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600' 
                        : 'bg-slate-700/50 hover:bg-slate-700 text-slate-300 border-slate-600/50'}
                    >
                      {shift}-Shift
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-slate-300 text-sm font-medium">Filter by Role (Optional)</label>
              <div className="grid grid-cols-2 gap-2">
                {['captain', 'engineer', 'firefighter', 'paramedic', 'emt'].map(role => (
                  <Button
                    key={role}
                    size="sm"
                    onClick={() => handleRoleToggle(role)}
                    className={selectedRoles.includes(role) 
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600' 
                      : 'bg-slate-700/50 hover:bg-slate-700 text-slate-300 border-slate-600/50'}
                  >
                    {role.charAt(0).toUpperCase() + role.slice(1)}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-slate-300 text-sm font-medium">Alert Message</label>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g., Need coverage for A-Shift Station 3 on 12/15..."
                className="bg-slate-800/50 border-slate-700/50 min-h-24"
              />
            </div>
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
              <p className="text-blue-300 text-sm">
                📱 {preferences.filter(p => p.sms_notifications_enabled && p.phone_number && getFilteredUsers().map(u => u.email).includes(p.created_by)).length} users will receive SMS
              </p>
              <p className="text-blue-300 text-sm">
                📧 {getFilteredUsers().length} users will receive email
              </p>
            </div>
            <Button 
              onClick={() => sendCoverageMutation.mutate(message)} 
              disabled={!message.trim() || sendCoverageMutation.isPending}
              className="w-full bg-gradient-to-r from-red-500 to-orange-600 hover:from-red-400 hover:to-orange-500"
            >
              <Send className="w-4 h-4 mr-2" />
              {sendCoverageMutation.isPending ? 'Sending...' : 'Send Coverage Alert'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}