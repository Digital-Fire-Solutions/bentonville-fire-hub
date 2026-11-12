import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Camera, Loader2, Mail, Users, Flame, Stethoscope, Calendar, X } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import GlassCard from '@/components/ui/GlassCard';
import { resolveDisplayName } from '@/lib/userNames';
import useSavePreferences from '@/hooks/useSavePreferences';

export default function ProfileSummaryCard({ currentUser, preferences }) {
  const [uploading, setUploading] = useState(false);
  const savePreferences = useSavePreferences(preferences, currentUser.email);

  const { data: ranks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order'),
  });

  const displayName = resolveDisplayName(currentUser);
  const picture = preferences?.profile_picture || '';
  const shift = currentUser.assigned_shift || preferences?.shift;
  const rank = ranks.find((r) => r.id === currentUser.department_rank_id);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      await savePreferences.mutateAsync({ profile_picture: file_url });
      toast.success('Picture updated');
    } catch {
      toast.error('Failed to upload picture');
    } finally {
      setUploading(false);
    }
  };

  return (
    <GlassCard className="mb-6">
      <div className="flex items-start gap-4">
        <div className="relative group flex-shrink-0">
          <div className="absolute inset-0 bg-blue-500/30 rounded-full blur-lg" />
          {picture ? (
            <img
              src={picture}
              alt={displayName}
              className="relative w-20 h-20 rounded-full object-cover border-2 border-white/20 shadow-xl"
            />
          ) : (
            <div className="relative w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center text-3xl font-bold text-white border border-white/20 shadow-xl">
              {(displayName || currentUser.email || '?')[0].toUpperCase()}
            </div>
          )}
          <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
            {uploading ? (
              <Loader2 className="w-6 h-6 text-white animate-spin" />
            ) : (
              <Camera className="w-6 h-6 text-white" />
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
          {picture && !uploading && (
            <button
              onClick={() => savePreferences.mutate({ profile_picture: '' })}
              title="Remove picture"
              className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-slate-800 border border-white/20 text-slate-300 hover:text-white hover:bg-red-600 flex items-center justify-center shadow-lg"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold text-white">{displayName || 'User'}</h2>
          <div className="flex items-center gap-2 mt-1">
            <Mail className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <span className="text-slate-400 text-sm truncate">{currentUser.email}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
            {shift && (
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                <span className="text-blue-400 text-sm font-medium">{shift}-Shift</span>
              </div>
            )}
            {rank && (
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-400" />
                <span className="text-orange-400 text-sm font-medium">{rank.abbreviation || rank.name}</span>
              </div>
            )}
            {currentUser.ems_level && currentUser.ems_level !== 'None' && (
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-blue-400" />
                <span className="text-blue-400 text-sm font-medium">{currentUser.ems_level}</span>
              </div>
            )}
          </div>
          {currentUser.created_date && (
            <div className="flex items-center gap-2 mt-2">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span className="text-slate-500 text-sm">
                Member since {format(new Date(currentUser.created_date), 'MMMM yyyy')}
              </span>
            </div>
          )}
        </div>
      </div>
    </GlassCard>
  );
}