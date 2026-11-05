import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const target = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / DAY_MS);
}

function certStatus(days: number | null): string {
  if (days === null) return 'no_expiration';
  if (days < 0) return 'expired';
  if (days <= 30) return 'urgent';
  if (days <= 90) return 'expiring';
  return 'current';
}

// Answers "am I current on my certs?" for one employee, or "who's behind on certs?" for
// training officers and admins. Expiration math lives here so the assistant never estimates.
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const isTrainingStaff = user.role === 'admin' || user.role === 'training_officer';

    // Department-wide view — who is expired, urgent, or expiring
    if (body?.department === true) {
      if (!isTrainingStaff) {
        return Response.json({ error: 'Only admins and training officers can review the whole department.' }, { status: 403 });
      }

      const [certs, emsCerts] = await Promise.all([
        base44.asServiceRole.entities.TrainingCertification.list(),
        base44.asServiceRole.entities.EMSCertification.list(),
      ]);

      const flagged: any[] = [];
      for (const c of certs) {
        if (!c.expiration_date) continue;
        const days = daysUntil(c.expiration_date);
        const status = certStatus(days);
        if (status === 'current' || status === 'no_expiration') continue;
        flagged.push({
          employee: c.user_name || c.user_email,
          email: c.user_email,
          certification: c.certification_name,
          certifying_body: c.certifying_body || null,
          expires: c.expiration_date,
          days_left: days,
          status,
        });
      }
      for (const e of emsCerts) {
        const rows = [
          { certification: `NREMT ${e.nremt_level || 'certification'}`.trim(), expires: e.nremt_expiration_date, body: 'NREMT' },
          { certification: 'State EMS license', expires: e.state_license_expiration_date, body: e.state || 'State' },
        ];
        for (const row of rows) {
          if (!row.expires) continue;
          const days = daysUntil(row.expires);
          const status = certStatus(days);
          if (status === 'current' || status === 'no_expiration') continue;
          flagged.push({
            employee: e.user_name || e.user_email,
            email: e.user_email,
            certification: row.certification,
            certifying_body: row.body,
            expires: row.expires,
            days_left: days,
            status,
          });
        }
      }

      flagged.sort((a, b) => a.days_left - b.days_left);

      return Response.json({
        mode: 'department',
        expired: flagged.filter((f) => f.status === 'expired').length,
        urgent_within_30_days: flagged.filter((f) => f.status === 'urgent').length,
        expiring_within_90_days: flagged.filter((f) => f.status === 'expiring').length,
        total_flagged: flagged.length,
        most_urgent: flagged.slice(0, 15),
      });
    }

    // Individual view — own records, or another employee's for training staff
    const requestedEmail = String(body?.email || '').trim();
    const targetEmail = requestedEmail || user.email;
    const isSelf = String(targetEmail).toLowerCase() === String(user.email || '').toLowerCase();
    if (!isSelf && !isTrainingStaff) {
      return Response.json({ error: 'You can only look up your own training records.' }, { status: 403 });
    }

    const emailQuery = { user_email: targetEmail };
    const [emsRecs, certs, ceus, assignments] = isSelf
      ? await Promise.all([
          base44.entities.EMSCertification.filter(emailQuery),
          base44.entities.TrainingCertification.filter(emailQuery),
          base44.entities.CEURecord.filter(emailQuery),
          base44.entities.CEUAssignment.filter({ assigned_to_email: targetEmail }),
        ])
      : await Promise.all([
          base44.asServiceRole.entities.EMSCertification.filter(emailQuery),
          base44.asServiceRole.entities.TrainingCertification.filter(emailQuery),
          base44.asServiceRole.entities.CEURecord.filter(emailQuery),
          base44.asServiceRole.entities.CEUAssignment.filter({ assigned_to_email: targetEmail }),
        ]);

    const ems = emsRecs[0] || null;
    const cycleStart = ems?.cycle_start_date ? new Date(ems.cycle_start_date) : new Date(Date.now() - 730 * DAY_MS);

    const earnedByType: Record<string, number> = {};
    let earnedInCycle = 0;
    for (const c of ceus) {
      if (!c.completion_date) continue;
      if (new Date(c.completion_date) < cycleStart) continue;
      const hours = Number(c.ceu_hours) || 0;
      earnedInCycle += hours;
      const type = c.training_type || 'General';
      earnedByType[type] = (earnedByType[type] || 0) + hours;
    }

    const certifications = certs
      .map((c) => {
        const days = daysUntil(c.expiration_date);
        return {
          certification: c.certification_name,
          certifying_body: c.certifying_body || null,
          training_type: c.training_type || null,
          expires: c.expiration_date || null,
          days_left: days,
          status: c.expiration_date ? certStatus(days) : 'no_expiration',
          needs_completion: !!c.needs_completion,
        };
      })
      .sort((a, b) => (a.days_left === null ? 99999 : a.days_left) - (b.days_left === null ? 99999 : b.days_left));

    const assignedTraining = assignments
      .filter((a) => a.status !== 'completed')
      .map((a) => {
        const days = daysUntil(a.due_date);
        return {
          training: a.training_title,
          training_type: a.training_type || null,
          required_hours: a.required_hours ?? null,
          due: a.due_date || null,
          days_left: days,
          status: a.status || 'pending',
          overdue: days !== null && days < 0,
        };
      })
      .sort((a, b) => (a.days_left === null ? 99999 : a.days_left) - (b.days_left === null ? 99999 : b.days_left));

    const employeeName = ems?.user_name || certs[0]?.user_name || ceus[0]?.user_name
      || assignments[0]?.assigned_to_name || (isSelf ? (user.full_name || null) : null) || targetEmail;

    return Response.json({
      mode: 'individual',
      employee: { name: employeeName, email: targetEmail },
      ems: ems
        ? {
            level: ems.nremt_level || null,
            nremt_number: ems.nremt_number || null,
            nremt_expires: ems.nremt_expiration_date || null,
            nremt_days_left: daysUntil(ems.nremt_expiration_date),
            state_license_expires: ems.state_license_expiration_date || null,
            state_license_days_left: daysUntil(ems.state_license_expiration_date),
            cycle_start: ems.cycle_start_date || null,
            cycle_end: ems.cycle_end_date || null,
            ceus_required: ems.ceus_required ?? null,
          }
        : null,
      ceu_hours_earned_this_cycle: earnedInCycle,
      ceu_hours_by_type: Object.keys(earnedByType).map((type) => ({ training_type: type, hours: earnedByType[type] })),
      certifications,
      assigned_training: assignedTraining,
      records_found: {
        ems: emsRecs.length,
        certifications: certs.length,
        ceu_entries: ceus.length,
        assignments: assignments.length,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}