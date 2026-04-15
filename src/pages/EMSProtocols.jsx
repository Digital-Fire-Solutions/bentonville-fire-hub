import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Activity, Star, Search, Calculator } from 'lucide-react';
import { motion } from 'framer-motion';
import SectionCard from '../components/protocols/SectionCard';
import PageHeader from '../components/layout/PageHeader';
import PageContainer from '../components/layout/PageContainer';
import ContentContainer from '../components/layout/ContentContainer';
import GlassCard from '../components/ui/GlassCard';

import FavoriteButton from '../components/protocols/FavoriteButton';
import PediatricWeightModal from '../components/protocols/PediatricWeightModal';
import AdvancedSearchModal from '../components/protocols/AdvancedSearchModal';
import MedicationCalculator from '../components/protocols/MedicationCalculator';
import OfflineJarvis from '../components/protocols/OfflineJarvis';
import OfflineManager, { useOfflineProtocols } from '../components/protocols/OfflineManager';

const DEFAULT_EMS_SECTIONS = [
  { name: 'General Guidelines', icon: '📋', color: 'from-blue-600 to-blue-700',
    subcategories: ['Universal Patient Care', 'Chemical Exposure (HazMat)', 'Chemical Sedation for Violent Patients', 'Pain Management', 'Spinal Restriction', 'Treat in Place Protocol', 'Vascular Access'] },
  { name: 'Respiratory', icon: '🫁', color: 'from-cyan-600 to-cyan-700',
    subcategories: ['Oxygen Administration', 'General Airway Management', 'Advanced Airway Management', 'Pharmacological Assisted Intubation', 'Allergic Reaction', 'Asthma', 'COPD', 'Pulmonary Edema', 'Stridor'] },
  { name: 'Cardiac/Resuscitation', icon: '❤️', color: 'from-red-600 to-red-700',
    subcategories: ['AHA Guidelines', 'Acute Coronary Syndrome', 'Cardio Pulmonary Resuscitation', 'Death/Withholding Resuscitation', 'DNR', 'Termination of Resuscitation', 'Asystole', 'Bradycardia', 'Cardiac Arrest', 'Post Resuscitation', 'PEA', 'Tachycardia', 'V-Fib/V-Tach'] },
  { name: 'Medical/Environmental', icon: '🏥', color: 'from-green-600 to-green-700',
    subcategories: ['Abdominal Pain', 'Altered Level of Consciousness', 'Bites, Stings, and Envenomation', 'Diabetic Emergencies', 'Fever', 'Heat Emergencies', 'Hypertension-Symptomatic', 'Hypotension-Symptomatic', 'Hypothermia', 'Nausea-Vomiting-Diarrhea', 'Near Drowning/Drowning', 'Overdose/Toxic Exposure', 'Seizure', 'Sepsis', 'Stroke/CVA', 'Syncope'] },
  { name: 'Behavioral', icon: '🧠', color: 'from-purple-600 to-purple-700',
    subcategories: ['Chemical Sedation for Violent Patient'] },
  { name: 'Trauma', icon: '🩹', color: 'from-orange-600 to-orange-700',
    subcategories: ['Burns', 'Chest Trauma', 'Trauma Destination', 'GCS', 'Diving Emergencies', 'Crush Syndrome', 'Extremity Trauma', 'Shock-Trauma', 'Taser Removal', 'Trauma', 'Traumatic Brain Injury'] },
  { name: 'Obstetrics', icon: '🤰', color: 'from-pink-600 to-pink-700',
    subcategories: ['Childbirth', '1st & 2nd Trimester Complications', '3rd Trimester Complications', 'Preterm Birth', 'Multiple Babies', 'Prolapsed Cord', 'Shoulder Dystocia', 'Breech', 'Postpartum Care', 'Newborn Resuscitation'] },
  { name: 'Pediatric', icon: '🧸', color: 'from-indigo-600 to-indigo-700',
    subcategories: ['Universal Patient Care-Pediatric', 'Airway Management-Pediatric', 'Allergic Reaction-Pediatric', 'Asthma-Pediatric', 'Asystole/PEA-Pediatric', 'Bradycardia-Pediatric', 'Diabetic Emergencies-Pediatric', 'Multiple Trauma-Pediatric', 'Overdose/Toxic Exposure-Pediatric', 'Seizure-Pediatric', 'Stridor-Pediatric', 'Tachycardia-Pediatric', 'V-Fib/V-Tach-Pediatric'] },
  { name: 'Medications', icon: '💊', color: 'from-emerald-600 to-emerald-700',
    subcategories: ['Introduction', 'Acetaminophen', 'Adenosine', 'Albuterol', 'Amiodarone', 'Aspirin', 'Atropine Sulfate', 'Calcium Chloride', 'Cefazolin (Ancef)', 'Cyanokit Guidelines', 'Dexamethasone (Decadron)', 'Dextrose 10%', 'Diltiazem (Cardizem)', 'Diphenhydramine (Benadryl)', 'Dopamine', 'Epinephrine (Adrenalin)', 'Etomidate (Amidate)', 'Fentanyl', 'Furosemide (Lasix)', 'Glucagon', 'Ipratropium (Atrovent)', 'Ketamine', 'Toradol (Ketorolac)', 'Labetalol', 'Lidocaine', 'Lorazepam (Ativan)', 'Magnesium Sulfate', 'Midazolam (Versed)', 'Morphine', 'Naloxone (Narcan)', 'Nitroglycerin', 'Norepinephrine (Levophed)', 'Ondansetron (Zofran)', 'Racemic Epinephrine', 'Rocuronium Bromide', 'Sodium Bicarbonate 8.4%', 'Succinylcholine', 'Tranexamic Acid (TXA)'] },
  { name: 'Appendices', icon: '📚', color: 'from-amber-600 to-amber-700',
    subcategories: ['Appendices Introduction', 'Universal Precautions', '12 Lead EKG', 'Abdominal Aortic and Junctional Tourniquet', 'APGAR Scoring System', 'Blood Draw', 'Blood Glucose Analysis', 'Capnography and ETCO2', 'Carbon Monoxide Oximetry', 'Chest Decompression', 'CPAP/BiPAP', 'Cricothyrotomy-Needle', 'Cricothyrotomy-Surgical', 'Crime Scene', 'Cyano Kit', 'Emergency Decon', 'Electrical Therapy', 'Dual Sequential Defibrillation', 'GCS', 'Intubation-Nasotracheal', 'Intubation-Orotracheal', 'IO Access', 'IV Access-Existing Central Line', 'IV Access-External Jugular', 'LVAD', 'Mechanical Ventilation', 'Medication Administration', 'MIST Report', 'Pulsara', 'Physician On Scene', 'Pulse Oximetry', 'Push-Dose Vasopressor', 'Restraints', 'Rule of Nines', 'SAM Pelvic Sling', 'BEFAST Stroke Scale', 'Supraglottic Airway', 'Toxicology Syndromes', 'Trauma Alert', 'Trauma Score-Adult', 'Triage'] },
];

