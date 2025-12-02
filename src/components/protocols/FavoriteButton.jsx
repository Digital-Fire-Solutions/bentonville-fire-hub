import React from 'react';
import { Star } from 'lucide-react';
import { motion } from 'framer-motion';

export default function FavoriteButton({ isFavorite, onToggle, size = 'md' }) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      className={`p-1.5 rounded-lg transition-colors ${
        isFavorite 
          ? 'text-amber-400 hover:text-amber-300' 
          : 'text-slate-500 hover:text-amber-400'
      }`}
    >
      <Star className={`${sizeClasses[size]} ${isFavorite ? 'fill-current' : ''}`} />
    </motion.button>
  );
}