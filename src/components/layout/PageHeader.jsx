import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Home, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme } from '../theme/ThemeDecorations';

// Theme-specific header decorations using CSS shapes
const HEADER_THEME_STYLES = {
  christmas: {
    topStyle: 'christmas-lights',
    bottomStyle: 'christmas-garland',
    colors: ['#ef4444', '#22c55e', '#eab308', '#3b82f6']
  },
  thanksgiving: {
    topStyle: 'fall-leaves',
    bottomStyle: 'harvest-border',
    colors: ['#f97316', '#dc2626', '#eab308', '#92400e']
  },
  easter: {
    topStyle: 'easter-eggs',
    bottomStyle: 'spring-flowers',
    colors: ['#f472b6', '#a78bfa', '#67e8f9', '#fde047']
  },
  valentines: {
    topStyle: 'hearts',
    bottomStyle: 'hearts-alt',
    colors: ['#f43f5e', '#ec4899', '#fb7185']
  },
  stpatricks: {
    topStyle: 'shamrocks',
    bottomStyle: 'rainbow',
    colors: ['#22c55e', '#16a34a', '#15803d']
  },
  halloween: {
    topStyle: 'spooky-top',
    bottomStyle: 'spooky-bottom',
    colors: ['#f97316', '#7c3aed', '#000000']
  },
  newyear: {
    topStyle: 'sparkles',
    bottomStyle: 'confetti',
    colors: ['#fbbf24', '#f59e0b', '#a855f7', '#ec4899']
  },
  independence: {
    topStyle: 'stars',
    bottomStyle: 'stripes',
    colors: ['#dc2626', '#ffffff', '#2563eb']
  }
};

