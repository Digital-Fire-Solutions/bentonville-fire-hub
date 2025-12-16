import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, FileText, MoreVertical, Activity, Flame, Search, X, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import UploadProtocolModal from '../components/protocols/UploadProtocolModal';
import ProtocolCard from '../components/protocols/ProtocolCard';
import PDFViewer from '../components/protocols/PDFViewer';
import ProtocolSearchFilter from '../components/protocols/ProtocolSearchFilter';
import FavoriteButton from '../components/protocols/FavoriteButton';
import ProtocolAssistant from '../components/protocols/ProtocolAssistant';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

export default function ProtocolSection() {
  const location = useLocation();
  const urlParams = new URLSearchParams(location.search);
  const type = urlParams.get('type') || 'EMS';
  const section = urlParams.get('section') || '';
  const subcategory = urlParams.get('subcategory') || '';
  
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [selectedTags, setSelectedTags] = useState([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [pdfSearchResults, setPdfSearchResults] = useState([]);
  const [isSearchingPdf, setIsSearchingPdf] = useState(false);
  
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const isAdmin = currentUser?.role === 'admin';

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

  const toggleFavorite = (protocolId) => {
    const newFavorites = favoriteProtocols.includes(protocolId)
      ? favoriteProtocols.filter(id => id !== protocolId)
      : [...favoriteProtocols, protocolId];
    updateFavoritesMutation.mutate(newFavorites);
  };

  const { data: protocols = [], isLoading } = useQuery({
    queryKey: ['protocols', type, section, subcategory],
    queryFn: async () => {
      const allProtocols = await base44.entities.Protocol.list();
      return allProtocols.filter(p => {
        const matchesType = p.type === type;
        const matchesSection = p.section === section;
        const matchesSubcategory = subcategory ? p.subcategory === subcategory : true;
        return matchesType && matchesSection && matchesSubcategory;
      });
    }
  });

  const deleteProtocolMutation = useMutation({
    mutationFn: (id) => base44.entities.Protocol.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['protocols', type, section]);
    }
  });

  const availableTags = [...new Set(protocols.flatMap(p => p.tags || []))];

  const isHazMat = section === 'HazMat';

  // Search PDF pages for HazMat
  useEffect(() => {
    const searchPdfPages = async () => {
      if (!isHazMat || !searchQuery.trim()) {
        setPdfSearchResults([]);
        return;
      }

      setIsSearchingPdf(true);
      try {
        const response = await base44.functions.invoke('searchPdfPages', {
          query: searchQuery,
          section: section
        });
        setPdfSearchResults(response.data.results || []);
      } catch (error) {
        console.error('Error searching PDF pages:', error);
        setPdfSearchResults([]);
      } finally {
        setIsSearchingPdf(false);
      }
    };

    const timeoutId = setTimeout(searchPdfPages, 500);
    return () => clearTimeout(timeoutId);
  }, [searchQuery, isHazMat, section]);

  // HazMat-specific keywords for enhanced search
  const hazmatKeywords = [
    'placard', 'un number', 'na number', 'guide number', 'erg', 'emergency response',
    'isolation', 'evacuation', 'protective action', 'distance', 'spill', 'leak',
    'chemical', 'hazmat', 'hazardous material', 'toxic', 'flammable', 'corrosive',
    'explosive', 'oxidizer', 'poison', 'radioactive', 'infectious', 'inhalation',
    'decontamination', 'decon', 'ppe', 'protective equipment', 'containment',
    'absorption', 'neutralization', 'vapor', 'gas', 'liquid', 'solid',
    'initial isolation zone', 'protective action distance', 'downwind', 'upwind'
  ];

  const filteredProtocols = protocols.filter(p => {
    const query = searchQuery.toLowerCase();
    
    // Enhanced HazMat search
    if (isHazMat && query) {
      const titleMatch = p.title.toLowerCase().includes(query);
      const descMatch = p.description && p.description.toLowerCase().includes(query);
      const tagsMatch = p.tags && p.tags.some(tag => tag.toLowerCase().includes(query));
      
      // Check HazMat-specific keywords
      const keywordMatch = hazmatKeywords.some(keyword => 
        keyword.toLowerCase().includes(query) || query.includes(keyword.toLowerCase())
      );
      
      const matchesSearch = titleMatch || descMatch || tagsMatch || keywordMatch;
      const matchesTags = selectedTags.length === 0 || 
        (p.tags && selectedTags.every(tag => p.tags.includes(tag)));
      const matchesFavorites = !showFavoritesOnly || favoriteProtocols.includes(p.id);
      
      return matchesSearch && matchesTags && matchesFavorites;
    }
    
    // Standard search for non-HazMat
    const matchesSearch = !query || 
      p.title.toLowerCase().includes(query) ||
      (p.description && p.description.toLowerCase().includes(query)) ||
      (p.tags && p.tags.some(tag => tag.toLowerCase().includes(query)));
    
    const matchesTags = selectedTags.length === 0 || 
      (p.tags && selectedTags.every(tag => p.tags.includes(tag)));
    
    const matchesFavorites = !showFavoritesOnly || favoriteProtocols.includes(p.id);

    return matchesSearch && matchesTags && matchesFavorites;
  });

  const sortedProtocols = [...filteredProtocols].sort((a, b) => {
    switch (sortBy) {
      case 'name-asc': return a.title.localeCompare(b.title);
      case 'name-desc': return b.title.localeCompare(a.title);
      case 'date-desc': return new Date(b.updated_date) - new Date(a.updated_date);
      case 'date-asc': return new Date(a.updated_date) - new Date(b.updated_date);
      case 'popular': return (b.view_count || 0) - (a.view_count || 0);
      default: return 0;
    }
  });

  const backUrl = subcategory 
    ? `${createPageUrl('SectionSubcategories')}?type=${type}&section=${encodeURIComponent(section)}`
    : (type === 'EMS' ? createPageUrl('EMSProtocols') : createPageUrl('FireSOGs'));
  const typeColor = type === 'EMS' ? 'red' : 'orange';

  return (
    <PageContainer>
      <PageHeader
        title={subcategory || section}
        subtitle={subcategory ? `${section} • ${type}` : `${type} Protocols`}
        icon={isHazMat ? () => <span className="text-3xl">☢️</span> : (type === 'EMS' ? Activity : Flame)}
        iconColor={isHazMat ? 'bg-gradient-to-br from-yellow-500 to-yellow-600' : (type === 'EMS' ? 'bg-gradient-to-br from-blue-500 to-blue-700' : 'bg-gradient-to-br from-orange-500 to-red-600')}
        iconGlow={isHazMat ? 'bg-yellow-500/40' : (type === 'EMS' ? 'bg-blue-500/40' : 'bg-orange-500/40')}
        showBack={true}
        backUrl={backUrl}
        rightContent={
          isAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-800/50 hover:bg-white/5 border border-white/10 hover:border-white/20 transition-all"
                >
                  <MoreVertical className="w-4 h-4 text-slate-400" />
                </motion.button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700">
                <DropdownMenuItem 
                  onClick={() => setShowUploadModal(true)}
                  className="text-white hover:bg-slate-700 cursor-pointer"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Protocol
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />

      <ContentContainer>
        {isHazMat && (
          <div className="mb-6 space-y-3">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-yellow-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search HazMat protocols (UN/NA numbers, guide numbers, chemical names, placards...)"
                className="pl-12 pr-4 bg-slate-900/60 backdrop-blur-sm border-yellow-600/30 text-white placeholder:text-slate-400 focus:border-yellow-500/50 h-14 text-base rounded-xl shadow-lg shadow-yellow-900/20"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 p-1 hover:bg-slate-700 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              )}
            </div>
            {searchQuery && (
              <div className="space-y-2">
                <p className="text-sm text-yellow-400/80 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  {isSearchingPdf ? 'Searching PDF content...' : `Found ${filteredProtocols.length} protocol${filteredProtocols.length !== 1 ? 's' : ''} and ${pdfSearchResults.length} page${pdfSearchResults.length !== 1 ? 's' : ''} matching "${searchQuery}"`}
                </p>
                
                {/* PDF Search Results */}
                {pdfSearchResults.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <h4 className="text-sm font-semibold text-yellow-300">Pages in ERG:</h4>
                    <div className="grid gap-2 max-h-64 overflow-y-auto">
                      {pdfSearchResults.map((result, idx) => (
                        <motion.a
                          key={idx}
                          href={`${result.protocol_file_url}#page=${result.page_number}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          className="bg-slate-800/60 backdrop-blur-sm border border-yellow-600/30 rounded-lg p-3 hover:border-yellow-500/50 hover:bg-slate-800/80 transition-all cursor-pointer group"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-yellow-400 font-semibold">Page {result.page_number}</span>
                                <span className="text-slate-500">•</span>
                                <span className="text-slate-400 text-xs truncate">{result.protocol_title}</span>
                              </div>
                              <p className="text-sm text-slate-300 line-clamp-2">{result.snippet}</p>
                              {result.keywords.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {result.keywords.slice(0, 4).map((kw, i) => (
                                    <span key={i} className="text-xs px-2 py-0.5 bg-yellow-900/30 text-yellow-300 rounded">
                                      {kw}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <FileText className="w-5 h-5 text-yellow-400 opacity-50 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                          </div>
                        </motion.a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        
        {!isHazMat && protocols.length > 1 && (
          <ProtocolSearchFilter
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            sortBy={sortBy}
            setSortBy={setSortBy}
            selectedTags={selectedTags}
            setSelectedTags={setSelectedTags}
            availableTags={availableTags}
            showFavoritesOnly={showFavoritesOnly}
            setShowFavoritesOnly={setShowFavoritesOnly}
            favoritesCount={favoriteProtocols.filter(id => protocols.some(p => p.id === id)).length}
          />
        )}

        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="bg-slate-800/50 rounded-xl h-48"></div>
              </div>
            ))}
          </div>
        ) : sortedProtocols.length === 1 && !searchQuery && selectedTags.length === 0 && !showFavoritesOnly ? (
          <PDFViewer 
            key={sortedProtocols[0].id}
            protocol={sortedProtocols[0]} 
            onDelete={() => deleteProtocolMutation.mutate(sortedProtocols[0].id)}
            isAdmin={isAdmin}
          />
          ) : sortedProtocols.length === 0 ? (
          <GlassCard className="text-center py-16">
            <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No protocols found</h3>
            <p className="text-slate-400 mb-6">
              {searchQuery ? 'Try a different search term' : 'Upload your first protocol to get started'}
            </p>
            {!searchQuery && isAdmin && (
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button
                  onClick={() => setShowUploadModal(true)}
                  size="sm"
                  className="bg-gradient-to-r from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/25"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Upload
                </Button>
              </motion.div>
            )}
          </GlassCard>
          ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {sortedProtocols.map((protocol, index) => (
                <ProtocolCard
                  key={protocol.id}
                  protocol={protocol}
                  index={index}
                  onDelete={() => deleteProtocolMutation.mutate(protocol.id)}
                  typeColor={typeColor}
                  isAdmin={isAdmin}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </ContentContainer>

      {/* Upload Modal */}
      <UploadProtocolModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        type={type}
        section={section}
        subcategory={subcategory}
        typeColor={typeColor}
      />
      
      {/* Captain Cold for HazMat */}
      {isHazMat && <ProtocolAssistant protocolType="Fire" isHazMat={true} />}
    </PageContainer>
  );
}