import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin access required' }, { status: 403 });
    }

    const { category_id, station_id } = await req.json();

    if (!category_id || !station_id) {
      return Response.json({ error: 'category_id and station_id are required' }, { status: 400 });
    }

    // Define mechanical check items
    const mechanicalItems = [
      // Mechanical values
      { label: 'Odometer', category_type: 'mechanical', input_type: 'numeric', unit: 'miles', order: 1 },
      { label: 'Fuel Level', category_type: 'fluids', input_type: 'numeric', unit: '%', order: 2 },
      { label: 'Coolant Level', category_type: 'fluids', input_type: 'pass_fail', order: 3 },
      { label: 'DEF Level', category_type: 'fluids', input_type: 'pass_fail', order: 4 },
      { label: 'Windshield Wiper Fluid', category_type: 'fluids', input_type: 'pass_fail', order: 5 },
      { label: 'Brake Fluid', category_type: 'fluids', input_type: 'pass_fail', order: 6 },
      
      // Tire PSI
      { label: 'Front Left Tire PSI', category_type: 'tires', input_type: 'numeric', unit: 'PSI', order: 7 },
      { label: 'Front Right Tire PSI', category_type: 'tires', input_type: 'numeric', unit: 'PSI', order: 8 },
      { label: 'Rear Left Outer Tire PSI', category_type: 'tires', input_type: 'numeric', unit: 'PSI', order: 9 },
      { label: 'Rear Left Inner Tire PSI', category_type: 'tires', input_type: 'numeric', unit: 'PSI', order: 10 },
      { label: 'Rear Right Inner Tire PSI', category_type: 'tires', input_type: 'numeric', unit: 'PSI', order: 11 },
      { label: 'Rear Right Outer Tire PSI', category_type: 'tires', input_type: 'numeric', unit: 'PSI', order: 12 },
      
      // Emergency lights
      { label: 'Emergency Lights', category_type: 'electrical', input_type: 'pass_fail', order: 13 }
    ];

    // Create check items
    const createdItems = [];
    for (const item of mechanicalItems) {
      const created = await base44.asServiceRole.entities.CheckItem.create({
        category_id,
        station_id,
        name: item.label,
        label: item.label,
        category_type: item.category_type,
        input_type: item.input_type,
        unit: item.unit,
        order: item.order,
        check_frequency: 'daily',
        is_active: true
      });
      createdItems.push(created);
    }

    return Response.json({
      success: true,
      message: `Created ${createdItems.length} mechanical check items`,
      items: createdItems
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});