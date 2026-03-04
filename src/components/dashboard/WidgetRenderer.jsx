import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Activity, Flame, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';

const Icon = ({ id, size = 'medium' }) => {
  const iconMap = {
    ems: Activity,
    fire: Flame,
    training: BookOpen
  };
  const IconComponent = iconMap[id];
  return IconComponent;
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } }
};

const WIDGET_CONFIG = {
  ems: {
    title: 'EMS',
    subtitle: 'Protocols',
    icon: Activity,
    colors: { gradient: 'from-blue-400 via-blue-500 to-indigo-600', text: 'text-blue-400', secondary: 'text-blue-300/70' },
    path: 'EMSProtocols'
  },
  fire: {
    title: 'Fire',
    subtitle: 'SOGs',
    icon: Flame,
    colors: { gradient: 'from-orange-400 via-orange-500 to-red-600', text: 'text-orange-400', secondary: 'text-orange-300/70' },
    path: 'FireSOGs'
  },
  training: {
    title: 'Training',
    subtitle: 'Resources & Schedule',
    icon: BookOpen,
    colors: { gradient: 'from-emerald-400 via-emerald-500 to-teal-600', text: 'text-emerald-400', secondary: 'text-emerald-300/70' },
    path: 'Training'
  }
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

function SingleWidget({ widget, config, isHoliday, decorations }) {
  const Icon = config.icon;
  const colors = isHoliday ? { gradient: decorations.primaryColor, text: 'text-white', secondary: 'text-white/70' } : config.colors;

  return (
    <motion.div variants={itemVariants} className={designClasses[widget.design]}>
      <Link to={createPageUrl(config.path)} className="block h-full">
        <motion.div 
          whileHover={{ scale: 1.02, y: -4 }}
          whileTap={{ scale: 0.98 }}
          className={`group relative overflow-hidden rounded-2xl h-full ${heightClasses[widget.size]}`}
        >
          <div className={`absolute inset-0 bg-gradient-to-br ${colors.gradient} opacity-80 group-hover:opacity-100 transition-opacity duration-500`} />
          <div className={`absolute inset-[2px] backdrop-blur-xl rounded-2xl ${isHoliday ? `bg-gradient-to-br ${decorations.cardBg}` : 'bg-slate-900/95'}`} />
          <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
            <div className={`absolute inset-0 bg-${decorations.glowColor || 'blue-500'}/20 blur-xl`} />
          </div>
          {isHoliday && <span className="absolute top-3 right-3 text-xl opacity-70 z-20">{decorations.particles?.[0]}</span>}
          <div className={`relative p-5 md:p-10 h-full flex items-center justify-center ${heightClasses[widget.size]}`}>
            <div className={`absolute top-0 left-0 w-full h-full bg-gradient-to-br ${isHoliday ? 'from-white/5' : 'from-blue-500/10'} via-transparent to-transparent rounded-2xl`} />
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className={`relative ${widget.size === 'small' ? 'w-12 h-12 md:w-14 md:h-14' : 'w-16 h-16 md:w-20 md:h-20'} mb-4 md:mb-5`}>
                <div className={`absolute inset-0 bg-blue-500/30 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500`} />
                <div className={`relative w-full h-full rounded-2xl bg-gradient-to-br ${colors.gradient} border border-white/30 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-500`}>
                  <Icon className={`${widget.size === 'small' ? 'w-6 h-6 md:w-7 md:h-7' : 'w-8 h-8 md:w-10 md:h-10'} ${colors.text}`} />
                </div>
              </div>
              <h3 className={`${widget.size === 'small' ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-bold text-white mb-1 tracking-tight`}>{config.title}</h3>
              <p className={`${colors.secondary} text-sm md:text-base font-medium`}>{config.subtitle}</p>
            </div>
          </div>
        </motion.div>
      </Link>
    </motion.div>
  );
}

export default function WidgetRenderer({ widget, widgets, isHoliday, decorations }) {
  if (!widget.enabled) return null;

  const config = WIDGET_CONFIG[widget.id];
  if (!config) return null;

  // Handle EMS and Fire together in row
  if (widget.id === 'ems') {
    const emsWidget = widgets.find(w => w.id === 'ems');
    const fireWidget = widgets.find(w => w.id === 'fire');
    const showInRow = emsWidget?.size === 'medium' && fireWidget?.size === 'medium' && fireWidget?.enabled;
    
    if (showInRow) {
      return (
        <div key="ems-fire-row" className="grid grid-cols-2 gap-4 md:gap-6">
          <SingleWidget widget={emsWidget} config={WIDGET_CONFIG.ems} isHoliday={isHoliday} decorations={decorations} />
          <SingleWidget widget={fireWidget} config={WIDGET_CONFIG.fire} isHoliday={isHoliday} decorations={decorations} />
        </div>
      );
    }
  }

  if (widget.id === 'fire') {
    const emsWidget = widgets.find(w => w.id === 'ems');
    if (emsWidget?.size === 'medium' && widget.size === 'medium' && emsWidget?.enabled) {
      return null; // Already rendered with EMS
    }
  }

  return <SingleWidget key={widget.id} widget={widget} config={config} isHoliday={isHoliday} decorations={decorations} />;
}