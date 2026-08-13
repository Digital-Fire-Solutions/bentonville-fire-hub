/**
 * Staffing minimums come from apparatus staffing requirements (Admin Dashboard →
 * Department Setup → Apparatus). A station's minimum is simply the sum of the
 * requirements of the active apparatus currently housed there, so moving a rig
 * between stations moves its staffing with it automatically.
 *
 * Station records no longer carry min/max staffing — apparatus is the only source.
 */

/** Active apparatus assigned to a station. */
export function getStationApparatus(apparatus = [], stationId) {
  return apparatus.filter((a) => a.is_active !== false && a.station_id === stationId);
}

/** Role needs for a single apparatus: { captain: 1, engineer: 1, ... } */
export function getApparatusRoleNeeds(app) {
  const out = {};
  (app?.staffing_requirements || []).forEach((req) => {
    if (!req?.role) return;
    const count = Number(req.count);
    out[req.role] = (out[req.role] || 0) + (count > 0 ? count : 1);
  });
  return out;
}

/** Combined per-role minimums for a station, summed across its apparatus. */
export function getStationRoleMinimums(apparatus = [], stationId) {
  const out = {};
  getStationApparatus(apparatus, stationId).forEach((app) => {
    Object.entries(getApparatusRoleNeeds(app)).forEach(([role, count]) => {
      out[role] = (out[role] || 0) + count;
    });
  });
  return out;
}

/** Total minimum head count for a station across all its apparatus. */
export function getStationTotalMinimum(apparatus = [], stationId) {
  return Object.values(getStationRoleMinimums(apparatus, stationId)).reduce((sum, v) => sum + v, 0);
}