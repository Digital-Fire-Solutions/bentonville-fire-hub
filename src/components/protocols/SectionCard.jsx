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
    >
      <Link to={url}>
        <div className="group relative overflow-hidden rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-all duration-300 hover:shadow-xl hover:shadow-slate-900/50">
          <div className={`absolute inset-0 bg-gradient-to-br ${section.color} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}></div>
          
          <div className="relative p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="text-4xl">{section.icon}</div>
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
            
            <p className="text-slate-400 text-sm">
              View protocols and documents
            </p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}