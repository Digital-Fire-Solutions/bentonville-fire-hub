import React from 'react';
import { motion } from 'framer-motion';

const GlassCard = React.memo(function GlassCard({ 
  children, 
  className = '', 
  hover = true,
  padding = 'p-5 sm:p-6',
  animate = true,
  delay = 0,
  onClick,
  ...props
}) {
  const baseClasses = `relative overflow-hidden bg-slate-900/40 backdrop-blur-xl rounded-2xl border border-white/10 shadow-xl shadow-black/10 ${padding}`;
  const hoverClasses = hover ? 'hover:border-white/20 hover:shadow-2xl hover:shadow-black/20 transition-all duration-300' : '';
  
  if (animate) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
        className={`${baseClasses} ${hoverClasses} ${className}`}
        onClick={onClick}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
  
  return (
    <div className={`${baseClasses} ${hoverClasses} ${className}`} onClick={onClick} {...props}>
      {children}
    </div>
  );
});

export default GlassCard;