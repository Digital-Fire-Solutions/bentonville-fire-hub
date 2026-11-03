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

// Seats are filled most-restrictive role first, so a chief/captain is never
// burned on a firefighter seat that a firefighter could have covered.
const SEAT_PRIORITY = ['battalion_chief', 'captain', 'paramedic', 'emt', 'engineer', 'firefighter'];

/**
 * Seats people on the apparatus of their own station, returning a copy of the
 * shift list with `apparatus_id` filled in where a seat could be covered.
 *
 * Rules:
 *  - exact role match first, then a higher-ranked person cascading down
 *    (an engineer covers a firefighter or EMT seat, a captain covers anything).
 *  - the least senior person who can do the job is used, keeping senior people
 *    free for seats only they can fill.
 *  - seats are taken one per rig before a second seat on the same rig, so an
 *    early rig can't starve a later one.
 *  - nobody is seated on a different station's rig.
 */
export function seatShiftsOnApparatus(dayShifts = [], apparatus = [], users = []) {
  if (!apparatus.length) return dayShifts;
  const appById = {};
  apparatus.forEach(a => { appById[a.id] = a; });
  const emsByEmail = {};
  users.forEach(u => { if (u?.email) emsByEmail[u.email] = u.ems_level || ''; });
  // A seat that asks for a medic can be covered by anyone carrying that
  // certification, whatever their rank happens to be.
  const canCoverMedicSeat = (email, role) => {
    const level = (emsByEmail[email] || '').toLowerCase();
    if (!level) return false;
    if (role === 'paramedic') return level.includes('paramedic');
    if (role === 'emt') return level.includes('paramedic') || level.includes('aemt') || level.includes('emt');
    return false;
  };

  const result = dayShifts.map(s => ({ ...s }));
  const byStation = {};
  result.forEach(s => {
    if (s.apparatus_id && appById[s.apparatus_id]) return;
    (byStation[s.station] = byStation[s.station] || []).push(s);
  });

  Object.entries(byStation).forEach(([stationId, pool]) => {
    const rigs = apparatus
      .filter(a => a.station_id === stationId)
      .sort((a, b) => (a.unit_id || '').localeCompare(b.unit_id || ''));

    const slots = [];
    rigs.forEach(rig => {
      let pos = 0;
      (rig.staffing_requirements || []).forEach(req => {
        if (!req?.role) return;
        const count = Number(req.count) > 0 ? Number(req.count) : 1;
        for (let i = 0; i < count; i += 1) slots.push({ rig, role: req.role, pos: pos++ });
      });
    });

    slots.sort((a, b) => {
      const pa = SEAT_PRIORITY.indexOf(a.role);
      const pb = SEAT_PRIORITY.indexOf(b.role);
      if (pa !== pb) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
      if (a.pos !== b.pos) return a.pos - b.pos;
      return (a.rig.unit_id || '').localeCompare(b.rig.unit_id || '');
    });

    const taken = new Set();
    slots.forEach(slot => {
      const fillers = (CAN_FILL[slot.role] || [slot.role]).slice().reverse(); // least senior first
      let person = pool.find(p => !taken.has(p) && p.role === slot.role) || null;
      // a medic seat goes to whoever carries the certification before anyone cascades into it
      if (!person && (slot.role === 'paramedic' || slot.role === 'emt')) {
        person = pool.find(p => !taken.has(p) && canCoverMedicSeat(p.employee_email, slot.role)) || null;
      }
      if (!person) {
        for (const role of fillers) {
          if (role === slot.role) continue;
          person = pool.find(p => !taken.has(p) && p.role === role) || null;
          if (person) break;
        }
      }
      if (!person && slot.role === 'firefighter') {
        // a person with an unrecognized role still counts as a body on a firefighter seat
        person = pool.find(p => !taken.has(p) && !CAN_FILL[p.role]) || null;
      }
      if (person) {
        person.apparatus_id = slot.rig.id;
        taken.add(person);
      }
    });
  });

  return result;
}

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