import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    // Get all active check items
    const items = await base44.asServiceRole.entities.CheckItem.filter({ is_active: true });

    // Deactivate all check items
    for (const item of items) {
      await base44.asServiceRole.entities.CheckItem.update(item.id, { is_active: false });
    }

    return Response.json({
      success: true,
      message: `Cleared ${items.length} check items`
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});