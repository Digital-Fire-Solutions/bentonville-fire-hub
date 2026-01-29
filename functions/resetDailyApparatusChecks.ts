import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    
    // Get all apparatus that were checked but mark them for reset
    const allApparatus = await base44.asServiceRole.entities.CheckCategory.list('-updated_date', 1000);
    
    let resetCount = 0;
    let failedCount = 0;

    for (const apparatus of allApparatus) {
      try {
        if (apparatus.last_check_date) {
          const lastCheck = new Date(apparatus.last_check_date);
          const now = new Date();
          const isToday = lastCheck.toDateString() === now.toDateString();
          
          // Only reset if check was today - this marks them as needing a check for tomorrow
          if (isToday && apparatus.check_frequency === 'daily') {
            // Update next_check_due for tomorrow
            const tomorrow = new Date(now);
            tomorrow.setDate(tomorrow.getDate() + 1);
            
            await base44.asServiceRole.entities.CheckCategory.update(apparatus.id, {
              next_check_due: tomorrow.toISOString().split('T')[0]
            });
            
            resetCount++;
          }
        } else {
          // Never checked - set next check due to today
          const today = new Date().toISOString().split('T')[0];
          await base44.asServiceRole.entities.CheckCategory.update(apparatus.id, {
            next_check_due: today
          });
          resetCount++;
        }
      } catch (error) {
        console.error(`Failed to reset apparatus ${apparatus.id}:`, error);
        failedCount++;
      }
    }

    return Response.json({
      success: true,
      message: 'Daily apparatus check reset completed',
      reset_count: resetCount,
      failed_count: failedCount
    });
  } catch (error) {
    console.error('Error in resetDailyApparatusChecks:', error);
    return Response.json({ 
      error: error.message,
      success: false
    }, { status: 500 });
  }
});