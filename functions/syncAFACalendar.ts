import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Download the 2025 and 2026 PDF schedules
    const pdf2025Url = 'https://www.nwatoa.site/wp-content/uploads/2025/08/2025-TOA-Open-Class-Schedule-AUG122025.pdf';
    const pdf2026Url = 'https://www.nwatoa.site/wp-content/uploads/2025/10/2026-TOA-Open-Class-Schedule-OCT102025.pdf';
    
    // Fetch PDFs
    const [pdf2025Response, pdf2026Response] = await Promise.all([
      fetch(pdf2025Url),
      fetch(pdf2026Url)
    ]);
    
    const [pdf2025Blob, pdf2026Blob] = await Promise.all([
      pdf2025Response.blob(),
      pdf2026Response.blob()
    ]);
    
    // Upload PDFs to get file URLs for LLM processing
    const [upload2025, upload2026] = await Promise.all([
      base44.integrations.Core.UploadFile({ file: pdf2025Blob }),
      base44.integrations.Core.UploadFile({ file: pdf2026Blob })
    ]);
    
    // Extract events from both PDFs
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `Parse these NWA TOA training class schedule PDFs and extract ALL training classes and events listed.

For each class/event in the PDFs, extract:
- title: The exact class name/title from the PDF
- date: The date in YYYY-MM-DD format
- time: The time if listed
- location: The location/venue/department
- description: The class type or description

Extract EVERY SINGLE class from BOTH PDF files. Be thorough and don't skip any entries.`,
      file_urls: [upload2025.file_url, upload2026.file_url],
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
      message: `Synced ${created.length} AFA/IFSTA training events from PDFs`,
      events: created
    });

  } catch (error) {
    return Response.json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
});