const PageHeader = React.memo(function PageHeader({ 
  title, 
  subtitle, 
  icon: Icon, 
  iconColor = 'bg-blue-600',
  iconGlow = 'bg-blue-500/30',
  showBack = false,
  backUrl,
  onBackClick,
  rightContent,
  children 
}) {
  const { decorations, isHoliday, themeId } = useTheme();
  const themeStyles = HEADER_THEME_STYLES[themeId];
  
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
              {showBack && (
                onBackClick ? (
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={onBackClick}
                    className="p-2.5 hover:bg-white/5 rounded-xl transition-all duration-300 border border-transparent hover:border-white/10"
                  >
                    <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400 hover:text-white transition-colors" />
                  </motion.button>
                ) : backUrl ? (
                  <Link to={backUrl}>
                    <motion.button 
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="p-2.5 hover:bg-white/5 rounded-xl transition-all duration-300 border border-transparent hover:border-white/10"
                    >
                      <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400 hover:text-white transition-colors" />
                    </motion.button>
                  </Link>
                ) : null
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
      {isHoliday && themeStyles && (
        <>
          {/* Top decorative border */}
          <div className={`absolute top-0 left-0 right-0 h-1 header-deco-top header-deco-${themeStyles.topStyle}`} />
          
          {/* Bottom decorative border */}
          <div className={`absolute bottom-0 left-0 right-0 h-1.5 header-deco-bottom header-deco-${themeStyles.bottomStyle}`} />
          
          <style>{`
            .header-deco-christmas-lights {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 8px, 
                transparent 8px, transparent 12px,
                ${themeStyles.colors[1]} 12px, ${themeStyles.colors[1]} 20px, 
                transparent 20px, transparent 24px,
                ${themeStyles.colors[2]} 24px, ${themeStyles.colors[2]} 32px, 
                transparent 32px, transparent 36px,
                ${themeStyles.colors[3]} 36px, ${themeStyles.colors[3]} 44px,
                transparent 44px, transparent 48px
              );
              animation: lights-twinkle 2s ease-in-out infinite;
            }
            .header-deco-christmas-garland {
              background: linear-gradient(90deg, 
                ${themeStyles.colors[1]} 0%, ${themeStyles.colors[0]} 25%, 
                ${themeStyles.colors[1]} 50%, ${themeStyles.colors[0]} 75%, 
                ${themeStyles.colors[1]} 100%
              );
              border-radius: 0 0 50% 50% / 0 0 100% 100%;
              background-size: 60px 100%;
            }
            
            .header-deco-fall-leaves {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 10px, 
                ${themeStyles.colors[1]} 10px, ${themeStyles.colors[1]} 20px,
                ${themeStyles.colors[2]} 20px, ${themeStyles.colors[2]} 30px,
                ${themeStyles.colors[3]} 30px, ${themeStyles.colors[3]} 40px
              );
            }
            .header-deco-harvest-border {
              background: linear-gradient(90deg, 
                ${themeStyles.colors[0]}, ${themeStyles.colors[2]}, 
                ${themeStyles.colors[3]}, ${themeStyles.colors[0]}
              );
              background-size: 200% 100%;
              animation: gradient-shift 8s ease infinite;
            }
            
            .header-deco-easter-eggs {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 12px, 
                ${themeStyles.colors[1]} 12px, ${themeStyles.colors[1]} 24px,
                ${themeStyles.colors[2]} 24px, ${themeStyles.colors[2]} 36px,
                ${themeStyles.colors[3]} 36px, ${themeStyles.colors[3]} 48px
              );
            }
            .header-deco-spring-flowers {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, transparent 6px, 
                ${themeStyles.colors[1]} 12px, transparent 18px,
                ${themeStyles.colors[2]} 24px, transparent 30px
              );
            }
            
            .header-deco-hearts {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 15px, 
                ${themeStyles.colors[1]} 15px, ${themeStyles.colors[1]} 30px,
                ${themeStyles.colors[2]} 30px, ${themeStyles.colors[2]} 45px
              );
              animation: pulse-subtle 2s ease-in-out infinite;
            }
            .header-deco-hearts-alt {
              background: linear-gradient(90deg, 
                ${themeStyles.colors[0]}, ${themeStyles.colors[1]}, ${themeStyles.colors[0]}
              );
              background-size: 200% 100%;
              animation: gradient-shift 4s ease infinite;
            }
            
            .header-deco-shamrocks {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 10px, 
                ${themeStyles.colors[1]} 10px, ${themeStyles.colors[1]} 20px,
                ${themeStyles.colors[2]} 20px, ${themeStyles.colors[2]} 30px
              );
            }
            .header-deco-rainbow {
              background: linear-gradient(90deg, 
                #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #8b5cf6
              );
              background-size: 200% 100%;
              animation: gradient-shift 6s ease infinite;
            }
            
            .header-deco-spooky-top {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 20px, 
                ${themeStyles.colors[2]} 20px, ${themeStyles.colors[2]} 25px,
                ${themeStyles.colors[1]} 25px, ${themeStyles.colors[1]} 45px,
                ${themeStyles.colors[2]} 45px, ${themeStyles.colors[2]} 50px
              );
            }
            .header-deco-spooky-bottom {
              background: linear-gradient(90deg, 
                ${themeStyles.colors[0]}, ${themeStyles.colors[1]}, ${themeStyles.colors[0]}
              );
              animation: spooky-glow 3s ease-in-out infinite;
            }
            
            .header-deco-sparkles {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, transparent 4px, 
                ${themeStyles.colors[1]} 8px, transparent 12px,
                ${themeStyles.colors[2]} 16px, transparent 20px,
                ${themeStyles.colors[3]} 24px, transparent 28px
              );
              animation: sparkle 1.5s ease-in-out infinite;
            }
            .header-deco-confetti {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 6px, 
                ${themeStyles.colors[1]} 8px, ${themeStyles.colors[1]} 14px,
                ${themeStyles.colors[2]} 16px, ${themeStyles.colors[2]} 22px,
                ${themeStyles.colors[3]} 24px, ${themeStyles.colors[3]} 30px
              );
            }
            
            .header-deco-stars {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[2]} 0px, ${themeStyles.colors[2]} 12px, 
                ${themeStyles.colors[1]} 12px, ${themeStyles.colors[1]} 16px,
                ${themeStyles.colors[2]} 16px, ${themeStyles.colors[2]} 28px,
                ${themeStyles.colors[1]} 28px, ${themeStyles.colors[1]} 32px
              );
            }
            .header-deco-stripes {
              background: repeating-linear-gradient(90deg, 
                ${themeStyles.colors[0]} 0px, ${themeStyles.colors[0]} 20px, 
                ${themeStyles.colors[1]} 20px, ${themeStyles.colors[1]} 40px
              );
            }
            
            @keyframes lights-twinkle {
              0%, 100% { opacity: 1; }
              50% { opacity: 0.7; }
            }
            @keyframes gradient-shift {
              0% { background-position: 0% 50%; }
              50% { background-position: 100% 50%; }
              100% { background-position: 0% 50%; }
            }
            @keyframes pulse-subtle {
              0%, 100% { opacity: 1; }
              50% { opacity: 0.8; }
            }
            @keyframes spooky-glow {
              0%, 100% { filter: brightness(1); }
              50% { filter: brightness(1.3); }
            }
            @keyframes sparkle {
              0%, 100% { opacity: 1; }
              25% { opacity: 0.6; }
              50% { opacity: 1; }
              75% { opacity: 0.6; }
            }
          `}</style>
        </>
      )}
    </motion.div>
  );
});

export default PageHeader;