import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { nremtNumber } = await req.json();

    if (!nremtNumber) {
      return Response.json({ error: 'NREMT number required' }, { status: 400 });
    }

    // TODO: Replace with actual CAPCE API integration
    // This is a stub implementation. You'll need to:
    // 1. Get API credentials for CAPCE (if available) or set up a third-party provider
    // 2. Call the appropriate endpoint with the NREMT number
    // 3. Parse the response to extract course data
    
    // Example: Fetch from external CAPCE provider API
    // For now, returning mock data structure
    const mockCredits = [
      {
        id: 'capce-001',
        course_name: 'Advanced Airway Management',
        provider: 'CAPCE Accredited Provider',
        category: 'EMS',
        hours: 2,
        completion_date: '2026-01-15',
      },
      {
        id: 'capce-002',
        course_name: 'Cardiac Arrhythmias',
        provider: 'CAPCE Accredited Provider',
        category: 'EMS',
        hours: 1.5,
        completion_date: '2026-02-10',
      },
    ];

    return Response.json({
      success: true,
      nremtNumber,
      credits: mockCredits,
      message: `Retrieved ${mockCredits.length} CAPCE credits for ${nremtNumber}`
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});