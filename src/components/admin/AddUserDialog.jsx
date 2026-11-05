import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UserPlus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  email: '',
  role: 'user',
  phone_number: '',
  assigned_shift: '',
  assigned_station: '',
  department_rank_id: '',
  ems_level: '',
  state_license_number: '',
  national_registry_number: ''
};

const selectClass = 'bg-slate-700 border-slate-600 text-white';
const contentClass = 'bg-slate-800 border-slate-700 text-white';
const itemClass = 'text-white focus:bg-slate-700 focus:text-white';

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs text-slate-400 block mb-1">{label}</label>
      {children}
    </div>
  );
}

export default function AddUserDialog({ isOpen, onClose, invitedBy }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const { data: stations = [] } = useQuery({
    queryKey: ['stations-profiles'],
    queryFn: () => base44.entities.Station.filter({ is_active: true }, 'number')
  });

  const { data: departmentRanks = [] } = useQuery({
    queryKey: ['department-ranks'],
    queryFn: () => base44.entities.DepartmentRank.list('order')
  });

  const { data: emsLevels = [] } = useQuery({
    queryKey: ['ems-levels'],
    queryFn: () => base44.entities.EMSLevel.list('order')
  });

  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const closeAndReset = () => {
    setForm(EMPTY_FORM);
    onClose();
  };

  const handleSubmit = async () => {
    const email = form.email.trim().toLowerCase();
    if (!form.first_name.trim() || !form.last_name.trim()) {
      toast.error('First and last name are required');
      return;
    }
    if (!email) {
      toast.error('Email is required');
      return;
    }

    setSaving(true);
    try {
      const existing = await base44.entities.User.filter({ email });
      if (existing.length > 0) {
        toast.error('A user with that email already exists');
        return;
      }

      const pending = await base44.entities.PendingUserProfile.filter({ email, status: 'pending' });
      if (pending.length > 0) {
        toast.error('An invitation is already pending for that email');
        return;
      }

      await base44.users.inviteUser(email, form.role);

      await base44.entities.PendingUserProfile.create({
        email,
        role: form.role,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone_number: form.phone_number.trim(),
        assigned_shift: form.assigned_shift || undefined,
        assigned_station: form.assigned_station || undefined,
        department_rank_id: form.department_rank_id || undefined,
        ems_level: form.ems_level || undefined,
        state_license_number: form.state_license_number.trim(),
        national_registry_number: form.national_registry_number.trim(),
        status: 'pending',
        invited_by: invitedBy || null,
        invited_at: new Date().toISOString()
      });

      await queryClient.invalidateQueries({ queryKey: ['pending-user-profiles'] });
      toast.success(`Invitation sent to ${email}`);
      closeAndReset();
    } catch (error) {
      toast.error(error?.message || 'Failed to send invitation');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeAndReset()}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-orange-400" />
            Add User
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Build the full profile now and send an email invitation. Once they accept and set a
            password, this profile is applied to their account automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          <div className="bg-slate-800/50 rounded-xl p-4 grid md:grid-cols-2 gap-4">
            <Field label="First Name *">
              <Input
                value={form.first_name}
                onChange={(e) => set('first_name', e.target.value)}
                placeholder="First name"
                className="bg-slate-700 border-slate-600 text-white"
              />
            </Field>
            <Field label="Last Name *">
              <Input
                value={form.last_name}
                onChange={(e) => set('last_name', e.target.value)}
                placeholder="Last name"
                className="bg-slate-700 border-slate-600 text-white"
              />
            </Field>
            <Field label="Email *">
              <Input
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
                placeholder="name@bentonvillefd.gov"
                className="bg-slate-700 border-slate-600 text-white"
              />
            </Field>
            <Field label="App Role">
              <Select value={form.role} onValueChange={(v) => set('role', v)}>
                <SelectTrigger className={selectClass}>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent className={contentClass}>
                  <SelectItem value="user" className={itemClass}>User</SelectItem>
                  <SelectItem value="admin" className={itemClass}>Admin</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Phone Number">
              <Input
                value={form.phone_number}
                onChange={(e) => set('phone_number', e.target.value)}
                placeholder="+1 (479) 000-0000"
                className="bg-slate-700 border-slate-600 text-white"
              />
            </Field>
          </div>

          <div className="bg-slate-800/50 rounded-xl p-4 grid md:grid-cols-2 gap-4">
            <Field label="Assigned Shift">
              <Select value={form.assigned_shift || 'none'} onValueChange={(v) => set('assigned_shift', v === 'none' ? '' : v)}>
                <SelectTrigger className={selectClass}>
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent className={contentClass}>
                  <SelectItem value="none" className={itemClass}>No Shift</SelectItem>
                  <SelectItem value="A" className={itemClass}>A-Shift</SelectItem>
                  <SelectItem value="B" className={itemClass}>B-Shift</SelectItem>
                  <SelectItem value="C" className={itemClass}>C-Shift</SelectItem>
                  <SelectItem value="Administration" className={itemClass}>Administration</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Home Station">
              <Select value={form.assigned_station || 'none'} onValueChange={(v) => set('assigned_station', v === 'none' ? '' : v)}>
                <SelectTrigger className={selectClass}>
                  <SelectValue placeholder="Select station" />
                </SelectTrigger>
                <SelectContent className={contentClass}>
                  <SelectItem value="none" className={itemClass}>No Station</SelectItem>
                  {stations.map(station => (
                    <SelectItem key={station.id} value={station.id} className={itemClass}>
                      Station {station.number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Department Rank">
              <Select value={form.department_rank_id || 'none'} onValueChange={(v) => set('department_rank_id', v === 'none' ? '' : v)}>
                <SelectTrigger className={selectClass}>
                  <SelectValue placeholder="Select rank" />
                </SelectTrigger>
                <SelectContent className={contentClass}>
                  <SelectItem value="none" className={itemClass}>No Rank</SelectItem>
                  {departmentRanks.map(r => (
                    <SelectItem key={r.id} value={r.id} className={itemClass}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="EMS Level">
              <Select value={form.ems_level || 'none'} onValueChange={(v) => set('ems_level', v === 'none' ? '' : v)}>
                <SelectTrigger className={selectClass}>
                  <SelectValue placeholder="Select EMS level" />
                </SelectTrigger>
                <SelectContent className={contentClass}>
                  <SelectItem value="none" className={itemClass}>No EMS Level</SelectItem>
                  {emsLevels.map(l => (
                    <SelectItem key={l.id} value={l.name} className={itemClass}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="State License Number">
              <Input
                value={form.state_license_number}
                onChange={(e) => set('state_license_number', e.target.value)}
                placeholder="State license/cert #"
                className="bg-slate-700 border-slate-600 text-white"
              />
            </Field>
            <Field label="National Registry (NREMT) #">
              <Input
                value={form.national_registry_number}
                onChange={(e) => set('national_registry_number', e.target.value)}
                placeholder="A-XXXXXXX"
                className="bg-slate-700 border-slate-600 text-white"
              />
            </Field>
          </div>

          <div className="flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={closeAndReset}
              className="border-slate-600 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={saving} className="bg-orange-600 hover:bg-orange-700">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
              {saving ? 'Sending Invitation...' : 'Send Invitation'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}