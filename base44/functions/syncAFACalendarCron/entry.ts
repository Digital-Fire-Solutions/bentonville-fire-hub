import { createClient } from 'npm:@base44/sdk@0.8.4';

// This function runs automatically every 24 hours via Deno Deploy cron
Deno.cron("Sync AFA Calendar", "0 0 * * *", async () => {
  try {
    const base44 = createClient({
      serviceRoleKey: Deno.env.get('BASE44_SERVICE_ROLE_KEY'),
      appId: Deno.env.get('BASE44_APP_ID')
    });

    // Use LLM with internet access to browse the live calendar
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `Go to https://www.nwatoa.site/training-calendar/ and navigate through the calendar to extract ALL events from the next 12 months.

The calendar has navigation arrows - use them to browse through each month and collect all events.

IMPORTANT:
- Navigate through ALL 12 months starting from the current month
- Extract every single event you find (ignore "No events" days)
- Make sure you get events from December 2025, January 2026, February 2026, etc. through November 2026

For each event found, extract:
- title: The exact event name shown on the calendar
- date: In YYYY-MM-DD format (like 2025-12-10)
- time: The time shown (like "10am to 11:30am")
- location: The location/address if shown
- description: Any additional details shown

Return ALL events from all 12 months.`,
      add_context_from_internet: true,
      response_json_schema: {
        type: "object",
        properties: {
          events: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                date: { type: "string" },
                time: { type: "string" },
                location: { type: "string" },
                description: { type: "string" }
              },
              required: ["title", "date"]
            }
          }
        }
      }
    });

    const events = response.events || [];

    // Get existing AFA events
    const existingEvents = await base44.entities.Event.filter({ type: 'afa' });
    
    // Delete old AFA events
    for (const event of existingEvents) {
      await base44.entities.Event.delete(event.id);
    }

    // Create new AFA events
    for (const event of events) {
      await base44.entities.Event.create({
        title: event.title,
        date: event.date,
        time: event.time || '',
        location: event.location || '',
        description: event.description || '',
        type: 'afa'
      });
    }

    console.log(`AFA Calendar synced: ${events.length} events`);

  } catch (error) {
    console.error('Error syncing AFA calendar:', error);
  }
});

// HTTP handler for manual sync
Deno.serve(async (req) => {
  return Response.json({ 
    message: "AFA Calendar auto-sync is configured to run every 24 hours at midnight" 
  });
});