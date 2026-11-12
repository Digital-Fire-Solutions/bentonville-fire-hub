import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';

const ROLE_CAPABILITIES = {
  battalion_chief: ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt', 'other'],
  captain: ['captain', 'engineer', 'firefighter', 'paramedic', 'emt', 'other'],
  engineer: ['engineer', 'firefighter', 'other'],
  paramedic: ['paramedic', 'emt', 'firefighter', 'other'],
  firefighter: ['firefighter', 'other'],
  emt: ['emt', 'firefighter', 'other'],
  other: ['other'],
};

function canFillRole(employeeRole, requiredRole) {
  if (!requiredRole || requiredRole === 'any') return true;
  return (ROLE_CAPABILITIES[employeeRole] || []).includes(requiredRole);
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const { shift_date, shift_type, station, role, reason, priority, hours, batch_size, station_name, notes } = await req.json();
    if (!shift_date || !station || !role) return Response.json({ error: 'Missing required fields' }, { status: 400 });

    // Gather all active users
    const allUsers = await base44.asServiceRole.entities.User.list();

    // Exclude people already working that date
    const dayShifts = await base44.asServiceRole.entities.EmployeeShift.list('-start_date', 2000);
    const workingEmails = new Set(
      dayShifts.filter(s => s.status !== 'cancelled' && s.start_date === shift_date).map(s => s.employee_email)
    );

    // Exclude people on approved leave that date
    const timeOff = await base44.asServiceRole.entities.TimeOffRequest.list('-created_date', 1000);
    const onLeaveEmails = new Set(
      timeOff.filter(t => t.status === 'approved' && t.start_date <= shift_date && (t.end_date || t.start_date) >= shift_date).map(t => t.employee_email)
    );

    // OT hours in last 60 days for equity sorting
    const sixtyDaysAgo = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
    const recentOT = dayShifts.filter(s => s.is_overtime && s.start_date >= sixtyDaysAgo);
    const otCounts = {};
    recentOT.forEach(s => { otCounts[s.employee_email] = (otCounts[s.employee_email] || 0) + 1; });

    // Callback list order (manual ordering set by admin)
    const callbackLists = await base44.asServiceRole.entities.CallbackListOrder.filter({ list_type: 'shift' });
    const orderMap = {};
    callbackLists.forEach(list => {
      (list.user_order || []).forEach(u => { if (!u.hidden) orderMap[u.email] = u.position; });
    });

    // User preferences for phone numbers
    const allPrefs = await base44.asServiceRole.entities.UserPreferences.list();

    const eligible = [];
    for (const u of allUsers) {
      if (u.is_active === false) continue;
      if (!u.email || u.email.toLowerCase().includes('test')) continue;
      if (workingEmails.has(u.email)) continue;
      if (onLeaveEmails.has(u.email)) continue;
      if (!canFillRole(u.assigned_role, role)) continue;
      const pref = allPrefs.find(p => p.created_by_id === u.id);
      eligible.push({
        email: u.email,
        name: userDisplayName(u),
        role: u.assigned_role || 'firefighter',
        phone: pref?.phone_number || null,
        ot_count: otCounts[u.email] || 0,
        callback_position: orderMap[u.email] ?? 999,
      });
    }

    // Sort: fewest OT hours first, then callback list position
    eligible.sort((a, b) => a.ot_count - b.ot_count || a.callback_position - b.callback_position);

    // Create the callback request with the cascade state
    const callback = await base44.asServiceRole.entities.CallbackRequest.create({
      shift_date,
      shift_type: shift_type || 'A',
      station,
      role,
      reason: reason || 'minimum_staffing',
      priority: priority || 'routine',
      hours: hours || 24,
      notes: notes || '',
      created_by: userDisplayName(user),
      status: 'open',
      responses: [],
      cascade_list: eligible.map(e => ({ email: e.email, name: e.name, role: e.role, ot_count: e.ot_count, phone: e.phone })),
      notified: [],
    });

    // Send SMS to the first batch
    const batchSize = batch_size || 3;
    const batch = eligible.slice(0, batchSize);
    const label = station_name || station;
    const message = `BFD Callback: ${role} needed ${shift_date} at ${label}. ${(hours || 24)}h OT shift.${notes ? ` Note: ${notes}` : ''} Open the app to accept.`;

    const notified = [];
    for (const person of batch) {
      if (person.phone) {
        try {
          await base44.asServiceRole.functions.invoke('sendSMS', { to: person.phone, message });
          notified.push({ email: person.email, name: person.name, sent: true, sent_at: new Date().toISOString() });
        } catch (e) {
          notified.push({ email: person.email, name: person.name, sent: false, error: e.message });
        }
      } else {
        notified.push({ email: person.email, name: person.name, sent: false, error: 'No phone number on file' });
      }
    }

    // Record who was notified
    await base44.asServiceRole.entities.CallbackRequest.update(callback.id, { notified });

    return Response.json({
      success: true,
      callback_id: callback.id,
      eligible_count: eligible.length,
      notified,
    });
  } catch (error) {
    console.error('runCallbackCascade error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}