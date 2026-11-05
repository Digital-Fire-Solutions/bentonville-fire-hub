import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { syncEmployeeRotation } from '../../shared/employeeRotationSync.ts';

// Admin-facing entry point: reconcile one employee's rotation shifts right now.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    if (!body.email) return Response.json({ error: 'Missing email' }, { status: 400 });

    const result = await syncEmployeeRotation(base44, {
      email: body.email,
      days: body.days,
      dryRun: body.dry_run === true,
    });

    return Response.json(result);
  } catch (error) {
    console.error('syncEmployeeRotation error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}