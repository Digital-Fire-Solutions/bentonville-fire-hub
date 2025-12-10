import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // Verify user is authenticated
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { message, target_shifts, target_roles } = await req.json();

    if (!message) {
      return Response.json({ error: 'Message is required' }, { status: 400 });
    }

    // Get all users
    const allUsers = await base44.asServiceRole.entities.User.list();
    
    // Filter users based on shifts and roles
    let targetUsers = allUsers;
    
    if (target_shifts && target_shifts.length > 0) {
      targetUsers = targetUsers.filter(u => target_shifts.includes(u.assigned_shift));
    }
    
    if (target_roles && target_roles.length > 0) {
      targetUsers = targetUsers.filter(u => 
        target_roles.includes(u.role) || 
        target_roles.includes(u.assigned_role) ||
        target_roles.includes(u.secondary_role)
      );
    }

    // Get user preferences for SMS notifications
    const allPreferences = await base44.asServiceRole.entities.UserPreferences.list();
    const targetEmails = targetUsers.map(u => u.email);
    const usersWithSMS = allPreferences.filter(p => 
      p.sms_notifications_enabled && 
      p.phone_number && 
      targetEmails.includes(p.created_by)
    );

    let smsCount = 0;
    let emailCount = 0;

    // Send SMS to users with SMS enabled
    for (const pref of usersWithSMS) {
      try {
        await base44.asServiceRole.functions.invoke('sendSMS', {
          to: pref.phone_number,
          message: `🚨 COVERAGE NEEDED: ${message}`
        });
        smsCount++;
      } catch (error) {
        console.error(`Failed to send SMS to ${pref.phone_number}:`, error);
      }
    }

    // Send email notifications to all target users
    for (const targetUser of targetUsers) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: targetUser.email,
          subject: '🚨 Coverage Alert',
          body: `<h2>Coverage Needed</h2><p>${message}</p>`
        });
        emailCount++;
      } catch (error) {
        console.error(`Failed to send email to ${targetUser.email}:`, error);
      }
    }

    return Response.json({
      success: true,
      sms_sent: smsCount,
      emails_sent: emailCount,
      message: `Alert sent: ${smsCount} SMS, ${emailCount} emails`
    });

  } catch (error) {
    console.error('Error sending coverage alert:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});