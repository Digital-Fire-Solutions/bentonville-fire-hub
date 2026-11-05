import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, X, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function PendingInvitesList() {
  const queryClient = useQueryClient();

  const { data: invites = [] } = useQuery({
    queryKey: ['pending-user-profiles'],
    queryFn: () => base44.entities.PendingUserProfile.filter({ status: 'pending' })
  });

  const handleCancel = async (invite) => {
    await base44.entities.PendingUserProfile.delete(invite.id);
    await queryClient.invalidateQueries({ queryKey: ['pending-user-profiles'] });
    toast.success(`Pending invitation for ${invite.email} removed`);
  };

  if (invites.length === 0) return null;

  return (
    <div className="bg-slate-900/50 border border-orange-500/30 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Clock className="w-4 h-4 text-orange-400" />
        <h4 className="text-white font-semibold text-sm">
          Pending Invitations ({invites.length})
        </h4>
        <span className="text-xs text-slate-400">
          Profile applies automatically when they accept and sign in
        </span>
      </div>
      <div className="space-y-2">
        {invites.map(invite => (
          <div
            key={invite.id}
            className="flex items-center gap-3 bg-slate-800/50 border border-slate-700/50 rounded-lg px-3 py-2"
          >
            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm truncate">
                {[invite.first_name, invite.last_name].filter(Boolean).join(' ') || invite.email}
              </p>
              <p className="text-slate-400 text-xs truncate">
                {invite.email}
                {invite.invited_at ? ` · sent ${format(new Date(invite.invited_at), 'MMM d, yyyy')}` : ''}
              </p>
            </div>
            {invite.role && invite.role !== 'user' && (
              <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                {invite.role.replace('_', ' ')}
              </span>
            )}
            <button
              onClick={() => handleCancel(invite)}
              title="Remove pending invitation"
              className="text-slate-500 hover:text-red-400 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}