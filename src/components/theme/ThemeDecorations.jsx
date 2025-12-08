import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';

// Theme-specific decorative elements
const THEME_DECORATIONS = {
  original: {
    headerAccent: '',
    buttonGlow: '',
    particles: null,
    borderAccent: '',
    iconAccent: '',
    primaryColor: 'from-blue-500 to-indigo-600',
    secondaryColor: 'from-orange-500 to-red-600',
    accentColor: 'from-emerald-500 to-teal-600',
    headerBg: 'from-slate-950/60 to-slate-900/60',
    cardBg: 'from-slate-800/50 to-slate-900/50',
    glowColor: 'blue-500'
  },
  christmas: {
    headerAccent: 'border-b-2 border-red-500/50',
    buttonGlow: 'shadow-lg shadow-red-500/30',
    borderAccent: 'border-red-500/40 hover:border-green-500/50',
    iconAccent: 'text-red-400',
    particles: ['❄️', '🎄', '⭐', '🎁', '🔔', '❄️', '🎅', '🦌'],
    headerOverlay: 'bg-gradient-to-r from-red-600/20 via-green-600/10 to-red-600/20',
    primaryColor: 'from-red-500 to-red-700',
    secondaryColor: 'from-green-500 to-green-700',
    accentColor: 'from-red-400 to-green-500',
    headerBg: 'from-red-950/40 via-slate-900/60 to-green-950/40',
    cardBg: 'from-red-900/20 to-green-900/20',
    glowColor: 'red-500',
    snowfall: true
  },
  newyear: {
    headerAccent: 'border-b-2 border-yellow-500/50',
    buttonGlow: 'shadow-lg shadow-yellow-500/30',
    borderAccent: 'border-yellow-500/40 hover:border-purple-500/50',
    iconAccent: 'text-yellow-400',
    particles: ['🎆', '🎇', '✨', '🥂', '🎉', '🍾', '⭐', '💫'],
    headerOverlay: 'bg-gradient-to-r from-yellow-500/20 via-purple-500/15 to-yellow-500/20',
    primaryColor: 'from-yellow-400 to-amber-600',
    secondaryColor: 'from-purple-500 to-violet-700',
    accentColor: 'from-yellow-400 to-purple-500',
    headerBg: 'from-yellow-950/30 via-slate-900/60 to-purple-950/30',
    cardBg: 'from-yellow-900/15 to-purple-900/15',
    glowColor: 'yellow-400',
    sparkle: true
  },
  valentines: {
    headerAccent: 'border-b-2 border-pink-500/50',
    buttonGlow: 'shadow-lg shadow-pink-500/30',
    borderAccent: 'border-pink-500/40 hover:border-red-500/50',
    iconAccent: 'text-pink-400',
    particles: ['💕', '❤️', '💖', '💗', '💝', '💘', '🌹', '💓'],
    headerOverlay: 'bg-gradient-to-r from-pink-500/20 via-red-500/15 to-pink-500/20',
    primaryColor: 'from-pink-500 to-rose-600',
    secondaryColor: 'from-red-400 to-pink-600',
    accentColor: 'from-pink-400 to-red-500',
    headerBg: 'from-pink-950/40 via-slate-900/60 to-rose-950/40',
    cardBg: 'from-pink-900/20 to-rose-900/20',
    glowColor: 'pink-500',
    hearts: true
  },
  stpatricks: {
    headerAccent: 'border-b-2 border-green-500/50',
    buttonGlow: 'shadow-lg shadow-green-500/30',
    borderAccent: 'border-green-500/40 hover:border-emerald-500/50',
    iconAccent: 'text-green-400',
    particles: ['☘️', '🍀', '🌈', '💚', '🪙', '🎩', '☘️', '🍀'],
    headerOverlay: 'bg-gradient-to-r from-green-500/20 via-emerald-500/15 to-green-500/20',
    primaryColor: 'from-green-500 to-green-700',
    secondaryColor: 'from-emerald-400 to-green-600',
    accentColor: 'from-green-400 to-emerald-500',
    headerBg: 'from-green-950/40 via-slate-900/60 to-emerald-950/40',
    cardBg: 'from-green-900/20 to-emerald-900/20',
    glowColor: 'green-500'
  },
  easter: {
    headerAccent: 'border-b-2 border-purple-400/50',
    buttonGlow: 'shadow-lg shadow-purple-400/30',
    borderAccent: 'border-purple-400/40 hover:border-pink-400/50',
    iconAccent: 'text-purple-400',
    particles: ['🐰', '🥚', '🌷', '🐣', '🌸', '🦋', '🐰', '🥚'],
    headerOverlay: 'bg-gradient-to-r from-purple-500/20 via-pink-500/15 to-yellow-500/15',
    primaryColor: 'from-purple-400 to-violet-600',
    secondaryColor: 'from-pink-400 to-rose-500',
    accentColor: 'from-yellow-400 to-pink-400',
    headerBg: 'from-purple-950/40 via-slate-900/60 to-pink-950/40',
    cardBg: 'from-purple-900/15 to-pink-900/15',
    glowColor: 'purple-400'
  },
  independence: {
    headerAccent: 'border-b-2 border-blue-500/50',
    buttonGlow: 'shadow-lg shadow-blue-500/30',
    borderAccent: 'border-blue-500/40 hover:border-red-500/50',
    iconAccent: 'text-blue-400',
    particles: ['🇺🇸', '🎆', '⭐', '🦅', '🎇', '🗽', '🇺🇸', '⭐'],
    headerOverlay: 'bg-gradient-to-r from-blue-600/20 via-white/10 to-red-600/20',
    primaryColor: 'from-blue-500 to-blue-700',
    secondaryColor: 'from-red-500 to-red-700',
    accentColor: 'from-blue-500 to-red-500',
    headerBg: 'from-blue-950/40 via-slate-900/60 to-red-950/40',
    cardBg: 'from-blue-900/20 to-red-900/20',
    glowColor: 'blue-500',
    fireworks: true
  },
  halloween: {
    headerAccent: 'border-b-2 border-orange-500/50',
    buttonGlow: 'shadow-lg shadow-orange-500/30',
    borderAccent: 'border-orange-500/40 hover:border-purple-500/50',
    iconAccent: 'text-orange-400',
    particles: ['🎃', '👻', '🦇', '🕷️', '💀', '🕸️', '🎃', '👻'],
    headerOverlay: 'bg-gradient-to-r from-orange-600/25 via-purple-900/20 to-orange-600/25',
    primaryColor: 'from-orange-500 to-orange-700',
    secondaryColor: 'from-purple-600 to-violet-800',
    accentColor: 'from-orange-500 to-purple-600',
    headerBg: 'from-orange-950/40 via-purple-950/50 to-slate-950/60',
    cardBg: 'from-orange-900/25 to-purple-900/25',
    glowColor: 'orange-500',
    spooky: true
  },
  thanksgiving: {
    headerAccent: 'border-b-2 border-amber-600/50',
    buttonGlow: 'shadow-lg shadow-amber-500/30',
    borderAccent: 'border-amber-500/40 hover:border-orange-500/50',
    iconAccent: 'text-amber-500',
    particles: ['🦃', '🍂', '🌽', '🥧', '🍁', '🌾', '🦃', '🍂'],
    headerOverlay: 'bg-gradient-to-r from-orange-600/20 via-amber-500/15 to-orange-600/20',
    primaryColor: 'from-amber-500 to-amber-700',
    secondaryColor: 'from-orange-500 to-orange-700',
    accentColor: 'from-amber-400 to-orange-500',
    headerBg: 'from-amber-950/40 via-slate-900/60 to-orange-950/40',
    cardBg: 'from-amber-900/20 to-orange-900/20',
    glowColor: 'amber-500'
  }
};

