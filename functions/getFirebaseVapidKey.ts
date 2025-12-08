import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

const FIREBASE_VAPID_KEY = Deno.env.get("FIREBASE_VAPID_KEY");

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return Response.json({ vapidKey: FIREBASE_VAPID_KEY });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});