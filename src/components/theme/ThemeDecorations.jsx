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
    iconAccent: ''
  },
  christmas: {
    headerAccent: 'border-b-red-500/30',
    buttonGlow: 'shadow-red-500/20',
    borderAccent: 'hover:border-red-500/30',
    iconAccent: 'text-red-400',
    particles: ['❄️', '🎄', '⭐', '🎁'],
    headerOverlay: 'bg-gradient-to-r from-red-500/5 via-transparent to-green-500/5'
  },
  newyear: {
    headerAccent: 'border-b-yellow-500/30',
    buttonGlow: 'shadow-yellow-500/20',
    borderAccent: 'hover:border-yellow-500/30',
    iconAccent: 'text-yellow-400',
    particles: ['🎆', '🎇', '✨', '🥂'],
    headerOverlay: 'bg-gradient-to-r from-yellow-500/5 via-purple-500/5 to-yellow-500/5'
  },
  valentines: {
    headerAccent: 'border-b-pink-500/30',
    buttonGlow: 'shadow-pink-500/20',
    borderAccent: 'hover:border-pink-500/30',
    iconAccent: 'text-pink-400',
    particles: ['💕', '❤️', '💖', '💗'],
    headerOverlay: 'bg-gradient-to-r from-pink-500/5 via-red-500/5 to-pink-500/5'
  },
  stpatricks: {
    headerAccent: 'border-b-green-500/30',
    buttonGlow: 'shadow-green-500/20',
    borderAccent: 'hover:border-green-500/30',
    iconAccent: 'text-green-400',
    particles: ['☘️', '🍀', '🌈', '💚'],
    headerOverlay: 'bg-gradient-to-r from-green-500/5 via-emerald-500/5 to-green-500/5'
  },
  easter: {
    headerAccent: 'border-b-purple-400/30',
    buttonGlow: 'shadow-purple-400/20',
    borderAccent: 'hover:border-purple-400/30',
    iconAccent: 'text-purple-400',
    particles: ['🐰', '🥚', '🌷', '🐣'],
    headerOverlay: 'bg-gradient-to-r from-purple-500/5 via-pink-500/5 to-yellow-500/5'
  },
  independence: {
    headerAccent: 'border-b-blue-500/30',
    buttonGlow: 'shadow-blue-500/20',
    borderAccent: 'hover:border-blue-500/30',
    iconAccent: 'text-blue-400',
    particles: ['🇺🇸', '🎆', '⭐', '🦅'],
    headerOverlay: 'bg-gradient-to-r from-blue-500/5 via-white/5 to-red-500/5'
  },
  halloween: {
    headerAccent: 'border-b-orange-500/30',
    buttonGlow: 'shadow-orange-500/20',
    borderAccent: 'hover:border-orange-500/30',
    iconAccent: 'text-orange-400',
    particles: ['🎃', '👻', '🦇', '🕷️'],
    headerOverlay: 'bg-gradient-to-r from-orange-500/5 via-purple-900/10 to-orange-500/5'
  },
  thanksgiving: {
    headerAccent: 'border-b-amber-600/30',
    buttonGlow: 'shadow-amber-500/20',
    borderAccent: 'hover:border-amber-500/30',
    iconAccent: 'text-amber-500',
    particles: ['🦃', '🍂', '🌽', '🥧'],
    headerOverlay: 'bg-gradient-to-r from-orange-500/5 via-amber-500/5 to-orange-500/5'
  }
};

export function useTheme() {
  const { data: themeConfig } = useQuery({
    queryKey: ['app-theme'],
    queryFn: async () => {
      const configs = await base44.entities.AppTheme.filter({ is_active: true });
      return configs[0] || null;
    },
    staleTime: 60000
  });

  const themeId = themeConfig?.active_theme || 'original';
  const decorations = THEME_DECORATIONS[themeId] || THEME_DECORATIONS.original;

  return {
    themeId,
    decorations,
    isHoliday: themeId !== 'original'
  };
}

export function ThemeParticles() {
  const { decorations, isHoliday } = useTheme();
  
  if (!isHoliday || !decorations.particles) return null;

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 1 }}>
      {decorations.particles.map((particle, i) => (
        <div
          key={i}
          className="absolute animate-float text-2xl opacity-30"
          style={{
            left: `${10 + i * 25}%`,
            top: `${5 + (i % 2) * 10}%`,
            animationDelay: `${i * 0.5}s`,
            animationDuration: `${4 + i}s`
          }}
        >
          {particle}
        </div>
      ))}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) rotate(0deg); opacity: 0.3; }
          50% { transform: translateY(10px) rotate(5deg); opacity: 0.5; }
        }
        .animate-float {
          animation: float 4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}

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
    <div className={`text-center py-1.5 text-xs font-medium ${decorations.headerOverlay} border-b border-white/5`}>
      <span className="text-white/70">{bannerText[themeId]}</span>
    </div>
  );
}

export default { useTheme, ThemeParticles, ThemeCornerDecoration, ThemeBanner, THEME_DECORATIONS };