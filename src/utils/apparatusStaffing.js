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

// Role hierarchy: higher roles can cascade down to fill lower-role gaps.
// e.g., an Engineer can fill Firefighter or EMT spots, a Captain can fill
// Engineer/FF/Paramedic/EMT, etc.
export const ROLE_HIERARCHY = {
  battalion_chief: ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'],
  captain: ['engineer', 'firefighter', 'paramedic', 'emt'],
  engineer: ['firefighter', 'emt'],
  paramedic: ['emt', 'firefighter'],
  emt: ['firefighter'],
  firefighter: [],
};

// Which roles can fill a given role's gap (including the role itself).
// More restrictive roles (fewer fillers) are processed first so surpluses
// from flexible roles are preserved for the gaps that need them most.
const CAN_FILL = {
  battalion_chief: ['battalion_chief'],
  captain: ['battalion_chief', 'captain'],
  engineer: ['battalion_chief', 'captain', 'engineer'],
  paramedic: ['battalion_chief', 'captain', 'paramedic'],
  emt: ['battalion_chief', 'captain', 'engineer', 'paramedic', 'emt'],
  firefighter: ['battalion_chief', 'captain', 'engineer', 'paramedic', 'emt', 'firefighter'],
};

const ROLE_ORDER = ['battalion_chief', 'captain', 'engineer', 'paramedic', 'emt', 'firefighter'];

/**
 * Computes remaining gaps after cascading surpluses from higher-ranked roles
 * to fill deficits in roles they can work down to.
 *
 * @param {Object} assigned  - {role: count} of people actually assigned to each role
 * @param {Object} minimums  - {role: count} of required minimums per role
 * @returns {{gaps: Object, cascadedInto: Object, surplus: Object}}
 *   gaps        - remaining unfilled deficits per role after cascade
 *   cascadedInto - how many people from other roles filled each role's deficit
 *   surplus     - remaining surplus per role after cascade (unused people)
 */
export function computeGapsWithCascade(assigned = {}, minimums = {}) {
  const available = {};
  const cascadedInto = {};
  ROLE_ORDER.forEach(role => {
    available[role] = (assigned[role] || 0) - (minimums[role] || 0);
    cascadedInto[role] = 0;
  });

  const gaps = {};

  for (const role of ROLE_ORDER) {
    if (available[role] >= 0) continue; // no deficit

    let deficit = -available[role];
    // Try fillers from lowest-ranking to highest so higher surpluses are preserved
    const fillers = (CAN_FILL[role] || []).filter(r => r !== role);
    fillers.sort((a, b) => ROLE_ORDER.indexOf(b) - ROLE_ORDER.indexOf(a));

    for (const fillerRole of fillers) {
      if (deficit <= 0) break;
      const surplus = available[fillerRole];
      if (surplus <= 0) continue;
      const transfer = Math.min(surplus, deficit);
      available[fillerRole] -= transfer;
      deficit -= transfer;
      cascadedInto[role] += transfer;
    }

    if (deficit > 0) gaps[role] = deficit;
    available[role] = 0;
  }

  return { gaps, cascadedInto, surplus: available };
}

/** Complete staffing picture for a station: minimums, assigned, gaps, cascade fills. */
export function getStationStaffing(apparatus, stationId, onDutyShifts) {
  const minimums = getStationRoleMinimums(apparatus, stationId);
  const assigned = {};
  onDutyShifts.forEach(s => {
    if (s.role) assigned[s.role] = (assigned[s.role] || 0) + 1;
  });
  const { gaps, cascadedInto, surplus } = computeGapsWithCascade(assigned, minimums);
  return { minimums, assigned, gaps, cascadedInto, surplus };
}