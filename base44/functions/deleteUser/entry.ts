import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

// Deletes a user account at the platform level using the service role.
// Unlike a client-side User entity delete (which only removes the profile record
// and leaves the auth account intact), the service-role delete removes the user's
// account entirely so they can no longer log in and must create a new account.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const caller = await base44.auth.me();
    if (!caller) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (caller.role !== 'admin') {
      return Response.json({ error: 'Forbidden — admins only' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const userId = body?.userId;
    if (!userId) return Response.json({ error: 'userId is required' }, { status: 400 });

    // Prevent admins from deleting their own account
    if (userId === caller.id) {
      return Response.json({ error: 'You cannot delete your own account' }, { status: 400 });
    }

    // Clean up the user's preferences (best effort) so they don't orphan
    try {
      const prefs = await base44.asServiceRole.entities.UserPreferences.filter({ created_by_id: userId });
      await Promise.all(
        (prefs || []).map((p) => base44.asServiceRole.entities.UserPreferences.delete(p.id))
      );
    } catch (e) {
      // Non-critical — continue to account deletion
    }

    // Delete the user account via the service role. This is the platform-level
    // delete that revokes the user's login access (same engine the Dashboard uses).
    await base44.asServiceRole.entities.User.delete(userId);

    return Response.json({ success: true, userId });
  } catch (error) {
    return Response.json({ error: error.message || 'Failed to delete user' }, { status: 500 });
  }
}