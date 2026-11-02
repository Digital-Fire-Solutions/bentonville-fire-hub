import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000).toISOString().slice(0, 10);
    const twentyEightDaysAgo = new Date(now.getTime() - 28 * 86400000).toISOString().slice(0, 10);

    const allShifts = await base44.asServiceRole.entities.EmployeeShift.list('-start_date', 3000);
    const recentShifts = allShifts.filter(s => s.status !== 'cancelled' && s.start_date >= twentyEightDaysAgo);

    const allUsers = await base44.asServiceRole.entities.User.list();
    const activeUsers = allUsers.filter(u => u.is_active !== false && u.email && !u.email.toLowerCase().includes('test'));

    const scores = activeUsers.map(u => {
      const userShifts = recentShifts.filter(s => s.employee_email === u.email);

      const otShifts = userShifts.filter(s => s.is_overtime);
      const otHours = otShifts.reduce((sum, s) => sum + (s.hours || 24), 0);

      const weekShifts = userShifts.filter(s => s.start_date >= sevenDaysAgo);
      const weekHours = weekShifts.reduce((sum, s) => sum + (s.hours || 24), 0);

      // Consecutive days worked ending at most recent shift
      const shiftDates = [...new Set(userShifts.map(s => s.start_date))].sort();
      let consecutive = 0;
      if (shiftDates.length > 0) {
        const last = new Date(shiftDates[shiftDates.length - 1] + 'T00:00:00');
        const today = new Date(todayStr + 'T00:00:00');
        const daysSinceLast = Math.round((today - last) / 86400000);
        if (daysSinceLast <= 2) {
          consecutive = 1;
          for (let i = shiftDates.length - 2; i >= 0; i--) {
            const prev = new Date(shiftDates[i] + 'T00:00:00');
            const curr = new Date(shiftDates[i + 1] + 'T00:00:00');
            if (Math.round((curr - prev) / 86400000) === 1) consecutive++;
            else break;
          }
        }
      }

      // Shortest rest period between shifts in last 14 days
      const twoWeekShifts = userShifts
        .filter(s => s.start_date >= fourteenDaysAgo)
        .sort((a, b) => a.start_date.localeCompare(b.start_date));
      let shortestRest = 999;
      for (let i = 1; i < twoWeekShifts.length; i++) {
        const prevEnd = new Date((twoWeekShifts[i - 1].end_date || twoWeekShifts[i - 1].start_date) + 'T07:00:00');
        const currStart = new Date(twoWeekShifts[i].start_date + 'T07:00:00');
        const rest = (currStart - prevEnd) / 3600000;
        if (rest >= 0 && rest < shortestRest) shortestRest = rest;
      }

      // Wellness score (0-100, higher = worse burnout risk)
      let score = 0;
      score += Math.min(otHours * 1.5, 30);
      score += Math.min(Math.max(weekHours - 72, 0) * 0.5, 20);
      score += Math.min(consecutive * 5, 20);
      if (shortestRest < 999) score += Math.min(Math.max(24 - shortestRest, 0), 15);
      if (otShifts.length > 5) score += 15;
      score = Math.min(Math.round(score), 100);

      let risk_level = 'low';
      if (score >= 75) risk_level = 'critical';
      else if (score >= 50) risk_level = 'high';
      else if (score >= 30) risk_level = 'moderate';

      return {
        email: u.email,
        name: userDisplayName(u),
        role: u.assigned_role || 'firefighter',
        station: u.assigned_station,
        ot_hours_28d: otHours,
        ot_shifts_28d: otShifts.length,
        week_hours: weekHours,
        consecutive_days: consecutive,
        shortest_rest_hours: shortestRest === 999 ? null : Math.round(shortestRest),
        score,
        risk_level,
      };
    });

    scores.sort((a, b) => b.score - a.score);
    return Response.json({ success: true, scores });
  } catch (error) {
    console.error('calculateWellnessScores error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}