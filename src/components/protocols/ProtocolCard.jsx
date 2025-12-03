import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, Download, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import FavoriteButton from './FavoriteButton';
import { OfflineDownloadButton } from './OfflineManager';

export default function ProtocolCard({ protocol, index, onDelete, typeColor, isAdmin }) {
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const favoriteProtocols = preferences?.favorite_protocols || [];
  const isFavorite = favoriteProtocols.includes(protocol.id);

  const updateFavoritesMutation = useMutation({
    mutationFn: async (newFavorites) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, { favorite_protocols: newFavorites });
      } else {
        return base44.entities.UserPreferences.create({ favorite_protocols: newFavorites });
      }
    },
    onSuccess: () => queryClient.invalidateQueries(['user-preferences'])
  });

  const toggleFavorite = () => {
    const newFavorites = isFavorite
      ? favoriteProtocols.filter(id => id !== protocol.id)
      : [...favoriteProtocols, protocol.id];
    updateFavoritesMutation.mutate(newFavorites);
  };

  const handleDownload = () => {
    window.open(protocol.file_url, '_blank');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="group relative overflow-hidden rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-all duration-300"
    >
      <div className="p-6">
        {/* Icon and Actions */}
        <div className="flex items-start justify-between mb-4">
          <div className="w-12 h-12 rounded-lg bg-slate-700/50 flex items-center justify-center">
            <FileText className="w-6 h-6 text-slate-300" />
          </div>
          <div className="flex gap-1">
            <OfflineDownloadButton protocol={protocol} size="sm" />
            <FavoriteButton isFavorite={isFavorite} onToggle={toggleFavorite} size="sm" />
            <button
              onClick={handleDownload}
              className="p-2 hover:bg-slate-700 rounded-lg transition-colors group/btn"
            >
              <Download className="w-4 h-4 text-slate-400 group-hover/btn:text-white" />
            </button>
            {isAdmin && (
              <button
                onClick={onDelete}
                className="p-2 hover:bg-red-600/20 rounded-lg transition-colors group/btn"
              >
                <Trash2 className="w-4 h-4 text-slate-400 group-hover/btn:text-red-400" />
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <h3 className="text-lg font-bold text-white mb-2 line-clamp-2 group-hover:text-white transition-colors">
          {protocol.title}
        </h3>
        
        {protocol.description && (
          <p className="text-slate-400 text-sm mb-4 line-clamp-2">
            {protocol.description}
          </p>
        )}

        {/* Tags */}
        {protocol.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {protocol.tags.slice(0, 3).map(tag => (
              <span key={tag} className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded">{tag}</span>
            ))}
          </div>
        )}

        {/* Metadata */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-4 border-t border-slate-700/50">
          <span>{protocol.file_name || 'Document'}</span>
          <span>{format(new Date(protocol.created_date), 'MMM d, yyyy')}</span>
        </div>
      </div>

      {/* Hover Effect */}
      <div className="absolute inset-0 border-2 border-transparent group-hover:border-slate-600 rounded-xl pointer-events-none transition-all duration-300"></div>
    </motion.div>
  );
}