import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const { data_source, filters = {}, fields } = await req.json();
    const startDate = filters.start_date;
    const endDate = filters.end_date;

    let records = [];

    if (data_source === 'shifts') {
      const all = await base44.asServiceRole.entities.EmployeeShift.list('-start_date', 3000);
      records = all.filter(s => {
        if (startDate && s.start_date < startDate) return false;
        if (endDate && s.start_date > endDate) return false;
        if (filters.station && s.station !== filters.station) return false;
        if (filters.employee_email && s.employee_email !== filters.employee_email) return false;
        if (filters.status && s.status !== filters.status) return false;
        if (filters.is_overtime !== undefined && s.is_overtime !== filters.is_overtime) return false;
        return true;
      });
    } else if (data_source === 'time_off') {
      const all = await base44.asServiceRole.entities.TimeOffRequest.list('-created_date', 2000);
      records = all.filter(t => {
        if (startDate && t.start_date < startDate) return false;
        if (endDate && t.start_date > endDate) return false;
        if (filters.employee_email && t.employee_email !== filters.employee_email) return false;
        if (filters.status && t.status !== filters.status) return false;
        if (filters.leave_type && t.leave_type !== filters.leave_type) return false;
        return true;
      });
    } else if (data_source === 'swaps') {
      const all = await base44.asServiceRole.entities.ShiftSwap.list('-created_date', 2000);
      records = all.filter(s => {
        if (startDate && s.my_shift_start_date < startDate) return false;
        if (endDate && s.my_shift_start_date > endDate) return false;
        if (filters.employee_email && s.requesting_employee_email !== filters.employee_email && s.target_employee_email !== filters.employee_email) return false;
        if (filters.status && s.status !== filters.status) return false;
        return true;
      });
    } else if (data_source === 'overtime') {
      const all = await base44.asServiceRole.entities.OvertimeAssignment.list('-created_date', 2000);
      records = all.filter(o => {
        if (startDate && o.shift_date < startDate) return false;
        if (endDate && o.shift_date > endDate) return false;
        if (filters.station && o.station !== filters.station) return false;
        if (filters.employee_email && o.employee_email !== filters.employee_email) return false;
        if (filters.status && o.status !== filters.status) return false;
        return true;
      });
    } else if (data_source === 'callbacks') {
      const all = await base44.asServiceRole.entities.CallbackRequest.list('-created_date', 2000);
      records = all.filter(c => {
        if (startDate && c.shift_date < startDate) return false;
        if (endDate && c.shift_date > endDate) return false;
        if (filters.station && c.station !== filters.station) return false;
        if (filters.status && c.status !== filters.status) return false;
        return true;
      });
    } else {
      return Response.json({ error: 'Unknown data source' }, { status: 400 });
    }

    const result = fields && Array.isArray(fields) && fields.length > 0
      ? records.map(r => { const p = {}; fields.forEach(f => { p[f] = r[f]; }); return p; })
      : records;

    return Response.json({ success: true, records: result, count: result.length });
  } catch (error) {
    console.error('runScheduleReport error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}