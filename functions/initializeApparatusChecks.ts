import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // Fetch all active apparatus
    const categories = await base44.entities.CheckCategory.filter({ is_active: true });
    const engineTruckCategories = categories.filter(c => 
      c.name === 'Engine' || c.name === 'Truck'
    );

    if (engineTruckCategories.length === 0) {
      return Response.json({ message: 'No Engine or Truck apparatus found' }, { status: 200 });
    }

    // Mandatory check items for engines/trucks
    const mandatoryItems = [
      { label: 'Odometer Reading', category: 'mechanical' },
      { label: 'Fuel Level', category: 'fluids' },
      { label: 'Oil Level', category: 'fluids' },
      { label: 'Coolant Level', category: 'fluids' },
      { label: 'Transmission Fluid', category: 'fluids' },
      { label: 'Brake Fluid', category: 'fluids' },
      { label: 'Power Steering Fluid', category: 'fluids' },
      { label: 'Windshield Washer Fluid', category: 'fluids' },
      { label: 'Tire Pressure - Front Left', category: 'tires' },
      { label: 'Tire Pressure - Front Right', category: 'tires' },
      { label: 'Tire Pressure - Rear Left', category: 'tires' },
      { label: 'Tire Pressure - Rear Right', category: 'tires' },
      { label: 'Tire Condition - Front Left', category: 'tires' },
      { label: 'Tire Condition - Front Right', category: 'tires' },
      { label: 'Tire Condition - Rear Left', category: 'tires' },
      { label: 'Tire Condition - Rear Right', category: 'tires' },
      { label: 'Engine Start - Cold Start', category: 'engine' },
      { label: 'Engine Start - Warm Start', category: 'engine' },
      { label: 'Engine Idle Quality', category: 'engine' },
      { label: 'Engine Noise/Knocking', category: 'engine' },
      { label: 'Brakes - Responsiveness', category: 'brakes' },
      { label: 'Brakes - Soft/Spongy Pedal', category: 'brakes' },
      { label: 'Brakes - Pulling to Side', category: 'brakes' },
      { label: 'Brake Warning Light', category: 'brakes' },
      { label: 'ABS System', category: 'brakes' },
      { label: 'Steering - Responsiveness', category: 'steering' },
      { label: 'Steering - Loose/Tight', category: 'steering' },
      { label: 'Power Steering Function', category: 'steering' },
      { label: 'Battery - Visual Inspection', category: 'electrical' },
      { label: 'Battery - Terminals Clean', category: 'electrical' },
      { label: 'Alternator Output', category: 'electrical' },
      { label: 'Lights - Headlights', category: 'electrical' },
      { label: 'Lights - Taillights', category: 'electrical' },
      { label: 'Lights - Brake Lights', category: 'electrical' },
      { label: 'Lights - Turn Signals', category: 'electrical' },
      { label: 'Wipers - Condition', category: 'electrical' },
      { label: 'Wipers - Function', category: 'electrical' },
      { label: 'Air Conditioning', category: 'climate' },
      { label: 'Heating System', category: 'climate' },
      { label: 'Defroster', category: 'climate' },
      { label: 'Seatbelts - Driver', category: 'safety' },
      { label: 'Seatbelts - Passenger', category: 'safety' },
      { label: 'Horn Function', category: 'safety' },
      { label: 'Mirrors - Condition/Adjustment', category: 'safety' },
      { label: 'Windows - Operation', category: 'safety' },
      { label: 'Doors - Latch/Locks', category: 'safety' },
      { label: 'Emergency Equipment Check', category: 'equipment' },
      { label: 'Exterior Damage/Leaks', category: 'condition' },
      { label: 'Interior Cleanliness', category: 'condition' }
    ];

    let createdCount = 0;
    let errors = [];

    for (const category of engineTruckCategories) {
      for (const itemDef of mandatoryItems) {
        try {
          const existingItems = await base44.entities.CheckItem.filter({
            category_id: category.id,
            label: itemDef.label
          });

          if (existingItems.length === 0) {
            await base44.entities.CheckItem.create({
              category_id: category.id,
              station_id: category.station_id,
              label: itemDef.label,
              is_mandatory: true,
              category_type: itemDef.category,
              is_active: true,
              order: mandatoryItems.indexOf(itemDef)
            });
            createdCount++;
          }
        } catch (error) {
          errors.push({
            apparatus: category.name,
            item: itemDef.label,
            error: error.message
          });
        }
      }
    }

    return Response.json({
      message: `Initialized apparatus checks`,
      apparatus_count: engineTruckCategories.length,
      items_created: createdCount,
      errors: errors.length > 0 ? errors : null
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});