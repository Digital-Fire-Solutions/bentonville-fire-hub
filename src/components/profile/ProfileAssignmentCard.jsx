import React, { useState } from 'react';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';
import { Users, Shield, Save, Loader2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import GlassCard from '@/components/ui/GlassCard';
import useSavePreferences from '@/hooks/useSavePreferences';

export default function ProfileAssignmentCard({ currentUser, preferences }) {
  const { platoons } = usePlatoonOptions();
  const savePreferences = useSavePreferences(preferences, currentUser.email);

  const [shift, setShift] = useState(preferences?.shift || '');
  const [team, setTeam] = useState(preferences?.specialty_team || 'none');

  const assignedShift = currentUser.assigned_shift;

  const handleSave = () => {
    savePreferences.mutate(
      { shift, specialty_team: team === 'none' ? '' : team },
      { onSuccess: () => toast.success('Assignment updated') }
    );
  };

  return (
    <GlassCard className="border-blue-500/20">
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <Users className="w-5 h-5 text-blue-400" />
        Shift & Team
      </h3>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label className="text-slate-300">Your Shift</Label>
          {assignedShift ? (
            <>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800/50 border border-white/10 text-white w-40">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-sm font-medium">{assignedShift}-Shift</span>
              </div>
              <p className="text-slate-500 text-sm">
                Set by an administrator. Schedule, payroll, and chat all follow this platoon.
              </p>
            </>
          ) : (
            <>
              <Select value={shift} onValueChange={setShift}>
                <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-40">
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {platoons.map((p) => (
                    <SelectItem key={p} value={p} className="text-white">
                      {p}-Shift
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-slate-500 text-sm">
                No platoon assigned yet — choose one to reach your shift chat rooms.
              </p>
            </>
          )}
        </div>

        <div className="space-y-2">
          <Label className="text-slate-300 flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            Specialty Team (Optional)
          </Label>
          <Select value={team} onValueChange={setTeam}>
            <SelectTrigger className="bg-slate-800/50 border-white/10 text-white w-40">
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              <SelectItem value="none" className="text-white">None</SelectItem>
              <SelectItem value="TRT" className="text-white">TRT</SelectItem>
              <SelectItem value="Hazmat" className="text-white">Hazmat</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-slate-500 text-sm">Access to specialty team events, resources, and chat group</p>
        </div>

        <Button
          onClick={handleSave}
          disabled={savePreferences.isPending}
          className="bg-blue-600 hover:bg-blue-700 text-white"
        >
          {savePreferences.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Save Assignment
        </Button>
      </div>
    </GlassCard>
  );
}