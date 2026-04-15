import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Flame, Star, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import SectionCard from '../components/protocols/SectionCard';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';

import FavoriteButton from '../components/protocols/FavoriteButton';
import ProtocolAssistant from '../components/protocols/ProtocolAssistant';
import AdvancedSearchModal from '../components/protocols/AdvancedSearchModal';
import OfflineManager, { useOfflineProtocols } from '../components/protocols/OfflineManager';

const DEFAULT_FIRE_SECTIONS = [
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
  const { offlineIndex, isOnline, downloadAllProtocols } = useOfflineProtocols();
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(null);
  const fireOfflineCount = offlineIndex.filter(p => p.type === 'Fire').length;

  const handleDownloadAll = async () => {
    setIsDownloadingAll(true);
    setDownloadProgress({ downloaded: 0, total: 0 });
    const result = await downloadAllProtocols('Fire', (p) => setDownloadProgress(p));
    setDownloadProgress(result);
    setIsDownloadingAll(false);
    setTimeout(() => setDownloadProgress(null), 4000);
  };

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
    enabled: !!currentUser?.email,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const { data: protocols = [] } = useQuery({
    queryKey: ['all-fire-protocols'],
    queryFn: () => base44.entities.Protocol.filter({ type: 'Fire' }),
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const handleHazMatClick = () => {
    window.location.href = `${createPageUrl('ProtocolSection')}?type=Fire&section=${encodeURIComponent('HazMat')}`;
  };

  const { data: customSections = [], isLoading: isLoadingSections } = useQuery({
    queryKey: ['sections', 'Fire'],
    queryFn: async () => {
      const sections = await base44.entities.Section.filter({ type: 'Fire' });
      return sections.sort((a, b) => (a.order || 0) - (b.order || 0));
    },
    staleTime: 0,
    refetchOnMount: 'always'
  });

  const { data: featureToggles = [] } = useQuery({
    queryKey: ['feature-toggles'],
    queryFn: () => base44.entities.FeatureToggle.list(),
    initialData: []
  });

  const aiAssistantsEnabled = featureToggles.find(t => t.feature_name === 'AI Assistants' && t.feature_category === 'general')?.is_enabled !== false;

  // Use custom sections if available, otherwise fall back to defaults
  const FIRE_SECTIONS = isLoadingSections ? [] : (customSections.length > 0 ? customSections : DEFAULT_FIRE_SECTIONS);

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
    <>
      <PageContainer>
        <PageHeader
          title="Fire SOGs"
          subtitle="Standard Operating Guidelines"
          icon={Flame}
          iconColor="bg-gradient-to-br from-orange-500 to-red-600"
          iconGlow="bg-orange-500/40"
          headerBg="linear-gradient(135deg, rgba(60,5,2,0.97) 0%, rgba(80,20,5,0.93) 40%, rgba(15,23,42,0.95) 100%)"
          accentColor="#f97316"
          rightContent={
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleHazMatClick}
              className="flex items-center gap-2 px-4 py-2 bg-yellow-600/20 hover:bg-yellow-600/30 border border-yellow-500/40 rounded-xl text-yellow-400 transition-all shadow-lg shadow-yellow-500/10"
            >
              <span className="text-xl">☢️</span>
              <span className="hidden sm:inline font-semibold">HazMat</span>
            </motion.button>
          }
        />

        <ContentContainer>
          {/* Offline Download Banner */}
          {isOnline && fireOfflineCount === 0 && (
            <div className="mb-4 flex items-center gap-3 p-4 bg-cyan-600/10 border border-cyan-500/30 rounded-xl">
              <div className="flex-1">
                <p className="text-cyan-300 font-semibold text-sm">📥 Download All Fire SOGs for Offline Access</p>
                <p className="text-slate-400 text-xs mt-0.5">Save all PDFs locally so they open instantly — no internet required</p>
              </div>
              <button
                onClick={handleDownloadAll}
                disabled={isDownloadingAll}
                className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold rounded-xl text-sm transition-colors flex-shrink-0 disabled:opacity-60"
              >
                {isDownloadingAll ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />{downloadProgress ? `${downloadProgress.downloaded}/${downloadProgress.total || '?'}` : 'Starting...'}</>
                ) : 'Download All'}
              </button>
            </div>
          )}
          {!isOnline && fireOfflineCount === 0 && (
            <div className="mb-4 p-3 bg-amber-600/10 border border-amber-500/30 rounded-xl">
              <p className="text-amber-300 text-sm">⚠️ You're offline and no SOGs are cached. Connect to the internet and tap "Download All" to enable offline access.</p>
            </div>
          )}
          {fireOfflineCount > 0 && (
            <div className="mb-4 flex items-center justify-between p-3 bg-green-600/10 border border-green-500/30 rounded-xl">
              <p className="text-green-300 text-sm">✅ {fireOfflineCount} Fire SOGs available offline</p>
              <button onClick={() => setShowOfflineManager(true)} className="text-xs text-green-400 underline">Manage</button>
            </div>
          )}
          {downloadProgress && !isDownloadingAll && (
            <div className="mb-4 p-3 bg-green-600/10 border border-green-500/30 rounded-xl">
              <p className="text-green-300 text-sm">✅ Downloaded {downloadProgress.downloaded} protocols successfully!</p>
            </div>
          )}

          <div className="mb-6 flex flex-wrap items-center gap-2 sm:gap-3">
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => setShowSearchModal(true)}
              className="flex-1 min-w-[200px] flex items-center gap-3 px-4 py-3 bg-slate-900/40 backdrop-blur-sm border border-white/10 rounded-xl text-slate-400 hover:border-white/20 hover:bg-slate-800/50 transition-all cursor-pointer shadow-lg"
            >
              <Search className="w-5 h-5" />
              <span className="hidden sm:inline">Search SOGs, keywords, content...</span>
              <span className="sm:hidden">Search...</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all shadow-lg ${
                showFavoritesOnly 
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-400 shadow-amber-500/10' 
                  : 'bg-slate-900/40 backdrop-blur-sm border-white/10 text-slate-400 hover:border-white/20'
              }`}
            >
              <Star className={`w-4 h-4 ${showFavoritesOnly ? 'fill-amber-400' : ''}`} />
              <span className="hidden sm:inline">Favorites</span>
              {favoriteProtocols.length > 0 && <span>({favoriteProtocols.length})</span>}
            </motion.button>
          </div>

          {filteredSections.length > 0 && (
            <>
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
            <div className="text-center py-16 bg-slate-900/40 backdrop-blur-xl rounded-2xl border border-white/10">
              <Star className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">
                {showFavoritesOnly ? 'No favorites yet' : 'No results found'}
              </h3>
              <p className="text-slate-400">
                {showFavoritesOnly ? 'Star protocols to add them to your favorites' : 'Try a different search term'}
              </p>
            </div>
          )}
        </ContentContainer>

        <AdvancedSearchModal
          isOpen={showSearchModal}
          onClose={() => setShowSearchModal(false)}
          defaultType="Fire"
        />

        <OfflineManager
          isOpen={showOfflineManager}
          onClose={() => setShowOfflineManager(false)}
          protocolType="Fire"
        />
      </PageContainer>

      {aiAssistantsEnabled && (
        <ProtocolAssistant protocolType="Fire" isFire={true} />
      )}
    </>
  );
}