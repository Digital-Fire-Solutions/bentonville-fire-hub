import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Activity, Star, Home, Baby, Search, HardDrive, WifiOff } from 'lucide-react';
import { motion } from 'framer-motion';
import SectionCard from '../components/protocols/SectionCard';

import FavoriteButton from '../components/protocols/FavoriteButton';
import PediatricWeightModal from '../components/protocols/PediatricWeightModal';
import ProtocolSearchModal from '../components/protocols/ProtocolSearchModal';
import OfflineManager, { OfflineStatusBanner, useOfflineProtocols } from '../components/protocols/OfflineManager';
import OfflineJarvis from '../components/protocols/OfflineJarvis';

const EMS_SECTIONS = [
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
    queryKey: ['all-ems-protocols'],
    queryFn: () => base44.entities.Protocol.filter({ type: 'EMS' })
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
                <div className="w-12 h-12 bg-red-600 rounded-lg flex items-center justify-center">
                  <Activity className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white tracking-tight">EMS Protocols</h1>
                  <p className="text-slate-400 text-sm">Emergency Medical Services</p>
                </div>
              </div>
            </div>
            <button
                                onClick={() => setShowPediatricModal(true)}
                                className="p-3 rounded-xl transition-all hover:scale-105 border-2 border-pink-500 shadow-lg shadow-pink-500/30"
                                style={{
                                  background: 'linear-gradient(135deg, #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #8b5cf6, #ec4899)',
                                }}
                              >
                                <span className="text-3xl">🧸</span>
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
                                  <span>Search protocols, keywords, content...</span>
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
                                <button
                                  onClick={() => setShowOfflineManager(true)}
                                  className="flex items-center gap-2 px-4 py-3 rounded-xl border bg-slate-800/50 border-slate-600 text-slate-400 hover:border-slate-500 transition-all relative"
                                >
                                  <HardDrive className="w-4 h-4" />
                                  <span className="hidden sm:inline">Offline</span>
                                  {offlineIndex.filter(p => p.type === 'EMS').length > 0 && (
                                    <span className="bg-cyan-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                                      {offlineIndex.filter(p => p.type === 'EMS').length}
                                    </span>
                                  )}
                                  {!isOnline && (
                                    <WifiOff className="w-3 h-3 text-amber-400" />
                                  )}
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
                  <Link to={`${createPageUrl('ProtocolSection')}?type=EMS&section=${encodeURIComponent(protocol.section)}&subcategory=${encodeURIComponent(protocol.subcategory || '')}`}>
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

        {subcategoryMatches.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-slate-300 mb-4">Matching Subcategories</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subcategoryMatches.map((match, index) => (
                <motion.div
                  key={`${match.section}-${match.subcategory}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Link to={`${createPageUrl('ProtocolSection')}?type=EMS&section=${encodeURIComponent(match.section)}&subcategory=${encodeURIComponent(match.subcategory)}`}>
                    <div className="group bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 rounded-xl p-4 transition-all">
                      <h4 className="text-white font-medium">{match.subcategory}</h4>
                      <p className="text-slate-400 text-sm">{match.section}</p>
                    </div>
                  </Link>
                </motion.div>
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

      <PediatricWeightModal 
                isOpen={showPediatricModal} 
                onClose={() => setShowPediatricModal(false)} 
              />

              <ProtocolSearchModal
                        isOpen={showSearchModal}
                        onClose={() => setShowSearchModal(false)}
                        defaultType="EMS"
                      />

                      <OfflineManager
                        isOpen={showOfflineManager}
                        onClose={() => setShowOfflineManager(false)}
                        protocolType="EMS"
                      />

                      <OfflineJarvis protocolType="EMS" />
                    </div>
                  );
                }