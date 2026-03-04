import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const DEFAULT_CATEGORIES = [
  { name: 'EMS', color: 'blue', description: 'Emergency Medical Services training', sub_types: [] },
  { name: 'Fire', color: 'red', description: 'Firefighting and suppression', sub_types: [] },
  { name: 'HazMat', color: 'yellow', description: 'Hazardous Materials operations', sub_types: [] },
  { name: 'TRT', color: 'purple', description: 'Technical Rescue Team training', sub_types: [] },
  { name: 'General', color: 'slate', description: 'General department training', sub_types: [] },
  { name: 'Leadership', color: 'green', description: 'Leadership and command development', sub_types: [] },
];

export const COLOR_MAP = {
  blue: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  red: 'bg-red-500/20 text-red-300 border-red-500/30',
  yellow: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  purple: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  slate: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  green: 'bg-green-500/20 text-green-300 border-green-500/30',
  orange: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  pink: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
  teal: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
  indigo: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
};

export function useCEUCategories() {
  const { data: settingsList = [] } = useQuery({
    queryKey: ['ceu-settings'],
    queryFn: () => base44.entities.CEUSettings.list(),
    staleTime: 60 * 1000,
  });

  const categorySetting = settingsList.find(s => s.setting_key === 'categories');
  const categories = categorySetting?.setting_value?.list || DEFAULT_CATEGORIES;

  const categoryNames = categories.map(c => c.name);

  const getSubTypes = (typeName) => {
    const cat = categories.find(c => c.name === typeName);
    return cat?.sub_types || [];
  };

  const getColor = (typeName) => {
    const cat = categories.find(c => c.name === typeName);
    return COLOR_MAP[cat?.color] || COLOR_MAP.slate;
  };

  return { categories, categoryNames, getSubTypes, getColor };
}