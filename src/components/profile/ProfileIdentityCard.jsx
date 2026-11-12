import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { User, Save, Loader2, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import GlassCard from '@/components/ui/GlassCard';
import useSavePreferences from '@/hooks/useSavePreferences';

export default function ProfileIdentityCard({ currentUser, preferences }) {
  const queryClient = useQueryClient();
  const savePreferences = useSavePreferences(preferences, currentUser.email);

  const [firstName, setFirstName] = useState(currentUser.first_name || '');
  const [lastName, setLastName] = useState(currentUser.last_name || '');
  const [chatName, setChatName] = useState(preferences?.chat_display_name || '');

  const saveName = useMutation({
    mutationFn: async () => {
      await base44.auth.updateMe({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      });
      const display = `${firstName.trim()} ${lastName.trim()}`.replace(/\s+/g, ' ').trim();
      if (display && !preferences?.chat_display_name) {
        await savePreferences.mutateAsync({ chat_display_name: display });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['current-user'] });
      toast.success('Name updated');
    },
  });

  return (
    <GlassCard>
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <User className="w-5 h-5 text-blue-400" />
        Personal Information
      </h3>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-slate-300">First Name</Label>
            <Input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First name"
              className="bg-slate-800/50 border-white/10 text-white selectable"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-slate-300">Last Name</Label>
            <Input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last name"
              className="bg-slate-800/50 border-white/10 text-white selectable"
            />
          </div>
        </div>
        <p className="text-slate-500 text-sm">
          This name appears on the schedule, checks, payroll, and messages across the app.
        </p>
        <Button
          onClick={() => saveName.mutate()}
          disabled={saveName.isPending || (!firstName.trim() && !lastName.trim())}
          className="bg-blue-600 hover:bg-blue-700 text-white"
        >
          {saveName.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Save Name
        </Button>

        <div className="pt-4 mt-2 border-t border-white/10 space-y-2">
          <Label className="text-slate-300 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-400" />
            Chat Display Name
          </Label>
          <div className="flex gap-2">
            <Input
              value={chatName}
              onChange={(e) => setChatName(e.target.value)}
              placeholder={currentUser.full_name || 'Your name'}
              className="bg-slate-800/50 border-white/10 text-white selectable"
            />
            <Button
              onClick={() =>
                savePreferences.mutate(
                  { chat_display_name: chatName.trim() },
                  { onSuccess: () => toast.success('Chat name updated') }
                )
              }
              disabled={savePreferences.isPending}
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex-shrink-0"
            >
              Save
            </Button>
          </div>
          <p className="text-slate-500 text-sm">Name shown when you send messages (defaults to your account name)</p>
        </div>
      </div>
    </GlassCard>
  );
}