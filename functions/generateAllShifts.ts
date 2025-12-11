import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized - Admin only' }, { status: 403 });
    }

    const { months = 3, clearExisting = false } = await req.json();

    // Get all active users with assigned shifts
    const users = await base44.asServiceRole.entities.User.list();
    const activeUsers = users.filter(u => 
      u.assigned_shift && 
      u.assigned_station && 
      u.assigned_role && 
      u.is_active !== false
    );

    if (activeUsers.length === 0) {
      return Response.json({ 
        error: 'No active users with assigned shifts found' 
      }, { status: 400 });
    }

    // Get approved time-off requests
    const timeOffRequests = await base44.asServiceRole.entities.TimeOffRequest.filter({ 
      status: 'approved' 
    });

    // Calculate shift rotation based on 48/96 schedule
    const getShiftForDate = (date) => {
      const baseDate = new Date('2025-12-06'); // Dec 10-11 = C, Dec 12-13 = A
      const daysDiff = Math.floor((date - baseDate) / (1000 * 60 * 60 * 24));
      const cycleDay = ((daysDiff % 6) + 6) % 6;
      
      if (cycleDay === 0 || cycleDay === 1) return 'A';
      if (cycleDay === 2 || cycleDay === 3) return 'B';
      return 'C';
    };

    // Check if employee has time-off on a date
    const hasTimeOff = (email, dateStr) => {
      return timeOffRequests.some(req => {
        const checkDate = new Date(dateStr);
        const startDate = new Date(req.start_date);
        const endDate = new Date(req.end_date);
        return req.employee_email === email && 
               checkDate >= startDate && 
               checkDate <= endDate;
      });
    };

    // Clear existing auto-generated shifts if requested
    if (clearExisting) {
      const existingShifts = await base44.asServiceRole.entities.EmployeeShift.list('-created_date', 1000);
      const autoShifts = existingShifts.filter(s => s.is_auto_generated === true);
      
      for (const shift of autoShifts) {
        await base44.asServiceRole.entities.EmployeeShift.delete(shift.id);
      }
    }

    // Get existing manual shifts to avoid conflicts
    const existingShifts = await base44.asServiceRole.entities.EmployeeShift.list('-created_date', 1000);
    const manualShiftMap = new Map();
    existingShifts.forEach(shift => {
      const key = `${shift.employee_email}-${shift.start_date}`;
      manualShiftMap.set(key, shift);
    });

    // Generate shifts
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + months);

    const shiftsToCreate = [];
    const processedDates = new Set();
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      
      // Skip if we already processed this date
      if (processedDates.has(dateStr)) continue;
      
      const shiftType = getShiftForDate(d);
      
      for (const user of activeUsers) {
        if (user.assigned_shift === shiftType) {
          const key = `${user.email}-${dateStr}`;
          
          // Skip if manual shift exists or employee has time-off
          if (manualShiftMap.has(key) || hasTimeOff(user.email, dateStr)) {
            continue;
          }
          
          // Calculate end date (48 hours = next day)
          const endDateObj = new Date(d);
          endDateObj.setDate(endDateObj.getDate() + 1);
          const endDateStr = endDateObj.toISOString().split('T')[0];
          
          shiftsToCreate.push({
            employee_email: user.email,
            employee_name: user.full_name,
            shift_type: shiftType,
            station: user.assigned_station,
            role: user.assigned_role,
            start_date: dateStr,
            end_date: endDateStr,
            start_time: '07:00',
            end_time: '07:00',
            status: 'scheduled',
            is_auto_generated: true
          });
          
          // Mark both days as processed
          processedDates.add(dateStr);
          processedDates.add(endDateStr);
        }
      }
    }

    // Create shifts in batches
    const batchSize = 50;
    let created = 0;
    
    for (let i = 0; i < shiftsToCreate.length; i += batchSize) {
      const batch = shiftsToCreate.slice(i, i + batchSize);
      await base44.asServiceRole.entities.EmployeeShift.bulkCreate(batch);
      created += batch.length;
    }

    return Response.json({
      success: true,
      message: `Generated ${created} shifts for ${activeUsers.length} employees over ${months} months`,
      shiftsCreated: created,
      employeesProcessed: activeUsers.length,
      monthsGenerated: months
    });

  } catch (error) {
    console.error('Error generating shifts:', error);
    return Response.json(
      { error: error.message || 'Failed to generate shifts' },
      { status: 500 }
    );
  }
});