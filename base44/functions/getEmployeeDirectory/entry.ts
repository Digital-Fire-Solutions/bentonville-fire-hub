import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Any authenticated user can read the public employee directory — needed so
    // non-admins (who get 403 on User.list) can still pick swap targets.
    const users = await base44.asServiceRole.entities.User.list();
    const directory = users
      .filter(u =>
        !String(u.email || '').toLowerCase().includes('test') &&
        !String(u.full_name || '').toLowerCase().includes('test')
      )
      .map(u => ({
        email: u.email,
        full_name: u.full_name,
        first_name: u.first_name || null,
        last_name: u.last_name || null,
        assigned_role: u.assigned_role || null,
        assigned_shift: u.assigned_shift || null,
        assigned_station: u.assigned_station || null,
        secondary_role: u.secondary_role || null,
        department_rank_id: u.department_rank_id || null,
        ems_level: u.ems_level || null,
        phone_number: u.phone_number || null,
        disabled: u.disabled === true,
        is_active: u.is_active !== false,
      }));

    return Response.json(directory);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}