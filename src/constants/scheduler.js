export const ROLE_ORDER = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];
export const STAFFING_ROLES = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

export const ROLE_COLORS = {
  battalion_chief: 'text-purple-300 bg-purple-500/10 border-purple-500/30',
  captain: 'text-yellow-300 bg-yellow-500/10 border-yellow-500/30',
  engineer: 'text-blue-300 bg-blue-500/10 border-blue-500/30',
  firefighter: 'text-red-300 bg-red-500/10 border-red-500/30',
  paramedic: 'text-green-300 bg-green-500/10 border-green-500/30',
  emt: 'text-teal-300 bg-teal-500/10 border-teal-500/30',
};

export const ROLE_ABBR = { battalion_chief: 'BC', captain: 'C', engineer: 'E', firefighter: 'FF', paramedic: 'PM', emt: 'EMT', any: 'ANY' };

export const ROLE_LABELS = { battalion_chief: 'Battalion Chief', captain: 'Captain', engineer: 'Engineer', firefighter: 'Firefighter', paramedic: 'Paramedic', emt: 'EMT', any: 'Any Role' };

export const getRoleLabel = (role) => ROLE_LABELS[role] || role;

export const MOVE_PRESETS = [
  { label: 'Full Shift', sub: '24 hours', start: '07:00', end: '07:00' },
  { label: 'Day Half', sub: '07:00 – 19:00', start: '07:00', end: '19:00' },
  { label: 'Night Half', sub: '19:00 – 07:00', start: '19:00', end: '07:00' },
  { label: 'Morning', sub: '07:00 – 13:00', start: '07:00', end: '13:00' },
];

export const getStationName = (stations, stationId) => {
  if (stationId === 'unassigned') return 'Unassigned';
  const s = stations.find(s => s.id === stationId);
  return s ? `Station ${s.number}` : 'Unknown';
};

// Which roles each role can cover (higher-qualified roles fill lower ones).
export const ROLE_CAPABILITIES = {
  battalion_chief: ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt', 'other'],
  captain: ['captain', 'engineer', 'firefighter', 'paramedic', 'emt', 'other'],
  engineer: ['engineer', 'firefighter', 'other'],
  paramedic: ['paramedic', 'emt', 'firefighter', 'other'],
  firefighter: ['firefighter', 'other'],
  emt: ['emt', 'firefighter', 'other'],
  other: ['other'],
};

export function canFillRole(employeeRole, requiredRole) {
  if (!requiredRole || requiredRole === 'any') return true;
  return (ROLE_CAPABILITIES[employeeRole] || []).includes(requiredRole);
}