import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Flame, Star, Search, HardDrive, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import SectionCard from '../components/protocols/SectionCard';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';

import FavoriteButton from '../components/protocols/FavoriteButton';
import AdvancedSearchModal from '../components/protocols/AdvancedSearchModal';
import OfflineManager, { OfflineStatusBanner, useOfflineProtocols } from '../components/protocols/OfflineManager';
import OfflineJarvis from '../components/protocols/OfflineJarvis';
import PDFViewer from '../components/protocols/PDFViewer';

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
  const [selectedHazMatPDF, setSelectedHazMatPDF] = useState(null);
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

  const { data: hazMatProtocols = [] } = useQuery({
    queryKey: ['hazmat-protocols'],
    queryFn: () => base44.entities.Protocol.filter({ type: 'Fire', section: 'HazMat' })
  });

  const handleHazMatClick = () => {
    if (hazMatProtocols.length > 0) {
      setSelectedHazMatPDF(hazMatProtocols[0]);
    } else {
      // If no HazMat protocols yet, go to HazMat section
      window.location.href = createPageUrl('ProtocolSection') + '?type=Fire&section=HazMat';
    }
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
    <PageContainer>
      <PageHeader
        title="Fire SOGs"
        subtitle="Standard Operating Guidelines"
        icon={Flame}
        iconColor="bg-gradient-to-br from-orange-500 to-red-600"
        iconGlow="bg-orange-500/40"
        rightContent={
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleHazMatClick}
            disabled={hazMatProtocols.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-yellow-600/20 hover:bg-yellow-600/30 border border-yellow-500/40 rounded-xl text-yellow-400 transition-all shadow-lg shadow-yellow-500/10 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="text-xl">☢️</span>
            <span className="hidden sm:inline font-semibold">HazMat</span>
          </motion.button>
        }
      />

      <ContentContainer>
        {/* Search bar and favorites filter */}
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
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowOfflineManager(true)}
            className="flex items-center gap-2 px-4 py-3 rounded-xl border bg-slate-900/40 backdrop-blur-sm border-white/10 text-slate-400 hover:border-white/20 transition-all shadow-lg"
          >
            <HardDrive className={`w-4 h-4 ${isOnline ? 'text-emerald-400' : 'text-red-400'}`} />
            <span className="hidden sm:inline">Offline</span>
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

      <OfflineJarvis protocolType="Fire" />

      <Dialog open={!!selectedHazMatPDF} onOpenChange={() => setSelectedHazMatPDF(null)}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-7xl h-[90vh] !p-0">
          <button
            onClick={() => setSelectedHazMatPDF(null)}
            className="absolute top-4 right-4 z-50 p-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          {selectedHazMatPDF && (
            <div className="p-6 h-full overflow-y-auto">
              <PDFViewer
                protocol={selectedHazMatPDF}
                isAdmin={currentUser?.role === 'admin'}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}