import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

export default function CoverageAlertButton() {
  const [showDialog, setShowDialog] = useState(false);
  const [message, setMessage] = useState('');

  const { data: users = [] } = useQuery({
    queryKey: ['all-users-coverage'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: preferences = [] } = useQuery({
    queryKey: ['all-preferences-coverage'],
    queryFn: () => base44.entities.UserPreferences.list()
  });

  const sendCoverageMutation = useMutation({
    mutationFn: async (message) => {
      const usersWithSMS = preferences.filter(p => p.sms_notifications_enabled && p.phone_number);
      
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
      
      // Also send email notifications
      await base44.functions.invoke('sendEmailNotifications', {
        type: 'system',
        title: '🚨 Coverage Alert',
        message: message,
        priority: 'urgent'
      });

      return usersWithSMS.length;
    },
    onSuccess: (count) => {
      toast.success(`Coverage alert sent to ${count} user${count !== 1 ? 's' : ''}`);
      setShowDialog(false);
      setMessage('');
    },
    onError: () => {
      toast.error('Failed to send coverage alerts');
    }
  });

  return (
    <>
      <Button 
        onClick={() => setShowDialog(true)} 
        className="bg-gradient-to-r from-red-500 to-orange-600 hover:from-red-400 hover:to-orange-500"
      >
        <AlertTriangle className="w-4 h-4 mr-2" />
        Send Coverage Alert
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
            <p className="text-slate-400 text-sm">
              This will send an SMS text and email to all users with notifications enabled.
            </p>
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
                📱 {preferences.filter(p => p.sms_notifications_enabled && p.phone_number).length} users will receive SMS
              </p>
              <p className="text-blue-300 text-sm">
                📧 {users.length} users will receive email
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