export default function EMSProtocols() {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [selectedTags, setSelectedTags] = useState([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showPediatricModal, setShowPediatricModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showMedicationCalc, setShowMedicationCalc] = useState(false);
  const [showOfflineManager, setShowOfflineManager] = useState(false);
  const queryClient = useQueryClient();
  const { offlineIndex, isOnline, downloadAllProtocols } = useOfflineProtocols();
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(null);
  const emsOfflineCount = offlineIndex.filter(p => p.type === 'EMS').length;

  const handleDownloadAll = async () => {
    setIsDownloadingAll(true);
    setDownloadProgress({ downloaded: 0, total: 0 });
    const result = await downloadAllProtocols('EMS', (p) => setDownloadProgress(p));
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
    queryKey: ['all-ems-protocols'],
    queryFn: () => base44.entities.Protocol.filter({ type: 'EMS' }),
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const { data: customSections = [], isLoading: isLoadingSections } = useQuery({
    queryKey: ['sections', 'EMS'],
    queryFn: async () => {
      const sections = await base44.entities.Section.filter({ type: 'EMS' });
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

  const aiAssistantsEnabled = featureToggles.find(t => t.feature_name === 'Protocol Navigator' && t.feature_category === 'general')?.is_enabled !== false;

  // Use custom sections if available, otherwise fall back to defaults
  const EMS_SECTIONS = isLoadingSections ? [] : (customSections.length > 0 ? customSections : DEFAULT_EMS_SECTIONS);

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
    const sectionId = `EMS-${sectionName}`;
    const newFavorites = favoriteSections.includes(sectionId)
      ? favoriteSections.filter(id => id !== sectionId)
      : [...favoriteSections, sectionId];
    updateFavoritesMutation.mutate({ favorite_sections: newFavorites });
  };

  const availableTags = [...new Set(protocols.flatMap(p => p.tags || []))];

  const favoriteSubcategories = preferences?.favorite_subcategories || [];

  const getFilteredResults = () => {
    if (!searchQuery.trim() && selectedTags.length === 0 && !showFavoritesOnly) {
      return { sections: EMS_SECTIONS, subcategoryMatches: [], protocolMatches: [] };
    }
    
    const query = searchQuery.toLowerCase();
    const subcategoryMatches = [];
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

    // When showing favorites, include favorite sections and subcategories
    if (showFavoritesOnly) {
      // Add favorite sections
      const favSections = EMS_SECTIONS.filter(section => 
        favoriteSections.includes(`EMS-${section.name}`)
      );
      
      // Add favorite subcategories
      EMS_SECTIONS.forEach(section => {
        if (section.subcategories) {
          section.subcategories.forEach(sub => {
            if (favoriteSubcategories.includes(`EMS-${section.name}-${sub}`)) {
              subcategoryMatches.push({ subcategory: sub, section: section.name, color: section.color });
            }
          });
        }
      });
      
      return { sections: favSections, subcategoryMatches, protocolMatches };
    }

    const filteredSections = EMS_SECTIONS.filter(section => {
      const sectionMatches = section.name.toLowerCase().includes(query);
      if (section.subcategories) {
        section.subcategories.forEach(sub => {
          if (sub.toLowerCase().includes(query)) {
            subcategoryMatches.push({ subcategory: sub, section: section.name, color: section.color });
          }
        });
      }
      return sectionMatches;
    });
    
    return { sections: filteredSections, subcategoryMatches, protocolMatches };
  };

  const { sections: filteredSections, subcategoryMatches, protocolMatches } = getFilteredResults();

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
        title="EMS Protocols"
        subtitle="Emergency Medical Services"
        icon={Activity}
        iconColor="bg-gradient-to-br from-blue-500 to-blue-700"
        iconGlow="bg-blue-500/40"
        headerBg="linear-gradient(135deg, rgba(2,15,60,0.97) 0%, rgba(5,25,80,0.93) 40%, rgba(15,23,42,0.95) 100%)"
        accentColor="#3b82f6"
        rightContent={
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowPediatricModal(true)}
            className="p-2.5 sm:p-3 rounded-xl transition-all border-2 border-pink-500/50 shadow-lg shadow-pink-500/20"
            style={{
              background: 'linear-gradient(135deg, #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #8b5cf6, #ec4899)',
            }}
          >
            <span className="text-2xl sm:text-3xl">🧸</span>
          </motion.button>
        }
      />

      <ContentContainer>

                {/* Offline Download Banner */}
        {isOnline && emsOfflineCount === 0 && (
          <div className="mb-4 flex items-center gap-3 p-4 bg-cyan-600/10 border border-cyan-500/30 rounded-xl">
            <div className="flex-1">
              <p className="text-cyan-300 font-semibold text-sm">📥 Download All EMS Protocols for Offline Access</p>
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
        {!isOnline && emsOfflineCount === 0 && (
          <div className="mb-4 p-3 bg-amber-600/10 border border-amber-500/30 rounded-xl">
            <p className="text-amber-300 text-sm">⚠️ You're offline and no protocols are cached. Connect to the internet and tap "Download All" to enable offline access.</p>
          </div>
        )}
        {emsOfflineCount > 0 && (
          <div className="mb-4 flex items-center justify-between p-3 bg-green-600/10 border border-green-500/30 rounded-xl">
            <p className="text-green-300 text-sm">✅ {emsOfflineCount} EMS protocols available offline</p>
            <button onClick={() => setShowOfflineManager(true)} className="text-xs text-green-400 underline">Manage</button>
          </div>
        )}
        {downloadProgress && !isDownloadingAll && (
          <div className="mb-4 p-3 bg-green-600/10 border border-green-500/30 rounded-xl">
            <p className="text-green-300 text-sm">✅ Downloaded {downloadProgress.downloaded} protocols successfully!</p>
          </div>
        )}

        {/* Search bar and favorites filter */}
                              <div className="mb-6 flex flex-wrap items-center gap-2 sm:gap-3">
                                <motion.button
                                  whileHover={{ scale: 1.01 }}
                                  whileTap={{ scale: 0.99 }}
                                  onClick={() => setShowSearchModal(true)}
                                  className="flex-1 min-w-[200px] flex items-center gap-3 px-4 py-3 bg-slate-900/40 backdrop-blur-sm border border-white/10 rounded-xl text-slate-400 hover:border-white/20 hover:bg-slate-800/50 transition-all cursor-pointer shadow-lg"
                                >
                                  <Search className="w-5 h-5" />
                                  <span className="hidden sm:inline">Search protocols, keywords, content...</span>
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
                                  onClick={() => setShowMedicationCalc(true)}
                                  className="flex items-center gap-2 px-4 py-3 rounded-xl border bg-gradient-to-br from-blue-600/20 to-cyan-600/20 border-blue-500/30 text-blue-400 hover:border-blue-500/50 transition-all shadow-lg shadow-blue-500/10"
                                >
                                  <Calculator className="w-4 h-4" />
                                  <span className="hidden sm:inline">Med Calc</span>
                                </motion.button>
                              </div>

        {sortedProtocols.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-slate-300 mb-4">
              {showFavoritesOnly ? 'Favorite Protocols' : 'Matching Protocols'}
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedProtocols.map((protocol, index) => (
                <GlassCard key={protocol.id} delay={index * 0.03} padding="p-4">
                  <Link to={`${createPageUrl('ProtocolSection')}?type=EMS&section=${encodeURIComponent(protocol.section)}&subcategory=${encodeURIComponent(protocol.subcategory || '')}`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h4 className="text-white font-medium truncate">{protocol.title}</h4>
                        <p className="text-slate-400 text-sm">{protocol.section}</p>
                        {protocol.tags?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {protocol.tags.slice(0, 3).map(tag => (
                              <span key={tag} className="text-xs bg-slate-700/50 text-slate-300 px-2 py-0.5 rounded-lg">{tag}</span>
                            ))}
                          </div>
                        )}
                      </div>
                      <FavoriteButton
                        isFavorite={favoriteProtocols.includes(protocol.id)}
                        onToggle={() => toggleFavorite(protocol.id)}
                      />
                    </div>
                  </Link>
                </GlassCard>
              ))}
            </div>
          </div>
        )}

        {subcategoryMatches.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-slate-300 mb-4">Matching Subcategories</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subcategoryMatches.map((match, index) => (
                <GlassCard key={`${match.section}-${match.subcategory}`} delay={index * 0.03} padding="p-4">
                  <Link to={`${createPageUrl('ProtocolSection')}?type=EMS&section=${encodeURIComponent(match.section)}&subcategory=${encodeURIComponent(match.subcategory)}`}>
                    <h4 className="text-white font-medium">{match.subcategory}</h4>
                    <p className="text-slate-400 text-sm">{match.section}</p>
                  </Link>
                </GlassCard>
              ))}
            </div>
          </div>
        )}

        {filteredSections.length > 0 && (
          <>
            {(subcategoryMatches.length > 0 || sortedProtocols.length > 0) && (
              <h3 className="text-lg font-semibold text-slate-300 mb-4">Sections</h3>
            )}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSections.map((section, index) => (
                <SectionCard 
                  key={section.name} 
                  section={section} 
                  type="EMS" 
                  index={index}
                  isFavorite={favoriteSections.includes(`EMS-${section.name}`)}
                  onToggleFavorite={() => toggleSectionFavorite(section.name)}
                />
              ))}
            </div>
          </>
        )}

        {filteredSections.length === 0 && subcategoryMatches.length === 0 && sortedProtocols.length === 0 && (searchQuery || showFavoritesOnly) && (
          <GlassCard className="text-center py-16">
            <Star className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              {showFavoritesOnly ? 'No favorites yet' : 'No results found'}
            </h3>
            <p className="text-slate-400">
              {showFavoritesOnly ? 'Star protocols to add them to your favorites' : 'Try a different search term'}
            </p>
          </GlassCard>
        )}
      </ContentContainer>

      <PediatricWeightModal 
        isOpen={showPediatricModal} 
        onClose={() => setShowPediatricModal(false)} 
      />

      <AdvancedSearchModal
        isOpen={showSearchModal}
        onClose={() => setShowSearchModal(false)}
        defaultType="EMS"
      />

      <MedicationCalculator
        isOpen={showMedicationCalc}
        onClose={() => setShowMedicationCalc(false)}
      />

      {aiAssistantsEnabled && <OfflineJarvis protocolType="EMS" />}

      <OfflineManager
        isOpen={showOfflineManager}
        onClose={() => setShowOfflineManager(false)}
        protocolType="EMS"
      />
    </PageContainer>
  );
}