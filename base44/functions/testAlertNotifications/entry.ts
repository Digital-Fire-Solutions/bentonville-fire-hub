import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
    }

    const { alertType } = await req.json();

    const results = {
      alertType: alertType || 'both',
      apparatusAlerts: {},
      narcoticsAlerts: {}
    };

    // Test Apparatus Alerts
    if (!alertType || alertType === 'apparatus' || alertType === 'both') {
      const apparatusRecipients = await base44.asServiceRole.entities.AlertRecipient.filter({ is_active: true });
      const checklistAlerts = await base44.asServiceRole.entities.ChecklistAlert.filter({ is_resolved: false }, '-created_date', 5);
      
      results.apparatusAlerts = {
        recipientCount: apparatusRecipients.length,
        recipients: apparatusRecipients.map(r => ({ name: r.user_name, email: r.user_email })),
        activeAlerts: checklistAlerts.length,
        alertSample: checklistAlerts.slice(0, 2).map(a => ({
          category: a.category_name,
          item: a.item_name,
          station: a.station_id,
          date: a.created_date
        }))
      };

      // Send test email to apparatus recipients
      if (apparatusRecipients.length > 0) {
        const emailResults = [];
        for (const recipient of apparatusRecipients) {
          try {
            await base44.integrations.Core.SendEmail({
              to: recipient.user_email,
              subject: '[TEST] Apparatus Alert System Check',
              body: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <div style="background: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                    <h1 style="margin: 0; font-size: 24px;">🚨 TEST: Apparatus Alert System</h1>
                  </div>
                  <div style="background: #f8fafc; padding: 20px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
                    <p style="color: #334155; font-size: 16px; line-height: 1.6;">
                      This is a <strong>TEST EMAIL</strong> to verify your apparatus alert notifications are working correctly.
                    </p>
                    <p style="color: #334155; font-size: 16px; line-height: 1.6;">
                      You are configured to receive critical alerts about apparatus checks and maintenance issues.
                    </p>
                    <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 16px 0;">
                      <p style="margin: 0; color: #92400e; font-size: 14px;">
                        <strong>Active Alerts:</strong> ${checklistAlerts.length}<br>
                        <strong>Recipient List:</strong> ${apparatusRecipients.length} user(s)
                      </p>
                    </div>
                    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
                    <p style="color: #64748b; font-size: 14px; margin: 0;">
                      Test sent by: ${userDisplayName(user)} (${user.email})
                    </p>
                  </div>
                </div>
              `
            });
            emailResults.push({ email: recipient.user_email, status: 'sent' });
          } catch (err) {
            emailResults.push({ email: recipient.user_email, status: 'failed', error: err.message });
          }
        }
        results.apparatusAlerts.emailResults = emailResults;
      }
    }

    // Test Narcotics Alerts
    if (!alertType || alertType === 'narcotics' || alertType === 'both') {
      const narcoticsRecipients = await base44.asServiceRole.entities.NarcoticsNotificationUser.filter({ is_active: true });
      const narcoticsAlerts = await base44.asServiceRole.entities.NarcoticsAlert.filter({ is_resolved: false }, '-created_date', 5);
      
      results.narcoticsAlerts = {
        recipientCount: narcoticsRecipients.length,
        recipients: narcoticsRecipients.map(r => ({ name: r.user_name, email: r.user_email })),
        activeAlerts: narcoticsAlerts.length,
        alertSample: narcoticsAlerts.slice(0, 2).map(a => ({
          medication: a.medication_name,
          type: a.alert_type,
          message: a.message,
          date: a.created_date
        }))
      };

      // Send test email to narcotics recipients
      if (narcoticsRecipients.length > 0) {
        const emailResults = [];
        for (const recipient of narcoticsRecipients) {
          try {
            await base44.integrations.Core.SendEmail({
              to: recipient.user_email,
              subject: '[TEST] Narcotics Alert System Check',
              body: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <div style="background: #9333ea; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                    <h1 style="margin: 0; font-size: 24px;">🛡️ TEST: Narcotics Alert System</h1>
                  </div>
                  <div style="background: #f8fafc; padding: 20px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
                    <p style="color: #334155; font-size: 16px; line-height: 1.6;">
                      This is a <strong>TEST EMAIL</strong> to verify your narcotics alert notifications are working correctly.
                    </p>
                    <p style="color: #334155; font-size: 16px; line-height: 1.6;">
                      You are configured to receive critical alerts about narcotics inventory, discrepancies, and expiration warnings.
                    </p>
                    <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 16px 0;">
                      <p style="margin: 0; color: #92400e; font-size: 14px;">
                        <strong>Active Alerts:</strong> ${narcoticsAlerts.length}<br>
                        <strong>Recipient List:</strong> ${narcoticsRecipients.length} user(s)
                      </p>
                    </div>
                    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
                    <p style="color: #64748b; font-size: 14px; margin: 0;">
                      Test sent by: ${userDisplayName(user)} (${user.email})
                    </p>
                  </div>
                </div>
              `
            });
            emailResults.push({ email: recipient.user_email, status: 'sent' });
          } catch (err) {
            emailResults.push({ email: recipient.user_email, status: 'failed', error: err.message });
          }
        }
        results.narcoticsAlerts.emailResults = emailResults;
      }
    }

    return Response.json({ 
      success: true, 
      message: 'Alert notification test completed',
      results 
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});