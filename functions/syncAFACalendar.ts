import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Use LLM with internet access to browse the calendar and extract events
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `Go to https://www.nwatoa.site/training-calendar/ and extract ALL training events/classes from the calendar.

IMPORTANT: 
- The calendar shows a monthly view. You need to look at the ENTIRE calendar page.
- Extract ONLY real events that are listed (skip "No events" entries)
- Look for event titles, dates, times, and locations on the calendar
- For each real event you find, extract:
  * title: The exact event name shown
  * date: In YYYY-MM-DD format 
  * time: The time shown (e.g., "10am to 11:30am")
  * location: The venue/address if provided
  * description: Any additional details

Return every single event you can find on that page. Be thorough and check all months visible.`,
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