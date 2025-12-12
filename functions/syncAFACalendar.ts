import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Fetch the calendar data using LLM with internet context
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `Visit https://www.nwatoa.site/training-calendar/ and extract all training events/classes from the calendar.
      
      For each event, extract:
      - title (event name)
      - date (in YYYY-MM-DD format)
      - time (if available)
      - location (if available)
      - description (any additional details)
      
      Return ONLY events that are scheduled (not "No events" entries).
      Format the output as a JSON array of event objects.`,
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