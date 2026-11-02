import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import { userDisplayName } from '../../shared/personName.ts';

// Generates a monthly certification expiration report and emails all Training Officers (and admins).
// Called by the monthly automation scheduler OR manually by an admin.

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Allow scheduled (no user) OR admin/training_officer users
    let user = null;
    try { user = await base44.auth.me(); } catch (_) { /* scheduled call */ }

    if (user && user.role !== 'admin' && user.role !== 'training_officer') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const now = new Date();
    const ninetyDaysOut = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    // Fetch data as service role
    const allUsers = await base44.asServiceRole.entities.User.list();
    const allCerts = await base44.asServiceRole.entities.TrainingCertification.list();

    // Identify Training Officers and Admins
    const recipients = allUsers.filter(u => u.role === 'training_officer' || u.role === 'admin');

    if (recipients.length === 0) {
      return Response.json({ success: true, message: 'No training officers or admins found to email.' });
    }

    // Certs expiring within 90 days OR already expired
    const relevantCerts = allCerts.filter(c => {
      if (!c.expiration_date) return false;
      const exp = new Date(c.expiration_date);
      return exp <= ninetyDaysOut; // includes expired (exp < now)
    });

    const userMap = allUsers.reduce((acc, u) => { acc[u.email] = u; return acc; }, {});

    // Group by certification name
    const grouped = relevantCerts.reduce((acc, c) => {
      const key = c.certification_name || 'Unknown';
      if (!acc[key]) acc[key] = [];
      acc[key].push(c);
      return acc;
    }, {});

    const sortedGroups = Object.keys(grouped).sort();

    const formatDate = (d) => {
      const date = new Date(d);
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const daysDiff = (d) => Math.floor((new Date(d) - now) / (1000 * 60 * 60 * 24));

    const statusColor = (days) => {
      if (days < 0) return '#dc2626';
      if (days <= 30) return '#ea580c';
      if (days <= 60) return '#d97706';
      return '#16a34a';
    };

    const statusLabel = (days) => {
      if (days < 0) return `EXPIRED ${Math.abs(days)}d ago`;
      if (days <= 30) return `${days}d left — URGENT`;
      if (days <= 60) return `${days}d left — Renew Soon`;
      return `${days}d left`;
    };

    // Build HTML email body
    const month = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const expiredCount = relevantCerts.filter(c => daysDiff(c.expiration_date) < 0).length;
    const urgentCount = relevantCerts.filter(c => { const d = daysDiff(c.expiration_date); return d >= 0 && d <= 30; }).length;
    const warningCount = relevantCerts.filter(c => { const d = daysDiff(c.expiration_date); return d > 30 && d <= 90; }).length;

    let certSections = '';
    for (const certName of sortedGroups) {
      const members = grouped[certName].sort((a, b) => new Date(a.expiration_date) - new Date(b.expiration_date));
      let rows = '';
      for (const c of members) {
        const days = daysDiff(c.expiration_date);
        const color = statusColor(days);
        const label = statusLabel(days);
        const u = userMap[c.user_email];
        const name = c.user_name || (u ? userDisplayName(u) : '') || c.user_email || 'Unknown';
        const shift = u?.assigned_shift ? `Shift ${u.assigned_shift}` : '';
        rows += `
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 14px; font-weight: 600; color: #1e293b;">${name}</td>
            <td style="padding: 10px 14px; color: #64748b; font-size: 13px;">${shift}</td>
            <td style="padding: 10px 14px; color: #475569;">${c.certifying_body || '—'}</td>
            <td style="padding: 10px 14px; color: #475569;">${formatDate(c.expiration_date)}</td>
            <td style="padding: 10px 14px; font-weight: 700; color: ${color};">${label}</td>
          </tr>`;
      }
      certSections += `
        <div style="margin-bottom: 28px;">
          <div style="background: #1e293b; color: white; padding: 10px 16px; border-radius: 6px 6px 0 0; display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 15px; font-weight: 700;">${certName}</span>
            <span style="font-size: 12px; background: rgba(255,255,255,0.15); padding: 2px 10px; border-radius: 20px;">${members.length} member${members.length !== 1 ? 's' : ''}</span>
          </div>
          <table style="width: 100%; border-collapse: collapse; background: white; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 6px 6px; overflow: hidden;">
            <thead>
              <tr style="background: #f8fafc;">
                <th style="padding: 8px 14px; text-align: left; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em;">Member</th>
                <th style="padding: 8px 14px; text-align: left; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em;">Shift</th>
                <th style="padding: 8px 14px; text-align: left; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em;">Certifying Body</th>
                <th style="padding: 8px 14px; text-align: left; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em;">Expiration</th>
                <th style="padding: 8px 14px; text-align: left; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em;">Status</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    }

    const htmlBody = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 700px; margin: 0 auto; background: #f8fafc; padding: 0;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%); color: white; padding: 28px 32px; border-radius: 10px 10px 0 0;">
          <div style="display: flex; align-items: center; gap: 14px;">
            <div style="width: 48px; height: 48px; background: rgba(255,255,255,0.15); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px;">🎓</div>
            <div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">Monthly Certification Report</h1>
              <p style="margin: 4px 0 0 0; opacity: 0.75; font-size: 13px;">Bentonville Fire Hub · ${month}</p>
            </div>
          </div>
        </div>

        <!-- Summary Cards -->
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 20px 24px; background: white; border-left: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0;">
          <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 14px; text-align: center;">
            <p style="margin: 0; font-size: 28px; font-weight: 800; color: #dc2626;">${expiredCount}</p>
            <p style="margin: 4px 0 0; font-size: 11px; color: #ef4444; font-weight: 600; text-transform: uppercase;">Expired</p>
          </div>
          <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 14px; text-align: center;">
            <p style="margin: 0; font-size: 28px; font-weight: 800; color: #ea580c;">${urgentCount}</p>
            <p style="margin: 4px 0 0; font-size: 11px; color: #f97316; font-weight: 600; text-transform: uppercase;">Expiring &lt; 30d</p>
          </div>
          <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 14px; text-align: center;">
            <p style="margin: 0; font-size: 28px; font-weight: 800; color: #d97706;">${warningCount}</p>
            <p style="margin: 4px 0 0; font-size: 11px; color: #f59e0b; font-weight: 600; text-transform: uppercase;">Expiring 31–90d</p>
          </div>
        </div>

        <!-- Cert Sections -->
        <div style="padding: 20px 24px; background: white; border-left: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0;">
          ${sortedGroups.length === 0 ? '<p style="color: #64748b; text-align: center; padding: 20px;">No certifications expiring in the next 90 days.</p>' : certSections}
        </div>

        <!-- Footer -->
        <div style="background: #1e293b; color: #94a3b8; padding: 16px 24px; border-radius: 0 0 10px 10px; font-size: 12px; text-align: center;">
          <p style="margin: 0;">This is an automated monthly report from Bentonville Fire Hub. For questions, contact your Training Officer.</p>
          <p style="margin: 6px 0 0; opacity: 0.6;">Confidential — For Internal Use Only</p>
        </div>
      </div>`;

    // Send to all recipients
    const results = [];
    for (const recipient of recipients) {
      if (!recipient.email) continue;
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: recipient.email,
          from_name: 'Bentonville Fire Hub Training',
          subject: `[Training Report] Certification Expiration Report — ${month}`,
          body: htmlBody
        });
        results.push({ email: recipient.email, status: 'sent' });
      } catch (err) {
        results.push({ email: recipient.email, status: 'failed', error: err.message });
      }
    }

    return Response.json({
      success: true,
      month,
      total_certs_in_report: relevantCerts.length,
      recipients_notified: results.filter(r => r.status === 'sent').length,
      results
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});