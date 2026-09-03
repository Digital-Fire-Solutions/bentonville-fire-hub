import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, FileText, MoreVertical, Activity, Flame, Search, X, AlertTriangle, Star, Calculator } from 'lucide-react';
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
import MedicationCalculator from '../components/protocols/MedicationCalculator';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

export default function ProtocolSection() {
  const location = useLocation();
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(location.search);
  const type = urlParams.get('type') || 'EMS';
  const section = urlParams.get('section') || '';
  const subcategory = urlParams.get('subcategory') || '';
  const selectedProtocolId = urlParams.get('protocol');
  const pageNumber = urlParams.get('page');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [selectedTags, setSelectedTags] = useState([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [pdfSearchResults, setPdfSearchResults] = useState([]);
  const [isSearchingPdf, setIsSearchingPdf] = useState(false);
  const [showMedicationCalc, setShowMedicationCalc] = useState(false);
  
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

  const { data: featureToggles = [] } = useQuery({
    queryKey: ['feature-toggles'],
    queryFn: () => base44.entities.FeatureToggle.list(),
    initialData: []
  });

  const aiAssistantsEnabled = featureToggles.find(t => t.feature_name === 'Protocol Navigator' && t.feature_category === 'general')?.is_enabled !== false;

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
      const query = { type, section };
      if (subcategory) query.subcategory = subcategory;
      return base44.entities.Protocol.filter(query);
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
      default: return 0;
    }
  });

  const backUrl = subcategory 
    ? `${createPageUrl('SectionSubcategories')}?type=${type}&section=${encodeURIComponent(section)}`
    : (type === 'EMS' ? createPageUrl('EMSProtocols') : createPageUrl('FireSOGs'));
  const typeColor = type === 'EMS' ? 'red' : 'orange';
  const isMedicationsSection = section === 'Medications';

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
                <button className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-800/50 hover:bg-white/5 border border-white/10 hover:border-white/20 transition-all">
                  <MoreVertical className="w-4 h-4 text-slate-400" />
                </button>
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
        {/* Search bar and favorites filter */}
        <div className="mb-6 flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isHazMat ? "Search HazMat protocols, keywords, UN numbers..." : "Search protocols, keywords, content..."}
              className="w-full pl-12 pr-10 py-3 bg-slate-900/40 backdrop-blur-sm border-white/10 text-white placeholder:text-slate-400 hover:border-white/20 focus:border-white/30 rounded-xl shadow-lg"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-700/50 rounded-lg transition-colors"
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            )}
          </div>
          {isMedicationsSection ? (
            <button
              onClick={() => setShowMedicationCalc(true)}
              className="flex items-center gap-2 px-4 py-3 rounded-xl border bg-gradient-to-br from-blue-600 to-cyan-600 border-blue-400/50 text-white hover:from-blue-500 hover:to-cyan-500 transition-all shadow-lg shadow-blue-500/20 hover:shadow-blue-500/30"
            >
              <Calculator className="w-4 h-4" />
              <span className="hidden sm:inline">Calculator</span>
            </button>
          ) : (
            <button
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
            </button>
          )}
        </div>

        {/* HazMat ERG PDF Search - Real-time search through 2024 ERG */}
        {isHazMat && searchQuery && (
          <GlassCard className="mb-6 border-l-4 border-yellow-500">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 text-yellow-400">
                  <span className="text-2xl">☢️</span>
                  <span className="font-semibold">2024 ERG Search Results</span>
                </div>
                {isSearchingPdf && (
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <div className="w-4 h-4 border-2 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin" />
                    <span>Searching...</span>
                  </div>
                )}
              </div>
              
              {!isSearchingPdf && pdfSearchResults.length > 0 && (
                <>
                  <p className="text-sm text-yellow-300/80">
                    Found {pdfSearchResults.length} page{pdfSearchResults.length !== 1 ? 's' : ''} in Emergency Response Guidebook matching "{searchQuery}"
                  </p>
                  <div className="grid gap-2 max-h-96 overflow-y-auto pr-2">
                    {pdfSearchResults.map((result, idx) => (
                      <div
                        key={idx}
                        onClick={() => {
                          const url = `${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory || '')}&protocol=${result.protocol_id}&page=${result.page_number}`;
                          window.location.href = url;
                        }}
                        className="bg-slate-900/60 backdrop-blur-sm border border-yellow-600/30 rounded-lg p-4 hover:border-yellow-500/60 hover:bg-slate-900/80 hover:shadow-lg hover:shadow-yellow-500/10 transition-all cursor-pointer group"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <FileText className="w-4 h-4 text-yellow-400" />
                              <span className="text-yellow-400 font-bold text-lg">Page {result.page_number}</span>
                              <span className="text-slate-500">•</span>
                              <span className="text-slate-400 text-sm truncate">{result.protocol_title}</span>
                            </div>
                            <p className="text-sm text-slate-300 line-clamp-3 leading-relaxed">
                              {result.snippet.split('**').map((part, i) => 
                                i % 2 === 1 ? <mark key={i} className="bg-yellow-400/30 text-yellow-200 px-1 rounded">{part}</mark> : part
                              )}
                            </p>
                            {result.keywords.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-3">
                                {result.keywords.slice(0, 5).map((kw, i) => (
                                  <span key={i} className="text-xs px-2 py-1 bg-yellow-900/40 text-yellow-300 rounded-md border border-yellow-700/30 font-medium">
                                    {kw}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex-shrink-0">
                            <div className="p-2 bg-yellow-500/10 rounded-lg group-hover:bg-yellow-500/20 transition-colors">
                              <AlertTriangle className="w-5 h-5 text-yellow-400" />
                            </div>
                          </div>
                        </div>
                        </div>
                    ))}
                  </div>
                </>
              )}
              
              {!isSearchingPdf && pdfSearchResults.length === 0 && (
                <div className="text-center py-6">
                  <AlertTriangle className="w-12 h-12 text-yellow-600/40 mx-auto mb-3" />
                  <p className="text-slate-400 text-sm">No pages found in ERG for "{searchQuery}"</p>
                  <p className="text-slate-500 text-xs mt-1">Try different keywords like UN numbers, chemical names, or guide numbers</p>
                </div>
              )}
            </div>
          </GlassCard>
        )}

        {(sortedProtocols.length === 1 && !searchQuery && selectedTags.length === 0 && !showFavoritesOnly) || selectedProtocolId ? (
          <>
          {protocols.length > 1 && (
            <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
              {protocols.map(p => {
                const active = p.id === (selectedProtocolId || sortedProtocols[0]?.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => navigate(`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory || '')}&protocol=${p.id}`)}
                    className={`px-4 py-2 rounded-lg whitespace-nowrap text-sm font-medium transition-all ${active ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'bg-slate-800/60 text-slate-300 hover:bg-slate-700 border border-slate-700/50'}`}
                  >
                    {p.title}
                  </button>
                );
              })}
            </div>
          )}
          {selectedProtocolId ? (
            protocols.find(p => p.id === selectedProtocolId) ? (
              <PDFViewer 
                key={selectedProtocolId}
                protocol={protocols.find(p => p.id === selectedProtocolId)} 
                onDelete={() => deleteProtocolMutation.mutate(selectedProtocolId)}
                isAdmin={isAdmin}
                initialPage={pageNumber ? parseInt(pageNumber) : undefined}
              />
            ) : (
              <GlassCard className="text-center py-16">
                <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-white mb-2">Protocol not found</h3>
                <p className="text-slate-400">The requested protocol could not be found.</p>
              </GlassCard>
            )
          ) : (
            <PDFViewer 
              key={sortedProtocols[0]?.id}
              protocol={sortedProtocols[0]} 
              onDelete={() => deleteProtocolMutation.mutate(sortedProtocols[0]?.id)}
              isAdmin={isAdmin}
              initialPage={pageNumber ? parseInt(pageNumber) : undefined}
            />
          )}
          </>
          ) : sortedProtocols.length === 0 ? (
          <GlassCard className="text-center py-16">
            <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No protocols found</h3>
            <p className="text-slate-400 mb-6">
              {searchQuery ? 'Try a different search term' : 'Upload your first protocol to get started'}
            </p>
            {!searchQuery && isAdmin && (
              <Button
                onClick={() => setShowUploadModal(true)}
                size="sm"
                className="bg-gradient-to-r from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/25"
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload
              </Button>
            )}
          </GlassCard>
          ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedProtocols.map((protocol) => (
              <ProtocolCard
                key={protocol.id}
                protocol={protocol}
                onDelete={() => deleteProtocolMutation.mutate(protocol.id)}
                typeColor={typeColor}
                isAdmin={isAdmin}
                onClick={() => navigate(`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory || '')}&protocol=${protocol.id}`)}
              />
            ))}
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
      {isHazMat && aiAssistantsEnabled && <ProtocolAssistant protocolType="Fire" isHazMat={true} />}
      
      {/* Medication Calculator */}
      <MedicationCalculator
        isOpen={showMedicationCalc}
        onClose={() => setShowMedicationCalc(false)}
      />
    </PageContainer>
  );
}