export function useTheme() {
  const { data: themeConfig } = useQuery({
    queryKey: ['app-theme'],
    queryFn: async () => {
      const configs = await base44.entities.AppTheme.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 30 * 60 * 1000,
    cacheTime: 60 * 60 * 1000
  });

  const themeId = themeConfig?.active_theme || 'original';
  const decorations = THEME_DECORATIONS[themeId] || THEME_DECORATIONS.original;

  return {
    themeId,
    decorations,
    isHoliday: themeId !== 'original'
  };
}

export const ThemeParticles = React.memo(function ThemeParticles() {
  const { decorations, isHoliday, themeId } = useTheme();
  
  if (!isHoliday || !decorations.particles) return null;

  const particleCount = 8;
  const particles = [];
  
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      emoji: decorations.particles[i % decorations.particles.length],
      left: Math.random() * 100,
      delay: Math.random() * 5,
      duration: 8 + Math.random() * 10,
      size: 0.8 + Math.random() * 0.8
    });
  }

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 1 }}>
      {/* Floating particles */}
      {particles.map((p, i) => (
        <div
          key={i}
          className="absolute animate-theme-float"
          style={{
            left: `${p.left}%`,
            top: '-50px',
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            fontSize: `${p.size}rem`,
            opacity: 0.6
          }}
        >
          {p.emoji}
        </div>
      ))}
      
      {/* Corner decorations */}
      <div className="absolute top-4 left-4 text-4xl opacity-40 animate-pulse">
        {decorations.particles[0]}
      </div>
      <div className="absolute top-4 right-4 text-4xl opacity-40 animate-pulse" style={{ animationDelay: '0.5s' }}>
        {decorations.particles[1]}
      </div>
      <div className="absolute bottom-20 left-4 text-3xl opacity-30 animate-bounce-slow">
        {decorations.particles[2]}
      </div>
      <div className="absolute bottom-20 right-4 text-3xl opacity-30 animate-bounce-slow" style={{ animationDelay: '1s' }}>
        {decorations.particles[3]}
      </div>

      {/* Snowfall for Christmas */}
      {decorations.snowfall && (
        <div className="snowfall-container">
          {[...Array(15)].map((_, i) => (
            <div
              key={`snow-${i}`}
              className="snowflake"
              style={{
                left: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 5}s`,
                animationDuration: `${5 + Math.random() * 5}s`,
                opacity: 0.4 + Math.random() * 0.4
              }}
            >
              ❄
            </div>
          ))}
        </div>
      )}

      {/* Hearts for Valentine's */}
      {decorations.hearts && (
        <div className="hearts-container">
          {[...Array(8)].map((_, i) => (
            <div
              key={`heart-${i}`}
              className="floating-heart"
              style={{
                left: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 8}s`,
                animationDuration: `${6 + Math.random() * 6}s`,
                fontSize: `${0.8 + Math.random() * 1}rem`
              }}
            >
              {['❤️', '💕', '💖', '💗'][i % 4]}
            </div>
          ))}
        </div>
      )}

      <style>{`
        @keyframes theme-float {
          0% { transform: translateY(-50px) rotate(0deg); opacity: 0; }
          10% { opacity: 0.6; }
          90% { opacity: 0.6; }
          100% { transform: translateY(100vh) rotate(360deg); opacity: 0; }
        }
        .animate-theme-float {
          animation: theme-float linear infinite;
        }
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        .animate-bounce-slow {
          animation: bounce-slow 3s ease-in-out infinite;
        }
        .snowflake {
          position: absolute;
          top: -20px;
          color: white;
          font-size: 1rem;
          animation: snowfall linear infinite;
        }
        @keyframes snowfall {
          0% { transform: translateY(-20px) rotate(0deg); }
          100% { transform: translateY(100vh) rotate(360deg); }
        }
        .floating-heart {
          position: absolute;
          bottom: -30px;
          animation: float-up ease-in-out infinite;
        }
        @keyframes float-up {
          0% { transform: translateY(0) scale(1); opacity: 0; }
          10% { opacity: 0.7; }
          90% { opacity: 0.7; }
          100% { transform: translateY(-100vh) scale(0.5); opacity: 0; }
        }
      `}</style>
    </div>
  );
});

