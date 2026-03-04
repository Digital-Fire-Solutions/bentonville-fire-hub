import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Activity, Flame, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } }
};

const heightClasses = {
  small: 'min-h-[100px] md:min-h-[160px]',
  medium: 'min-h-[140px] md:min-h-[220px]',
  large: 'min-h-[160px] md:min-h-[260px]',
  full: ''
};

const designClasses = {
  default: '',
  minimal: 'opacity-90',
  compact: 'scale-95',
  expanded: ''
};

export default function WidgetRenderer({ widget, isHoliday = false, decorations = {} }) {
  const emsWidget = widget.id === 'ems' ? widget : null;
  const fireWidget = null;

  if (widget.id === 'bulletin') return null;

  if (widget.id === 'ems') {
    return (
      <motion.div variants={itemVariants} className={designClasses[widget.design]}>
        <Link to={createPageUrl('EMSProtocols')} className="block h-full">
          <motion.div 
            whileHover={{ scale: 1.02, y: -4 }}
            whileTap={{ scale: 0.98 }}
            className={`group relative overflow-hidden rounded-2xl h-full ${heightClasses[widget.size]}`}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-blue-400 via-blue-500 to-indigo-600 opacity-80 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="absolute inset-[2px] bg-slate-900/95 backdrop-blur-xl rounded-2xl" />
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
              <div className="absolute inset-0 bg-blue-500/20 blur-xl" />
            </div>
            <div className={`relative p-5 md:p-10 h-full flex items-center justify-center ${heightClasses[widget.size]}`}>
              <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-blue-500/10 via-transparent to-transparent rounded-2xl" />
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className={`relative ${widget.size === 'small' ? 'w-12 h-12 md:w-14 md:h-14' : 'w-16 h-16 md:w-20 md:h-20'} mb-4 md:mb-5`}>
                  <div className="absolute inset-0 bg-blue-500/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />
                  <div className="relative w-full h-full rounded-2xl bg-gradient-to-br from-blue-500/30 to-blue-600/20 border border-blue-400/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                    <Activity className={`${widget.size === 'small' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-8 h-8 md:w-10 md:h-10'} text-blue-400`} />
                  </div>
                </div>
                <h3 className={`${widget.size === 'small' ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-bold text-white mb-1 tracking-tight`}>EMS</h3>
                <p className="text-blue-300/70 text-sm md:text-base font-medium">Protocols</p>
              </div>
            </div>
          </motion.div>
        </Link>
      </motion.div>
    );
  }

  if (widget.id === 'fire') {
    return (
      <motion.div variants={itemVariants} className={designClasses[widget.design]}>
        <Link to={createPageUrl('FireSOGs')} className="block h-full">
          <motion.div 
            whileHover={{ scale: 1.02, y: -4 }}
            whileTap={{ scale: 0.98 }}
            className={`group relative overflow-hidden rounded-2xl h-full ${heightClasses[widget.size]}`}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-orange-400 via-orange-500 to-red-600 opacity-80 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="absolute inset-[2px] bg-slate-900/95 backdrop-blur-xl rounded-2xl" />
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
              <div className="absolute inset-0 bg-orange-500/20 blur-xl" />
            </div>
            <div className={`relative p-5 md:p-10 h-full flex items-center justify-center ${heightClasses[widget.size]}`}>
              <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-orange-500/10 via-transparent to-transparent rounded-2xl" />
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className={`relative ${widget.size === 'small' ? 'w-12 h-12 md:w-14 md:h-14' : 'w-16 h-16 md:w-20 md:h-20'} mb-4 md:mb-5`}>
                  <div className="absolute inset-0 bg-orange-500/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />
                  <div className="relative w-full h-full rounded-2xl bg-gradient-to-br from-orange-500/30 to-red-600/20 border border-orange-400/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                    <Flame className={`${widget.size === 'small' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-8 h-8 md:w-10 md:h-10'} text-orange-400`} />
                  </div>
                </div>
                <h3 className={`${widget.size === 'small' ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-bold text-white mb-1 tracking-tight`}>Fire</h3>
                <p className="text-orange-300/70 text-sm md:text-base font-medium">SOGs</p>
              </div>
            </div>
          </motion.div>
        </Link>
      </motion.div>
    );
  }

  if (widget.id === 'training') {
    return (
      <motion.div variants={itemVariants} className={designClasses[widget.design]}>
        <Link to={createPageUrl('Training')} className="block">
          <motion.div 
            whileHover={{ scale: 1.01, y: -2 }}
            whileTap={{ scale: 0.99 }}
            className="group relative overflow-hidden rounded-2xl"
          >
            <div className={`absolute inset-0 bg-gradient-to-r ${isHoliday ? decorations.accentColor : 'from-emerald-400 via-emerald-500 to-teal-600'} opacity-80 group-hover:opacity-100 transition-opacity duration-500`} />
            <div className={`absolute inset-[2px] backdrop-blur-xl rounded-2xl ${isHoliday ? `bg-gradient-to-br ${decorations.cardBg}` : 'bg-slate-900/95'}`} />
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
              <div className={`absolute inset-0 bg-${decorations.glowColor || 'emerald-500'}/20 blur-xl`} />
            </div>
            {isHoliday && <span className="absolute top-3 right-3 text-xl opacity-70 z-20">{decorations.particles?.[2]}</span>}
            <div className={`relative ${widget.size === 'small' ? 'p-3 md:p-4' : 'p-5 md:p-6'}`}>
              <div className={`absolute top-0 left-0 w-full h-full bg-gradient-to-br ${isHoliday ? 'from-white/5' : 'from-emerald-500/10'} via-transparent to-transparent rounded-2xl`} />
              <div className="relative z-10 flex items-center justify-center gap-4">
                <div className={`relative ${widget.size === 'small' ? 'w-10 h-10 md:w-12 md:h-12' : 'w-12 h-12 md:w-14 md:h-14'}`}>
                  <div className={`absolute inset-0 bg-${decorations.glowColor || 'emerald-500'}/30 rounded-xl blur-lg group-hover:blur-xl transition-all duration-500`} />
                  <div className={`relative w-full h-full rounded-xl bg-gradient-to-br ${isHoliday ? decorations.accentColor : 'from-emerald-500/30 to-teal-600/20'} border border-white/30 flex items-center justify-center group-hover:scale-110 transition-transform duration-500 ${decorations.buttonGlow || ''}`}>
                    <BookOpen className={`${widget.size === 'small' ? 'w-5 h-5 md:w-6 md:h-6' : 'w-6 h-6 md:w-7 md:h-7'} ${isHoliday ? 'text-white' : 'text-emerald-400'}`} />
                  </div>
                </div>
                <div>
                  <h3 className={`${widget.size === 'small' ? 'text-lg md:text-xl' : 'text-xl md:text-2xl'} font-bold text-white tracking-tight`}>Training</h3>
                  <p className={`${isHoliday ? 'text-white/70' : 'text-emerald-300/70'} text-sm font-medium`}>Resources & Schedule</p>
                </div>
              </div>
            </div>
          </motion.div>
        </Link>
      </motion.div>
    );
  }

  return null;
}