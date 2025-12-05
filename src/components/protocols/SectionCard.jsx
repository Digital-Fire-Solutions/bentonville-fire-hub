import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import FavoriteButton from './FavoriteButton';

export default function SectionCard({ section, type, index, isFavorite, onToggleFavorite }) {
  const hasSubcategories = section.subcategories && section.subcategories.length > 0;
  const url = hasSubcategories 
    ? `${createPageUrl('SectionSubcategories')}?type=${type}&section=${encodeURIComponent(section.name)}`
    : `${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section.name)}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      whileHover={{ scale: 1.02, y: -4 }}
      whileTap={{ scale: 0.98 }}
    >
      <Link to={url}>
        <div className="group relative overflow-hidden rounded-2xl h-full">
          {/* Gradient border */}
          <div className={`absolute inset-0 bg-gradient-to-br ${section.color} opacity-80 group-hover:opacity-100 transition-opacity duration-500`} />
          <div className="absolute inset-[2px] bg-slate-900/95 backdrop-blur-xl rounded-2xl" />
          
          {/* Glow effect */}
          <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
            <div className={`absolute inset-0 bg-gradient-to-br ${section.color} opacity-20 blur-xl`} />
          </div>
          
          <div className="relative p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="relative">
                <div className={`absolute inset-0 bg-gradient-to-br ${section.color} rounded-xl blur-lg opacity-40`} />
                <div className="relative w-14 h-14 rounded-xl bg-slate-800/50 border border-white/10 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <span className="text-3xl">{section.icon}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onToggleFavorite && (
                  <FavoriteButton
                    isFavorite={isFavorite}
                    onToggle={onToggleFavorite}
                    size="md"
                  />
                )}
                <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white group-hover:translate-x-1 transition-all duration-300" />
              </div>
            </div>
            
            <h3 className="text-xl font-bold text-white mb-1 group-hover:text-white transition-colors">
              {section.name}
            </h3>
            
            <p className="text-slate-400 text-sm font-medium">
              View protocols and documents
            </p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}