export function ThemeCornerDecoration({ position = 'top-right' }) {
  const { decorations, isHoliday } = useTheme();
  
  if (!isHoliday || !decorations.particles) return null;

  const positionClasses = {
    'top-left': 'top-2 left-2',
    'top-right': 'top-2 right-2',
    'bottom-left': 'bottom-2 left-2',
    'bottom-right': 'bottom-2 right-2'
  };

  return (
    <span className={`absolute ${positionClasses[position]} text-lg opacity-60`}>
      {decorations.particles[0]}
    </span>
  );
}

export function ThemeBanner() {
  const { themeId, decorations, isHoliday } = useTheme();
  
  if (!isHoliday) return null;

  const bannerText = {
    christmas: 'Happy Holidays! 🎄',
    newyear: 'Happy New Year! 🎆',
    valentines: "Happy Valentine's Day! 💕",
    stpatricks: 'Happy St. Patrick\'s Day! ☘️',
    easter: 'Happy Easter! 🐰',
    independence: 'Happy 4th of July! 🇺🇸',
    halloween: 'Happy Halloween! 🎃',
    thanksgiving: 'Happy Thanksgiving! 🦃'
  };

  return (
    <div className={`text-center py-2 text-sm font-medium ${decorations.headerOverlay} border-b-2 ${decorations.headerAccent}`}>
      <span className="text-white/90 flex items-center justify-center gap-2">
        {decorations.particles?.[0]} {bannerText[themeId]} {decorations.particles?.[1]}
      </span>
    </div>
  );
}

// CSS variables generator for theme colors
export function getThemeStyles(themeId) {
  const deco = THEME_DECORATIONS[themeId] || THEME_DECORATIONS.original;
  return {
    primaryGradient: deco.primaryColor,
    secondaryGradient: deco.secondaryColor,
    accentGradient: deco.accentColor,
    headerBg: deco.headerBg,
    cardBg: deco.cardBg,
    glowColor: deco.glowColor,
    headerOverlay: deco.headerOverlay,
    buttonGlow: deco.buttonGlow
  };
}

export { THEME_DECORATIONS };
export default { useTheme, ThemeParticles, ThemeCornerDecoration, ThemeBanner, THEME_DECORATIONS, getThemeStyles };