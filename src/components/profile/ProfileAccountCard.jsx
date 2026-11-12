import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut, Trash2, AlertCircle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import GlassCard from '@/components/ui/GlassCard';

export default function ProfileAccountCard({ currentUser, preferences }) {
  const [showDialog, setShowDialog] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [clearing, setClearing] = useState(false);
  const queryClient = useQueryClient();

  const handleClear = async () => {
    if (confirmation !== 'CLEAR') {
      toast.error('Please type CLEAR to confirm');
      return;
    }
    setClearing(true);
    try {
      if (preferences?.id) {
        await base44.entities.UserPreferences.delete(preferences.id);
      }
      queryClient.invalidateQueries({ queryKey: ['user-preferences', currentUser.email] });
      queryClient.invalidateQueries({ queryKey: ['user-preferences-all'] });
      toast.success('Personal settings cleared');
      setShowDialog(false);
      setConfirmation('');
    } catch {
      toast.error('Could not clear your settings');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard className="border-slate-500/20">
        <h3 className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
          <LogOut className="w-5 h-5 text-slate-300" />
          Sign Out
        </h3>
        <p className="text-slate-400 text-sm mb-4">You will need to sign in again to use the hub.</p>
        <Button
          onClick={() => base44.auth.logout()}
          variant="outline"
          className="w-full border-slate-500/30 text-slate-200 hover:bg-slate-500/10"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Log Out
        </Button>
      </GlassCard>

      <GlassCard className="border-red-500/20 bg-red-500/5">
        <h3 className="text-lg font-semibold text-white mb-2 flex items-center gap-2">
          <Trash2 className="w-5 h-5 text-red-400" />
          Clear My Personal Settings
        </h3>
        <p className="text-slate-400 text-sm mb-4">
          Removes your profile picture, chat name, phone number, favorites, and display preferences.
        </p>
        <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-800/40 border border-white/10 mb-4">
          <ShieldCheck className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
          <p className="text-slate-400 text-sm">
            This does not delete your account or your department records. Your login, schedule, checks, and
            certifications stay. To have your account removed, contact an administrator.
          </p>
        </div>
        <Button
          onClick={() => setShowDialog(true)}
          variant="outline"
          className="w-full border-red-500/40 text-red-400 hover:bg-red-500/10 hover:border-red-500/60"
        >
          <Trash2 className="w-4 h-4 mr-2" />
          Clear Personal Settings
        </Button>
      </GlassCard>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-slate-900 border-red-500/50 text-white w-[95vw] max-w-md shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-400">
              <AlertCircle className="w-6 h-6" />
              Clear Personal Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
              <p className="text-sm text-red-300">
                Your picture, chat name, phone number, favorites, and preferences will be removed. You stay
                signed in and your account is not deleted.
              </p>
            </div>
            <div>
              <Label className="text-slate-300 mb-2 block">
                Type <span className="font-bold text-red-400">CLEAR</span> to confirm
              </Label>
              <Input
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="CLEAR"
                className="bg-slate-800/50 border-slate-700/50 text-white selectable"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setShowDialog(false);
                  setConfirmation('');
                }}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleClear}
                disabled={confirmation !== 'CLEAR' || clearing}
                className="flex-1 bg-red-600 hover:bg-red-700 font-bold disabled:opacity-50"
              >
                {clearing ? 'Clearing…' : 'Clear Settings'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}