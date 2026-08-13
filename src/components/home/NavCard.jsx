import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { createPageUrl } from '@/utils';

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } }
};

const HEIGHT = { small: 'min-h-[90px] md:min-h-[110px]', medium: 'min-h-[100px] md:min-h-[120px]', large: 'min-h-[120px] md:min-h-[150px]', full: '' };
const ICON_SIZE = { small: 'w-10 h-10 md:w-12 md:h-12', medium: 'w-11 h-11 md:w-12 md:h-12', large: 'w-12 h-12 md:w-14 md:h-14', full: 'w-10 h-10 md:w-12 md:h-12' };
const ICON_INNER = { small: 'w-5 h-5 md:w-6 md:h-6', medium: 'w-6 h-6 md:w-7 md:h-7', large: 'w-6 h-6 md:w-7 md:h-7', full: 'w-5 h-5 md:w-6 md:h-6' };
const TITLE_SIZE = { small: 'text-lg md:text-xl', medium: 'text-lg md:text-xl', large: 'text-xl md:text-2xl', full: 'text-lg md:text-xl' };

export default function NavCard({ to, gradient, icon: Icon, title, subtitle, size = 'medium', isHoliday, decorations = {}, holidayGradient, holidayTextColor, designClass = '', particle }) {
  const glowColor = decorations.glowColor || gradient.split('-')[1] + '-500';
  const effectiveGradient = isHoliday && holidayGradient ? holidayGradient : gradient;
  const effectiveCardBg = isHoliday && decorations.cardBg ? `bg-gradient-to-br ${decorations.cardBg}` : 'bg-slate-900/95';
  const effectiveIconBg = isHoliday && holidayGradient ? holidayGradient : gradient.replace('via-', '').split(' ')[0] + '/30 to-' + gradient.split('to-')[1] + '/20';
  const iconColor = isHoliday ? 'text-white' : `text-${gradient.split('from-')[1]?.split(' ')[0]}`;
  const subtitleColor = isHoliday ? (holidayTextColor || 'text-white/70') : `text-${gradient.split('from-')[1]?.split(' ')[0].split('-')[0]}-300/70`;

  const isRow = size === 'full';

  return (
    <motion.div variants={itemVariants} className={designClass}>
      <Link to={createPageUrl(to)} className="block h-full">
        <motion.div whileHover={{ scale: 1.02, y: -4 }} whileTap={{ scale: 0.98 }} className={`group relative overflow-hidden rounded-2xl h-full ${HEIGHT[size]}`}>
          <div className={`absolute inset-0 bg-gradient-to-br ${effectiveGradient} opacity-80 group-hover:opacity-100 transition-opacity duration-500`} />
          <div className={`absolute inset-[2px] backdrop-blur-xl rounded-2xl ${effectiveCardBg}`} />
          <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
            <div className={`absolute inset-0 bg-${glowColor}/20 blur-xl`} />
          </div>
          {isHoliday && particle && <span className="absolute top-3 right-3 text-xl opacity-70 z-20">{particle}</span>}
          <div className={`relative ${isRow ? 'p-4 md:p-5' : 'p-4 md:p-5'} h-full flex items-center justify-center ${HEIGHT[size]}`}>
            <div className={`absolute top-0 left-0 w-full h-full bg-gradient-to-br ${isHoliday ? 'from-white/5' : `from-${glowColor}/10`} via-transparent to-transparent rounded-2xl`} />
            <div className={`relative z-10 flex ${isRow ? 'flex-row items-center gap-3' : 'flex-col items-center text-center'}`}>
              <div className={`relative ${ICON_SIZE[size]} ${isRow ? '' : 'mb-2 md:mb-2.5'}`}>
                <div className={`absolute inset-0 bg-${glowColor}/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500`} />
                <div className={`relative w-full h-full rounded-2xl bg-gradient-to-br ${effectiveIconBg} border border-white/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 ${decorations.buttonGlow || ''}`}>
                  <Icon className={`${ICON_INNER[size]} ${iconColor}`} />
                </div>
              </div>
              <div>
                <h3 className={`${TITLE_SIZE[size]} font-bold text-white mb-1 tracking-tight`}>{title}</h3>
                <p className={`${subtitleColor} text-sm ${isRow ? '' : 'md:text-base'} font-medium`}>{subtitle}</p>
              </div>
            </div>
          </div>
        </motion.div>
      </Link>
    </motion.div>
  );
}