// Pediatric weight bands, plus the age → band and weight → band mappings used by the selector.
// maxKg is the top of each band's weight range; the bands double as the colour-coded chart sets.
export const PEDIATRIC_BANDS = [
  { label: 'Preemie-2KG', maxKg: 2, bg: 'bg-gray-500', text: 'text-white', header: 'bg-gray-700' },
  { label: 'NB-4KG', maxKg: 4, bg: 'bg-gray-400', text: 'text-white', header: 'bg-gray-600' },
  { label: '4MO-6KG', maxKg: 6, bg: 'bg-pink-400', text: 'text-white', header: 'bg-pink-600' },
  { label: '6MO-8KG', maxKg: 8, bg: 'bg-red-500', text: 'text-white', header: 'bg-red-700' },
  { label: '1YR-10KG', maxKg: 10, bg: 'bg-purple-500', text: 'text-white', header: 'bg-purple-700' },
  { label: '2YR-12KG', maxKg: 12, bg: 'bg-yellow-400', text: 'text-black', header: 'bg-yellow-600' },
  { label: '3YR-15KG', maxKg: 15, bg: 'bg-white', text: 'text-black', header: 'bg-gray-300' },
  { label: '4YR-17KG', maxKg: 17, bg: 'bg-white', text: 'text-black', header: 'bg-gray-300' },
  { label: '5YR-20KG', maxKg: 20, bg: 'bg-blue-500', text: 'text-white', header: 'bg-blue-700' },
  { label: '6YR-22KG', maxKg: 22, bg: 'bg-blue-500', text: 'text-white', header: 'bg-blue-700' },
  { label: '7YR-25KG', maxKg: 25, bg: 'bg-orange-500', text: 'text-white', header: 'bg-orange-700' },
  { label: '8YR-27KG', maxKg: 27, bg: 'bg-orange-500', text: 'text-white', header: 'bg-orange-700' },
  { label: '9YR-30KG', maxKg: 30, bg: 'bg-green-500', text: 'text-white', header: 'bg-green-700' },
  { label: '10YR-35KG', maxKg: 35, bg: 'bg-green-500', text: 'text-white', header: 'bg-green-700' },
  { label: '11YR-40KG', maxKg: 40, bg: 'bg-teal-500', text: 'text-white', header: 'bg-teal-700' },
  { label: '12YR-45KG', maxKg: 45, bg: 'bg-cyan-600', text: 'text-white', header: 'bg-cyan-800' },
  { label: '13YR-50KG', maxKg: 50, bg: 'bg-sky-600', text: 'text-white', header: 'bg-sky-800' },
  { label: '14YR-55KG', maxKg: 55, bg: 'bg-indigo-500', text: 'text-white', header: 'bg-indigo-700' },
  { label: '15YR-60KG', maxKg: 60, bg: 'bg-violet-500', text: 'text-white', header: 'bg-violet-700' },
  { label: '16YR-62KG', maxKg: 62, bg: 'bg-purple-600', text: 'text-white', header: 'bg-purple-800' },
  { label: '17YR-64KG', maxKg: 64, bg: 'bg-fuchsia-600', text: 'text-white', header: 'bg-fuchsia-800' },
  { label: '18YR-68KG', maxKg: 68, bg: 'bg-slate-500', text: 'text-white', header: 'bg-slate-700' },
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

// Maps a measured weight in kg to its band.
export function bandForWeight(kg = 0) {
  const weight = Math.max(0, Number(kg) || 0);
  const match = PEDIATRIC_BANDS.find((band) => weight <= band.maxKg);
  return (match || PEDIATRIC_BANDS[PEDIATRIC_BANDS.length - 1]).label;
}

export function ageLabel(years = 0, months = 0) {
  const parts = [];
  if (years > 0) parts.push(`${years} yr`);
  if (months > 0 || years === 0) parts.push(`${months} mo`);
  return parts.join(' ');
}