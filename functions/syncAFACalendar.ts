import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Use LLM with internet access to browse the live calendar
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `Go to https://www.nwatoa.site/training-calendar/ and look at the monthly calendar view on that page.

Extract ONLY the events that are actually shown on the calendar (ignore "No events" days).

For each event on the calendar, extract:
- title: The exact event name shown
- date: In YYYY-MM-DD format (like 2025-12-10)
- time: The time shown (like "10am to 11:30am")
- location: The location/address if shown
- description: Any additional details

Be precise and only return events that are actually displayed on the calendar. The calendar shows events month by month.`,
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
    const existingEvents = await base44.asServiceRole.entities.Event.filter({ type: 'afa' });
    
    // Delete old AFA events (cleanup before syncing)
    for (const event of existingEvents) {
      await base44.asServiceRole.entities.Event.delete(event.id);
    }

    // Create new AFA events
    const created = [];
    for (const event of events) {
      const newEvent = await base44.asServiceRole.entities.Event.create({
        title: event.title,
        date: event.date,
        time: event.time || '',
        location: event.location || '',
        description: event.description || '',
        type: 'afa'
      });
      created.push(newEvent);
    }

    return Response.json({
      success: true,
      message: `Synced ${created.length} AFA/IFSTA training events`,
      events: created
    });

  } catch (error) {
    return Response.json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
});