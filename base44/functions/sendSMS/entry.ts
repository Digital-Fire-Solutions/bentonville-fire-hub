import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { to, message } = await req.json();

    if (!to || !message) {
      return Response.json({ error: 'Missing phone number or message' }, { status: 400 });
    }

    const twilioResponse = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${Deno.env.get('TWILIO_ACCOUNT_SID')}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + btoa(Deno.env.get('TWILIO_ACCOUNT_SID') + ':' + Deno.env.get('TWILIO_AUTH_TOKEN')),
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          From: Deno.env.get('TWILIO_PHONE_NUMBER'),
          To: to,
          Body: message
        }).toString()
      }
    );

    if (!twilioResponse.ok) {
      const error = await twilioResponse.text();
      return Response.json({ error: 'Failed to send SMS', details: error }, { status: twilioResponse.status });
    }

    const result = await twilioResponse.json();
    return Response.json({ success: true, sid: result.sid });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});