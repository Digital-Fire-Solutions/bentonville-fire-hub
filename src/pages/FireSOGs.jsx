import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Flame, Star, Home, Search, HardDrive, WifiOff } from 'lucide-react';
import { motion } from 'framer-motion';
import SectionCard from '../components/protocols/SectionCard';

import FavoriteButton from '../components/protocols/FavoriteButton';
import ProtocolSearchModal from '../components/protocols/ProtocolSearchModal';
import OfflineManager, { OfflineStatusBanner, useOfflineProtocols } from '../components/protocols/OfflineManager';
import OfflineJarvis from '../components/protocols/OfflineJarvis';

const FIRE_SECTIONS = [
  { name: 'Operations', icon: '🚒', color: 'from-orange-600 to-orange-700' },
  { name: 'Safety', icon: '⚠️', color: 'from-yellow-600 to-yellow-700' },
  { name: 'Equipment', icon: '🔧', color: 'from-slate-600 to-slate-700' },
  { name: 'Training', icon: '📖', color: 'from-blue-600 to-blue-700' },
  { name: 'Administration', icon: '📁', color: 'from-indigo-600 to-indigo-700' },
  { name: 'Incident Command', icon: '👨‍🚒', color: 'from-red-600 to-red-700' }
];

export default function FireSOGs() {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [selectedTags, setSelectedTags] = useState([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showOfflineManager, setShowOfflineManager] = useState(false);
  const queryClient = useQueryClient();
  const { isOnline, offlineIndex } = useOfflineProtocols();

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

  const { data: protocols = [] } = useQuery({
    queryKey: ['all-fire-protocols'],
    queryFn: () => base44.entities.Protocol.filter({ type: 'Fire' })
  });

  const favoriteProtocols = preferences?.favorite_protocols || [];
  const favoriteSections = preferences?.favorite_sections || [];

  const updateFavoritesMutation = useMutation({
    mutationFn: async (data) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, data);
      } else {
        return base44.entities.UserPreferences.create(data);
      }
    },
    onSuccess: () => queryClient.invalidateQueries(['user-preferences'])
  });

  const toggleFavorite = (protocolId) => {
    const newFavorites = favoriteProtocols.includes(protocolId)
      ? favoriteProtocols.filter(id => id !== protocolId)
      : [...favoriteProtocols, protocolId];
    updateFavoritesMutation.mutate({ favorite_protocols: newFavorites });
  };

  const toggleSectionFavorite = (sectionName) => {
    const sectionId = `Fire-${sectionName}`;
    const newFavorites = favoriteSections.includes(sectionId)
      ? favoriteSections.filter(id => id !== sectionId)
      : [...favoriteSections, sectionId];
    updateFavoritesMutation.mutate({ favorite_sections: newFavorites });
  };

  const availableTags = [...new Set(protocols.flatMap(p => p.tags || []))];

  const getFilteredResults = () => {
    const query = searchQuery.toLowerCase();
    const protocolMatches = [];
    
    protocols.forEach(protocol => {
      const matchesSearch = !query || 
        protocol.title.toLowerCase().includes(query) ||
        (protocol.description && protocol.description.toLowerCase().includes(query)) ||
        (protocol.tags && protocol.tags.some(tag => tag.toLowerCase().includes(query)));
      
      const matchesTags = selectedTags.length === 0 || 
        (protocol.tags && selectedTags.every(tag => protocol.tags.includes(tag)));
      
      const matchesFavorites = !showFavoritesOnly || favoriteProtocols.includes(protocol.id);

      if (matchesSearch && matchesTags && matchesFavorites) {
        protocolMatches.push(protocol);
      }
    });

    // When showing favorites, include favorite sections
    if (showFavoritesOnly) {
      const favSections = FIRE_SECTIONS.filter(section => 
        favoriteSections.includes(`Fire-${section.name}`)
      );
      return { sections: favSections, protocolMatches };
    }

    const filteredSections = FIRE_SECTIONS.filter(section =>
      section.name.toLowerCase().includes(query)
    );
    
    return { sections: filteredSections, protocolMatches };
  };

  const { sections: filteredSections, protocolMatches } = getFilteredResults();

  const sortedProtocols = [...protocolMatches].sort((a, b) => {
    switch (sortBy) {
      case 'name-asc': return a.title.localeCompare(b.title);
      case 'name-desc': return b.title.localeCompare(a.title);
      case 'date-desc': return new Date(b.updated_date) - new Date(a.updated_date);
      case 'date-asc': return new Date(a.updated_date) - new Date(b.updated_date);
      case 'popular': return (b.view_count || 0) - (a.view_count || 0);
      default: return 0;
    }
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <Link to={createPageUrl('Home')}>
                  <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                    <Home className="w-6 h-6 text-slate-400 hover:text-white" />
                  </button>
                </Link>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-orange-600 rounded-lg flex items-center justify-center">
                  <Flame className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white tracking-tight">Fire SOGs</h1>
                  <p className="text-slate-400 text-sm">Standard Operating Guidelines</p>
                </div>
              </div>
            </div>
            <button
                                onClick={() => setShowOfflineManager(true)}
                                className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 transition-all relative"
                              >
                                <HardDrive className="w-6 h-6 text-slate-300" />
                                {offlineIndex.filter(p => p.type === 'Fire').length > 0 && (
                                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-cyan-500 text-white text-xs rounded-full flex items-center justify-center">
                                    {offlineIndex.filter(p => p.type === 'Fire').length}
                                  </span>
                                )}
                                {!isOnline && (
                                  <WifiOff className="w-3 h-3 text-amber-400 absolute -bottom-1 -right-1" />
                                )}
                              </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <OfflineStatusBanner />
        
        {/* Search bar and favorites filter */}
                      <div className="mb-6 flex items-center gap-3">
                        <button
                          onClick={() => setShowSearchModal(true)}
                          className="flex-1 flex items-center gap-3 px-4 py-3 bg-slate-800/50 border border-slate-600 rounded-xl text-slate-400 hover:border-slate-500 hover:bg-slate-700/50 transition-all cursor-pointer"
                        >
                          <Search className="w-5 h-5" />
                          <span>Search SOGs, keywords, content...</span>
                        </button>
                        <button
                          onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                          className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all ${
                            showFavoritesOnly 
                              ? 'bg-amber-500/20 border-amber-500 text-amber-400' 
                              : 'bg-slate-800/50 border-slate-600 text-slate-400 hover:border-slate-500'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${showFavoritesOnly ? 'fill-amber-400' : ''}`} />
                          <span className="hidden sm:inline">Favorites</span>
                          {favoriteProtocols.length > 0 && <span>({favoriteProtocols.length})</span>}
                        </button>
                      </div>

        {sortedProtocols.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-slate-300 mb-4">
              {showFavoritesOnly ? 'Favorite Protocols' : 'Matching Protocols'}
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedProtocols.map((protocol, index) => (
                <motion.div
                  key={protocol.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Link to={`${createPageUrl('ProtocolSection')}?type=Fire&section=${encodeURIComponent(protocol.section)}`}>
                    <div className="group bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 rounded-xl p-4 transition-all">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-white font-medium truncate">{protocol.title}</h4>
                          <p className="text-slate-400 text-sm">{protocol.section}</p>
                          {protocol.tags?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {protocol.tags.slice(0, 3).map(tag => (
                                <span key={tag} className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded">{tag}</span>
                              ))}
                            </div>
                          )}
                        </div>
                        <FavoriteButton
                          isFavorite={favoriteProtocols.includes(protocol.id)}
                          onToggle={() => toggleFavorite(protocol.id)}
                        />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {filteredSections.length > 0 && (
          <>
            {sortedProtocols.length > 0 && (
              <h3 className="text-lg font-semibold text-slate-300 mb-4">Sections</h3>
            )}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSections.map((section, index) => (
                <SectionCard 
                  key={section.name} 
                  section={section} 
                  type="Fire" 
                  index={index}
                  isFavorite={favoriteSections.includes(`Fire-${section.name}`)}
                  onToggleFavorite={() => toggleSectionFavorite(section.name)}
                />
              ))}
            </div>
          </>
        )}

        {filteredSections.length === 0 && sortedProtocols.length === 0 && (searchQuery || showFavoritesOnly) && (
          <div className="text-center py-16">
            <Star className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              {showFavoritesOnly ? 'No favorites yet' : 'No results found'}
            </h3>
            <p className="text-slate-400">
              {showFavoritesOnly ? 'Star protocols to add them to your favorites' : 'Try a different search term'}
            </p>
          </div>
        )}
      </div>

      <ProtocolSearchModal
        isOpen={showSearchModal}
        onClose={() => setShowSearchModal(false)}
        defaultType="Fire"
      />

      <OfflineManager
        isOpen={showOfflineManager}
        onClose={() => setShowOfflineManager(false)}
      />

      <OfflineJarvis protocolType="Fire" />
    </div>
  );
}