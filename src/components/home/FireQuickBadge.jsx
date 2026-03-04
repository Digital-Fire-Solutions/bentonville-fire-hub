import React from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export default function FireQuickBadge() {
  const { data: hourlyWeather } = useQuery({
    queryKey: ['hourly-weather'],
    staleTime: 6 * 60 * 60 * 1000,
  });

  const canBurn = React.useMemo(() => {
    if (!hourlyWeather?.forecast) return null;
    return !hourlyWeather.forecast.some(h => h.wind_speed > 10 || h.wind_gust_speed > 10);
  }, [hourlyWeather]);

  return (
    <motion.a
      whileTap={{ scale: 0.9 }}
      href="https://gis.bentonvillear.com/portal/apps/webappviewer/index.html?id=4089e936c5ad4e93a9c1af0f46adfc28"
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1.5 backdrop-blur-md bg-black/30 border border-white/10 rounded-lg px-2 py-1 shadow-lg transition-all hover:bg-black/40"
    >
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
        canBurn === null ? 'bg-slate-400/60' :
        canBurn ? 'bg-emerald-400' : 'bg-red-400'
      }`} />
      <span className="text-[11px] font-semibold text-white/70 leading-none">Burn</span>
      {canBurn !== null && (
        <span className={`text-[10px] font-bold leading-none ${canBurn ? 'text-emerald-300' : 'text-red-300'}`}>
          {canBurn ? 'OK' : 'No'}
        </span>
      )}
    </motion.a>
  );
}