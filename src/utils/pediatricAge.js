// Pediatric weight bands and the age → band mapping used by the age tumbler.
export const PEDIATRIC_BANDS = [
  { label: 'Preemie-2KG', bg: 'bg-gray-500', text: 'text-white', header: 'bg-gray-700' },
  { label: 'NB-4KG', bg: 'bg-gray-400', text: 'text-white', header: 'bg-gray-600' },
  { label: '4MO-6KG', bg: 'bg-pink-400', text: 'text-white', header: 'bg-pink-600' },
  { label: '6MO-8KG', bg: 'bg-red-500', text: 'text-white', header: 'bg-red-700' },
  { label: '1YR-10KG', bg: 'bg-purple-500', text: 'text-white', header: 'bg-purple-700' },
  { label: '2YR-12KG', bg: 'bg-yellow-400', text: 'text-black', header: 'bg-yellow-600' },
  { label: '3YR-15KG', bg: 'bg-white', text: 'text-black', header: 'bg-gray-300' },
  { label: '4YR-17KG', bg: 'bg-white', text: 'text-black', header: 'bg-gray-300' },
  { label: '5YR-20KG', bg: 'bg-blue-500', text: 'text-white', header: 'bg-blue-700' },
  { label: '6YR-22KG', bg: 'bg-blue-500', text: 'text-white', header: 'bg-blue-700' },
  { label: '7YR-25KG', bg: 'bg-orange-500', text: 'text-white', header: 'bg-orange-700' },
  { label: '8YR-27KG', bg: 'bg-orange-500', text: 'text-white', header: 'bg-orange-700' },
  { label: '9YR-30KG', bg: 'bg-green-500', text: 'text-white', header: 'bg-green-700' },
  { label: '10YR-35KG', bg: 'bg-green-500', text: 'text-white', header: 'bg-green-700' },
  { label: '11YR-40KG', bg: 'bg-teal-500', text: 'text-white', header: 'bg-teal-700' },
  { label: '12YR-45KG', bg: 'bg-cyan-600', text: 'text-white', header: 'bg-cyan-800' },
  { label: '13YR-50KG', bg: 'bg-sky-600', text: 'text-white', header: 'bg-sky-800' },
  { label: '14YR-55KG', bg: 'bg-indigo-500', text: 'text-white', header: 'bg-indigo-700' },
  { label: '15YR-60KG', bg: 'bg-violet-500', text: 'text-white', header: 'bg-violet-700' },
  { label: '16YR-62KG', bg: 'bg-purple-600', text: 'text-white', header: 'bg-purple-800' },
  { label: '17YR-64KG', bg: 'bg-fuchsia-600', text: 'text-white', header: 'bg-fuchsia-800' },
  { label: '18YR-68KG', bg: 'bg-slate-500', text: 'text-white', header: 'bg-slate-700' },
];

const YEAR_BANDS = [
  '1YR-10KG', '2YR-12KG', '3YR-15KG', '4YR-17KG', '5YR-20KG', '6YR-22KG',
  '7YR-25KG', '8YR-27KG', '9YR-30KG', '10YR-35KG', '11YR-40KG', '12YR-45KG',
  '13YR-50KG', '14YR-55KG', '15YR-60KG', '16YR-62KG', '17YR-64KG', '18YR-68KG',
];

// Maps an entered age (years 0–18, months 0–11) to its weight band.
export function bandForAge(years = 0, months = 0) {
  const totalMonths = Math.max(0, years) * 12 + Math.max(0, months);
  if (totalMonths < 2) return 'NB-4KG';
  if (totalMonths < 6) return '4MO-6KG';
  if (totalMonths < 12) return '6MO-8KG';
  const year = Math.min(18, Math.max(1, Math.floor(totalMonths / 12)));
  return YEAR_BANDS[year - 1];
}

export function ageLabel(years = 0, months = 0) {
  const parts = [];
  if (years > 0) parts.push(`${years} yr`);
  if (months > 0 || years === 0) parts.push(`${months} mo`);
  return parts.join(' ');
}