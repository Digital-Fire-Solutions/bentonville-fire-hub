import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Upload, X, CheckSquare, Square, ChevronDown, ChevronRight, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import GlassCard from '../ui/GlassCard';
import { toast } from 'sonner';
import { getUserDisplayName } from '../utils/userUtils';
import usePlatoonOptions from '@/hooks/usePlatoonOptions';

const TRAINING_TYPES = ['EMS', 'Fire', 'HazMat', 'TRT', 'General', 'Leadership'];

export default function BulkCertUpload({ onClose }) {
  const queryClient = useQueryClient();
  const { platoonsWithAdmin } = usePlatoonOptions();
  const [certName, setCertName] = useState('');
  const [certifyingBody, setCertifyingBody] = useState('');
  const [trainingType, setTrainingType] = useState('');
  const [selectedEmails, setSelectedEmails] = useState(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users-list-admin'],
    queryFn: () => base44.entities.User.list(),
  });

  const shifts = platoonsWithAdmin;

  const ASSIGNED_ROLES = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

  const filteredUsers = useMemo(() => {
    if (roleFilter === 'all') return allUsers;
    return allUsers.filter(u => u.assigned_role === roleFilter || u.assigned_role_secondary === roleFilter);
  }, [allUsers, roleFilter]);

  const usersByShift = useMemo(() => {
    return shifts.reduce((acc, s) => {
      acc[s] = filteredUsers.filter(u => u.assigned_shift === s || (!u.assigned_shift && s === 'Administration'));
      return acc;
    }, {});
  }, [filteredUsers]);

  const toggleUser = (email) => {
    setSelectedEmails(prev => {
      const next = new Set(prev);
      next.has(email) ? next.delete(email) : next.add(email);
      return next;
    });
  };

  const selectAll = () => setSelectedEmails(new Set(filteredUsers.map(u => u.email)));
  const deselectAll = () => setSelectedEmails(new Set());

  const selectShift = (shift) => {
    const shiftEmails = (usersByShift[shift] || []).map(u => u.email);
    setSelectedEmails(prev => {
      const next = new Set(prev);
      shiftEmails.forEach(e => next.add(e));
      return next;
    });
  };

  const deselectShift = (shift) => {
    const shiftEmails = new Set((usersByShift[shift] || []).map(u => u.email));
    setSelectedEmails(prev => {
      const next = new Set(prev);
      shiftEmails.forEach(e => next.delete(e));
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!certName || selectedEmails.size === 0) {
      toast.error('Enter a certification name and select at least one user.');
      return;
    }
    setSubmitting(true);
    try {
      const selectedUsers = allUsers.filter(u => selectedEmails.has(u.email));
      const records = selectedUsers.map(u => ({
      user_email: u.email,
      user_name: getUserDisplayName(u),
        certification_name: certName,
        certifying_body: certifyingBody || '',
        training_type: trainingType || 'General',
        needs_completion: true, // flag user to fill in details
      }));

      for (const rec of records) {
        await base44.entities.TrainingCertification.create(rec);
      }

      queryClient.invalidateQueries(['all-certifications-admin']);
      queryClient.invalidateQueries(['certifications']);
      toast.success(`Certification pushed to ${records.length} member${records.length !== 1 ? 's' : ''}. They'll be prompted to complete details.`);
      onClose?.();
    } catch (err) {
      toast.error('Failed: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const allSelected = filteredUsers.length > 0 && filteredUsers.every(u => selectedEmails.has(u.email));

  return (
    <div className="space-y-5">
      {/* Cert Details */}
      <GlassCard padding="p-5">
        <h4 className="text-white font-semibold mb-4 flex items-center gap-2">
          <Upload className="w-4 h-4 text-amber-400" /> Certification Details
        </h4>
        <div className="space-y-3">
          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Certification Name <span className="text-red-400">*</span></Label>
            <Input
              value={certName}
              onChange={e => setCertName(e.target.value)}
              className="bg-slate-800 border-slate-700 text-white"
              placeholder="e.g., NREMT Paramedic, Firefighter II"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-slate-400 text-xs mb-1 block">Certifying Body</Label>
              <Input
                value={certifyingBody}
                onChange={e => setCertifyingBody(e.target.value)}
                className="bg-slate-800 border-slate-700 text-white"
                placeholder="e.g., NREMT, IFSAC"
              />
            </div>
            <div>
              <Label className="text-slate-400 text-xs mb-1 block">Category</Label>
              <Select value={trainingType} onValueChange={setTrainingType}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {TRAINING_TYPES.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-amber-300 text-xs">Issue date, expiration date, and cert number are optional here. Members will be prompted to fill those in on their own profile.</p>
          </div>
        </div>
      </GlassCard>

      {/* User Selection */}
      <GlassCard padding="p-5">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-white font-semibold flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" /> Select Members
            <span className="text-sm text-slate-400 font-normal">({selectedEmails.size} selected)</span>
          </h4>
          <div className="flex gap-2">
            <button onClick={selectAll} className="text-xs text-blue-400 hover:text-blue-300 underline">Select All</button>
            <span className="text-slate-600">·</span>
            <button onClick={deselectAll} className="text-xs text-slate-400 hover:text-white underline">Clear</button>
          </div>
        </div>

        {/* Role filter */}
        <div className="flex flex-wrap gap-2 mb-3">
          {['all', ...ASSIGNED_ROLES].map(r => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-all capitalize ${roleFilter === r ? 'bg-purple-500/20 border-purple-500/40 text-purple-300' : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'}`}
            >
              {r === 'all' ? 'All Roles' : r.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Shift quick-selects */}
        <div className="flex flex-wrap gap-2 mb-4">
          {shifts.map(s => {
            const shiftUsers = usersByShift[s] || [];
            const allShiftSelected = shiftUsers.length > 0 && shiftUsers.every(u => selectedEmails.has(u.email));
            return (
              <button
                key={s}
                onClick={() => allShiftSelected ? deselectShift(s) : selectShift(s)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-all ${allShiftSelected ? 'bg-blue-500/20 border-blue-500/40 text-blue-300' : 'bg-slate-700/50 border-slate-600 text-slate-400 hover:text-white'}`}
              >
                {allShiftSelected ? '✓ ' : ''}Shift {s} ({shiftUsers.length})
              </button>
            );
          })}
        </div>

        {/* Individual user list grouped by shift */}
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
          {shifts.map(s => {
            const shiftUsers = usersByShift[s] || [];
            if (shiftUsers.length === 0) return null;
            return (
              <div key={s}>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5 px-1">Shift {s}</p>
                <div className="space-y-1">
                  {shiftUsers.map(u => {
                    const checked = selectedEmails.has(u.email);
                    return (
                      <button
                        key={u.email}
                        onClick={() => toggleUser(u.email)}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border transition-all text-left ${checked ? 'bg-blue-500/10 border-blue-500/30' : 'bg-slate-800/40 border-white/5 hover:bg-white/5'}`}
                      >
                        {checked
                          ? <CheckSquare className="w-4 h-4 text-blue-400 flex-shrink-0" />
                          : <Square className="w-4 h-4 text-slate-500 flex-shrink-0" />}
                        <span className="text-white text-sm font-medium">{getUserDisplayName(u)}</span>
                        <span className="text-slate-500 text-xs ml-auto">{u.assigned_role || ''}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {/* Users with no shift */}
          {filteredUsers.filter(u => !u.assigned_shift).map(u => {
            const checked = selectedEmails.has(u.email);
            return (
              <button
                key={u.email}
                onClick={() => toggleUser(u.email)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border transition-all text-left ${checked ? 'bg-blue-500/10 border-blue-500/30' : 'bg-slate-800/40 border-white/5 hover:bg-white/5'}`}
              >
                {checked ? <CheckSquare className="w-4 h-4 text-blue-400 flex-shrink-0" /> : <Square className="w-4 h-4 text-slate-500 flex-shrink-0" />}
                <span className="text-white text-sm font-medium">{getUserDisplayName(u)}</span>
              </button>
            );
          })}
        </div>
      </GlassCard>

      <div className="flex gap-3">
        <Button variant="outline" onClick={onClose} className="flex-1 border-slate-600 text-slate-300">Cancel</Button>
        <Button
          onClick={handleSubmit}
          disabled={submitting || !certName || selectedEmails.size === 0}
          className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
          {submitting ? 'Uploading…' : `Push to ${selectedEmails.size} Member${selectedEmails.size !== 1 ? 's' : ''}`}
        </Button>
      </div>
    </div>
  );
}