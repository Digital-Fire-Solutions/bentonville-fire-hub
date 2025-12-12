import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

// This function runs automatically every 24 hours via Deno Deploy cron
Deno.cron("Sync AFA Calendar", "0 0 * * *", async () => {
  try {
    const base44 = await createClientFromRequest(new Request("http://localhost"));

    // Fetch the calendar webpage
    const calendarResponse = await fetch('https://www.nwatoa.site/training-calendar/');
    const html = await calendarResponse.text();
    
    // Use LLM to parse the HTML and extract all events
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `Parse this HTML from the NWA TOA training calendar and extract ALL training events/classes.
      
The calendar is a monthly view that contains events. Look for event entries with titles, dates, times, and locations.
Skip any entries that say "No events".

For each event found, extract:
- title: The event name/title
- date: Convert to YYYY-MM-DD format (the HTML shows dates like "December 10, 2025" or similar)
- time: Extract the time if shown (like "10am to 11:30am")
- location: The location/address if provided
- description: Any additional details

Return ALL events you find across all months visible in the calendar.

HTML Content:
${html}`,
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
    const existingEvents = await base44.asServiceRole.entities.Event.filter({ type: 'afa' });
    
    // Delete old AFA events
    for (const event of existingEvents) {
      await base44.asServiceRole.entities.Event.delete(event.id);
    }

    // Create new AFA events
    for (const event of events) {
      await base44.asServiceRole.entities.Event.create({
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