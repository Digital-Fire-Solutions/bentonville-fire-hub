import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Home, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme } from '../theme/ThemeDecorations';

// Theme-specific header decorations
const HEADER_DECORATIONS = {
  christmas: {
    topBorder: '💡🔴💡🟢💡🔴💡🟢💡🔴💡🟢💡🔴💡🟢💡🔴💡🟢💡🔴💡🟢💡',
    bottomBorder: '🎁🎄🎁🎅🎁🎄🎁🦌🎁🎄🎁🎅🎁🎄🎁🦌🎁🎄🎁🎅🎁🎄🎁'
  },
  thanksgiving: {
    topBorder: '🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂🍁🍂',
    bottomBorder: '🦃🌽🥧🍂🦃🌽🥧🍁🦃🌽🥧🍂🦃🌽🥧🍁🦃🌽🥧🍂🦃🌽🥧🍁🦃'
  },
  easter: {
    topBorder: '🥚🐣🥚🐰🥚🐣🥚🐰🥚🐣🥚🐰🥚🐣🥚🐰🥚🐣🥚🐰🥚🐣🥚🐰🥚',
    bottomBorder: '🐰🍬🐥🥚🌷🐰🍬🐥🥚🌷🐰🍬🐥🥚🌷🐰🍬🐥🥚🌷🐰🍬🐥🥚🌷'
  },
  valentines: {
    topBorder: '💕❤️💕💖💕❤️💕💖💕❤️💕💖💕❤️💕💖💕❤️💕💖💕❤️💕💖💕',
    bottomBorder: '🌹💝🍫💕🌹💝🍫💕🌹💝🍫💕🌹💝🍫💕🌹💝🍫💕🌹💝🍫💕🌹'
  },
  stpatricks: {
    topBorder: '☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️🍀☘️',
    bottomBorder: '🌈🪙🎩☘️🌈🪙🎩🍀🌈🪙🎩☘️🌈🪙🎩🍀🌈🪙🎩☘️🌈🪙🎩🍀🌈'
  },
  halloween: {
    topBorder: '🎃👻🎃🦇🎃👻🎃🦇🎃👻🎃🦇🎃👻🎃🦇🎃👻🎃🦇🎃👻🎃🦇🎃',
    bottomBorder: '🕷️💀🕸️🎃🦇🕷️💀🕸️🎃🦇🕷️💀🕸️🎃🦇🕷️💀🕸️🎃🦇🕷️💀🕸️🎃🦇'
  },
  newyear: {
    topBorder: '🎆✨🎇✨🎆✨🎇✨🎆✨🎇✨🎆✨🎇✨🎆✨🎇✨🎆✨🎇✨🎆',
    bottomBorder: '🥂🎉🍾💫🥂🎉🍾💫🥂🎉🍾💫🥂🎉🍾💫🥂🎉🍾💫🥂🎉🍾💫🥂'
  },
  independence: {
    topBorder: '🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸⭐🇺🇸',
    bottomBorder: '🎆🦅🗽🎇🎆🦅🗽🎇🎆🦅🗽🎇🎆🦅🗽🎇🎆🦅🗽🎇🎆🦅🗽🎇🎆'
  }
};

export default function PageHeader({ 
  title, 
  subtitle, 
  icon: Icon, 
  iconColor = 'bg-blue-600',
  iconGlow = 'bg-blue-500/30',
  showBack = false,
  backUrl,
  rightContent,
  children 
}) {
  const { decorations, isHoliday, themeId } = useTheme();
  const headerDeco = HEADER_DECORATIONS[themeId];
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={`relative backdrop-blur-xl border-b border-white/10 shadow-2xl shadow-black/20 sticky top-0 z-10 ${isHoliday ? decorations.headerOverlay : ''} bg-gradient-to-r ${decorations.headerBg || 'from-slate-950/60 to-slate-900/60'}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-1">
              <Link to={createPageUrl('Home')}>
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="p-2.5 hover:bg-white/5 rounded-xl transition-all duration-300 border border-transparent hover:border-white/10"
                >
                  <Home className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400 hover:text-white transition-colors" />
                </motion.button>
              </Link>
              {showBack && backUrl && (
                <Link to={backUrl}>
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="p-2.5 hover:bg-white/5 rounded-xl transition-all duration-300 border border-transparent hover:border-white/10"
                  >
                    <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400 hover:text-white transition-colors" />
                  </motion.button>
                </Link>
              )}
            </div>
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="relative">
                <div className={`absolute inset-0 ${isHoliday ? `bg-${decorations.glowColor}/30` : iconGlow} rounded-xl blur-lg opacity-60`} />
                <div className={`relative w-11 h-11 sm:w-14 sm:h-14 ${isHoliday ? `bg-gradient-to-br ${decorations.primaryColor}` : iconColor} rounded-xl flex items-center justify-center shadow-lg border border-white/20 ${decorations.buttonGlow || ''}`}>
                  {Icon && <Icon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />}
                  {isHoliday && <span className="absolute -top-1 -right-1 text-sm">{decorations.particles?.[0]}</span>}
                </div>
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-slate-400 text-xs sm:text-sm font-medium">{subtitle}</p>
                )}
              </div>
            </div>
          </div>
          {rightContent && (
            <div className="flex items-center gap-2">
              {rightContent}
            </div>
          )}
        </div>
        {children}
      </div>
      
      {/* Holiday decorative borders */}
      {isHoliday && headerDeco && (
        <>
          <div className="absolute top-0 left-0 right-0 overflow-hidden whitespace-nowrap text-xs leading-none opacity-70 pointer-events-none">
            <div className="animate-marquee-slow inline-block">
              {headerDeco.topBorder}{headerDeco.topBorder}
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 overflow-hidden whitespace-nowrap text-sm leading-none opacity-80 pointer-events-none">
            <div className="animate-marquee-reverse inline-block">
              {headerDeco.bottomBorder}{headerDeco.bottomBorder}
            </div>
          </div>
          <style>{`
            @keyframes marquee-slow {
              0% { transform: translateX(0); }
              100% { transform: translateX(-50%); }
            }
            @keyframes marquee-reverse {
              0% { transform: translateX(-50%); }
              100% { transform: translateX(0); }
            }
            .animate-marquee-slow {
              animation: marquee-slow 30s linear infinite;
            }
            .animate-marquee-reverse {
              animation: marquee-reverse 25s linear infinite;
            }
          `}</style>
        </>
      )}
    </motion.div>
  );
}