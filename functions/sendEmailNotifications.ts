import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { type, title, message, priority } = await req.json();

    // Get all users with their preferences
    const allUsers = await base44.asServiceRole.entities.User.list();
    const allPreferences = await base44.asServiceRole.entities.UserPreferences.list();

    const results = [];

    for (const targetUser of allUsers) {
      // Find user's preferences
      const userPrefs = allPreferences.find(p => p.created_by === targetUser.email);
      
      // Check if user wants this type of notification
      let shouldNotify = true;
      if (userPrefs) {
        if (type === 'bulletin' && userPrefs.bulletin_notifications_enabled === false) {
          shouldNotify = false;
        }
        if (type === 'weather_alert' && userPrefs.weather_alerts_enabled === false) {
          shouldNotify = false;
        }
      }

      if (shouldNotify && targetUser.email) {
        try {
          await base44.integrations.Core.SendEmail({
            to: targetUser.email,
            subject: `[Bentonville Fire Hub] ${title}`,
            body: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: ${priority === 'urgent' ? '#dc2626' : priority === 'important' ? '#ea580c' : '#1e40af'}; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                  <h1 style="margin: 0; font-size: 24px;">${title}</h1>
                  <p style="margin: 5px 0 0 0; opacity: 0.9;">${type === 'weather_alert' ? 'Weather Alert' : 'Department Bulletin'}</p>
                </div>
                <div style="background: #f8fafc; padding: 20px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
                  <p style="color: #334155; font-size: 16px; line-height: 1.6; margin: 0;">${message}</p>
                  <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
                  <p style="color: #64748b; font-size: 14px; margin: 0;">
                    You're receiving this because you have email notifications enabled. 
                    Visit your Profile settings to manage notification preferences.
                  </p>
                </div>
              </div>
            `
          });
          results.push({ email: targetUser.email, status: 'sent' });
        } catch (err) {
          results.push({ email: targetUser.email, status: 'failed', error: err.message });
        }
      }
    }

    return Response.json({ success: true, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});