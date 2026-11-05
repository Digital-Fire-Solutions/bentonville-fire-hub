import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { syncEmployeeRotation } from '../../shared/employeeRotationSync.ts';

// Applies a profile an admin prepared when inviting a new user.
// Runs on sign-in for the signed-in user only, so an invited member is
// dropped straight into the rank/station/shift the admin set up.
const PROFILE_FIELDS = [
  'first_name',
  'last_name',
  'phone_number',
  'assigned_shift',
  'assigned_station',
  'department_rank_id',
  'ems_level',
  'state_license_number',
  'national_registry_number'
];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const email = (user.email || '').toLowerCase();
    if (!email) return Response.json({ applied: false });

    const invites = await base44.asServiceRole.entities.PendingUserProfile.filter({ email, status: 'pending' });
    const invite = invites[0];
    if (!invite) return Response.json({ applied: false });

    const updates: Record<string, unknown> = {};
    for (const field of PROFILE_FIELDS) {
      const value = invite[field];
      if (value !== undefined && value !== null && value !== '') {
        updates[field] = value;
      }
    }

    if (Object.keys(updates).length > 0) {
      await base44.asServiceRole.entities.User.update(user.id, updates);

      // New hire just landed on their station/shift — build their rotation now
      // instead of waiting for the next manual regeneration.
      try {
        await syncEmployeeRotation(base44, { email, days: 120 });
      } catch (e) {
        console.warn('rotation sync failed for', email, e?.message);
      }
    }

    await base44.asServiceRole.entities.PendingUserProfile.update(invite.id, {
      status: 'applied',
      applied_at: new Date().toISOString()
    });

    return Response.json({ applied: true, first_name: invite.first_name || null });
  } catch (error) {
    return Response.json({ error: error.message || 'Failed to apply profile' }, { status: 500 });
  }
}