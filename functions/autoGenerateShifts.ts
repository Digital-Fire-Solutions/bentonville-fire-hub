import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { userEmail, shift, station, role } = await req.json();

    if (!userEmail || !shift || !station || !role) {
      return Response.json(
        { error: 'Missing required fields: userEmail, shift, station, role' },
        { status: 400 }
      );
    }

    // Get the user's full name
    const users = await base44.asServiceRole.entities.User.filter({ email: userEmail });
    if (!users.length) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }
    const user = users[0];

    // Calculate shift rotation based on 48/96 schedule
    // Dec 10, 2025 is C shift (day 0)
    const getShiftForDate = (date) => {
      const baseDate = new Date('2025-12-10');
      const daysDiff = Math.floor((date - baseDate) / (1000 * 60 * 60 * 24));
      const cycleDay = ((daysDiff % 6) + 6) % 6;
      
      if (cycleDay === 0 || cycleDay === 1) return 'C';
      if (cycleDay === 2 || cycleDay === 3) return 'A';
      return 'B';
    };

    // Generate shifts for next 6 months
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 6);

    const shiftsToCreate = [];
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const baseDate = new Date('2025-12-10');
      const daysDiff = Math.floor((d - baseDate) / (1000 * 60 * 60 * 24));
      const cycleDay = ((daysDiff % 6) + 6) % 6;
      const shiftType = getShiftForDate(d);
      
      // Only create shift on the FIRST day of the 48-hour period
      const isFirstDayOfShift = (cycleDay === 0 || cycleDay === 2 || cycleDay === 4);
      
      if (shiftType === shift && isFirstDayOfShift) {
        const dateStr = d.toISOString().split('T')[0];
        
        // 48-hour shift spans two days
        const endDateObj = new Date(d);
        endDateObj.setDate(endDateObj.getDate() + 1);
        const endDateStr = endDateObj.toISOString().split('T')[0];
        
        shiftsToCreate.push({
          employee_email: userEmail,
          employee_name: user.full_name,
          shift_type: shift,
          station: station,
          role: role,
          start_date: dateStr,
          end_date: endDateStr,
          start_time: '07:00',
          end_time: '07:00',
          status: 'scheduled'
        });
      }
    }

    // Delete existing auto-generated shifts for this user
    const existingShifts = await base44.asServiceRole.entities.EmployeeShift.filter({
      employee_email: userEmail
    });
    
    for (const existingShift of existingShifts) {
      await base44.asServiceRole.entities.EmployeeShift.delete(existingShift.id);
    }

    // Create new shifts in batches
    const batchSize = 50;
    let created = 0;
    
    for (let i = 0; i < shiftsToCreate.length; i += batchSize) {
      const batch = shiftsToCreate.slice(i, i + batchSize);
      await base44.asServiceRole.entities.EmployeeShift.bulkCreate(batch);
      created += batch.length;
    }

    return Response.json({
      success: true,
      message: `Generated ${created} shifts for ${user.full_name}`,
      shiftsCreated: created
    });

  } catch (error) {
    console.error('Error generating shifts:', error);
    return Response.json(
      { error: error.message || 'Failed to generate shifts' },
      { status: 500 }
    );
  }
});