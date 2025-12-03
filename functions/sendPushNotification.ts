import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';
import webpush from 'npm:web-push@3.6.7';

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY");

webpush.setVapidDetails(
  'mailto:notifications@bentonvillefire.com',
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
);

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

    const payload = JSON.stringify({
      title: title || 'Bentonville Fire Hub',
      body: body || 'You have a new notification',
      icon: icon || '/icon-192.png',
      url: url || '/',
      tag: tag || 'default'
    });

    const results = [];

    for (const sub of subscriptions) {
      const pushSubscription = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.keys_p256dh,
          auth: sub.keys_auth
        }
      };

      try {
        await webpush.sendNotification(pushSubscription, payload);
        results.push({ endpoint: sub.endpoint, success: true });
      } catch (error) {
        // If subscription is no longer valid, mark it as inactive
        if (error.statusCode === 410 || error.statusCode === 404) {
          await base44.asServiceRole.entities.PushSubscription.update(sub.id, { is_active: false });
        }
        results.push({ endpoint: sub.endpoint, success: false, error: error.message });
      }
    }

    return Response.json({ success: true, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});