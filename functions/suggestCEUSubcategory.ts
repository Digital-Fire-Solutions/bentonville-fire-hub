import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { training_title, training_type } = await req.json();

    // Get all subcategories for this training type
    const subcategories = await base44.entities.CEUSubcategory.filter({ training_type });

    if (!subcategories.length) {
      return Response.json({ suggestion: null });
    }

    const titleLower = training_title.toLowerCase();

    // Find best match based on keywords
    let bestMatch = null;
    let matchScore = 0;

    for (const sub of subcategories) {
      const keywords = sub.keywords || [];
      const matchCount = keywords.filter(kw => titleLower.includes(kw.toLowerCase())).length;
      
      if (matchCount > matchScore) {
        matchScore = matchCount;
        bestMatch = sub;
      }
    }

    return Response.json({
      suggestion: bestMatch,
      score: matchScore
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});