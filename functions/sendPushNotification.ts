import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

const FIREBASE_SERVER_KEY = Deno.env.get("FIREBASE_SERVER_KEY");

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { user_email, title, body, icon, url, tag } = await req.json();

    // Get all active push subscriptions for the target user
    const subscriptions = await base44.asServiceRole.entities.PushSubscription.filter({
      user_email: user_email,
      is_active: true
    });

    if (subscriptions.length === 0) {
      return Response.json({ success: false, message: 'No active subscriptions found' });
    }

    const results = [];

    for (const sub of subscriptions) {
      const fcmToken = sub.endpoint;

      const message = {
        to: fcmToken,
        notification: {
          title: title || 'Bentonville Fire Hub',
          body: body || 'You have a new notification',
          icon: icon || '/icon-192.png',
          click_action: url || '/',
          tag: tag || 'default'
        },
        data: {
          url: url || '/'
        }
      };

      try {
        const response = await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            'Authorization': `key=${FIREBASE_SERVER_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(message)
        });

        const result = await response.json();

        if (response.ok && result.success === 1) {
          results.push({ token: fcmToken, success: true });
        } else {
          // If token is invalid, mark subscription as inactive
          if (result.results?.[0]?.error === 'NotRegistered' || result.results?.[0]?.error === 'InvalidRegistration') {
            await base44.asServiceRole.entities.PushSubscription.update(sub.id, { is_active: false });
          }
          results.push({ token: fcmToken, success: false, error: result.results?.[0]?.error || 'Unknown error' });
        }
      } catch (error) {
        results.push({ token: fcmToken, success: false, error: error.message });
      }
    }

    return Response.json({ success: true, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});