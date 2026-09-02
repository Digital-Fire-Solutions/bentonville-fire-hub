import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { 
  Search, X, Loader2, FileText, Tag, BookOpen, Activity, Flame, 
  Filter, Clock, ChevronDown, Stethoscope, Heart, Syringe, 
  Thermometer, AlertTriangle, Wrench, WifiOff, Star
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { debounce } from 'lodash';
import { format } from 'date-fns';
import { useOfflineProtocols } from './OfflineManager';

// Common medical terms mapping for symptom/condition search
const MEDICAL_SYNONYMS = {
  // Cardiac
  'heart attack': ['stemi', 'nstemi', 'myocardial infarction', 'mi', 'cardiac', 'chest pain', 'acs'],
  'chest pain': ['cardiac', 'angina', 'acs', 'stemi', 'heart'],
  'cardiac arrest': ['code', 'vfib', 'vtach', 'asystole', 'pea', 'cpr', 'resuscitation'],
  'arrhythmia': ['afib', 'atrial fibrillation', 'bradycardia', 'tachycardia', 'svt', 'rhythm'],
  
  // Respiratory
  'difficulty breathing': ['dyspnea', 'respiratory', 'sob', 'shortness of breath', 'breathing', 'airway'],
  'asthma': ['bronchospasm', 'wheezing', 'respiratory', 'albuterol'],
  'copd': ['emphysema', 'chronic bronchitis', 'respiratory'],
  
  // Trauma
  'bleeding': ['hemorrhage', 'blood loss', 'trauma', 'laceration', 'wound'],
  'fracture': ['broken bone', 'orthopedic', 'splint', 'immobilization'],
  'head injury': ['tbi', 'traumatic brain', 'concussion', 'skull', 'neuro'],
  'burn': ['thermal', 'chemical burn', 'scald', 'fire injury'],
  
  // Medical
  'diabetic': ['hypoglycemia', 'hyperglycemia', 'dka', 'blood sugar', 'glucose', 'insulin'],
  'stroke': ['cva', 'tpa', 'cerebrovascular', 'neuro', 'facial droop', 'slurred speech'],
  'seizure': ['convulsion', 'epilepsy', 'status epilepticus', 'neuro'],
  'allergic reaction': ['anaphylaxis', 'epipen', 'epinephrine', 'allergy', 'hives'],
  'overdose': ['poisoning', 'toxicology', 'narcan', 'naloxone', 'drugs'],
  'sepsis': ['infection', 'fever', 'shock', 'septic'],
  
  // Pediatric
  'pediatric': ['child', 'infant', 'baby', 'newborn', 'neonate', 'peds'],
  'childbirth': ['delivery', 'labor', 'obstetric', 'ob', 'pregnancy', 'birth'],
  
  // Equipment
  'intubation': ['airway', 'ett', 'endotracheal', 'laryngoscope', 'tube'],
  'iv': ['intravenous', 'access', 'line', 'catheter', 'fluids'],
  'monitor': ['ecg', 'ekg', 'cardiac monitor', 'vitals', 'pulse ox'],
  'defibrillator': ['aed', 'defib', 'shock', 'cardioversion']
};

// Expand search query with synonyms
function expandSearchTerms(query) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const expandedTerms = new Set(terms);
  
  // Check each synonym group
  for (const [key, synonyms] of Object.entries(MEDICAL_SYNONYMS)) {
    const keyTerms = key.split(' ');
    const queryLower = query.toLowerCase();
    
    // If query matches key or any synonym, add all related terms
    if (queryLower.includes(key) || synonyms.some(s => queryLower.includes(s))) {
      keyTerms.forEach(t => expandedTerms.add(t));
      synonyms.forEach(s => s.split(' ').forEach(t => expandedTerms.add(t)));
    }
  }
  
  return Array.from(expandedTerms);
}

export default function AdvancedSearchModal({ isOpen, onClose, defaultType = 'all' }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchType, setSearchType] = useState(defaultType);
  const [hasSearched, setHasSearched] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [dateFilter, setDateFilter] = useState('all');
  const [searchCategory, setSearchCategory] = useState('all');
  const requestIdRef = useRef(0);
  
  const { isOnline, offlineProtocols, offlineIndex } = useOfflineProtocols();

  // Offline search function
  const searchOffline = useCallback((searchQuery, type) => {
    if (!searchQuery || searchQuery.trim().length < 2) return [];
    
    const expandedTerms = expandSearchTerms(searchQuery);
    const offlineResults = [];
    
    Object.values(offlineProtocols).forEach(protocol => {
      if (type && type !== 'all' && protocol.type !== type) return;
      
      let score = 0;
      const matches = [];
      
      // Search title
      const titleLower = (protocol.title || '').toLowerCase();
      expandedTerms.forEach(term => {
        if (titleLower.includes(term)) {
          score += 10;
          if (!matches.some(m => m.type === 'title')) {
            matches.push({
              type: 'title',
              highlight: highlightMatch(protocol.title, term)
            });
          }
        }
      });
      
      // Search section/subcategory
      const sectionLower = (protocol.section || '').toLowerCase();
      const subcatLower = (protocol.subcategory || '').toLowerCase();
      expandedTerms.forEach(term => {
        if (sectionLower.includes(term)) score += 5;
        if (subcatLower.includes(term)) score += 5;
      });
      
      // Search indexed content if available
      if (protocol.indexData) {
        const keywords = protocol.indexData.keywords || [];
        keywords.forEach(keyword => {
          const keywordLower = keyword.toLowerCase();
          expandedTerms.forEach(term => {
            if (keywordLower.includes(term)) {
              score += 3;
              if (matches.filter(m => m.type === 'keyword').length < 2) {
                matches.push({
                  type: 'keyword',
                  highlight: highlightMatch(keyword, term)
                });
              }
            }
          });
        });
        
        const contentText = (protocol.indexData.content_text || '').toLowerCase();
        expandedTerms.forEach(term => {
          if (contentText.includes(term)) {
            score += 1;
            if (matches.filter(m => m.type === 'content').length < 2) {
              matches.push({
                type: 'content',
                highlight: highlightMatch(
                  truncateAroundMatch(protocol.indexData.content_text, term, 120),
                  term
                )
              });
            }
          }
        });
      }
      
      if (score > 0) {
        offlineResults.push({
          protocol_id: protocol.id,
          protocol_title: protocol.title,
          protocol_type: protocol.type,
          section: protocol.section,
          subcategory: protocol.subcategory,
          updated_date: protocol.updated_date,
          score,
          matches,
          isOffline: true
        });
      }
    });
    
    return offlineResults.sort((a, b) => b.score - a.score);
  }, [offlineProtocols]);

  // Online search function
  const searchOnline = useCallback(async (searchQuery, type) => {
    const expandedTerms = expandSearchTerms(searchQuery);
    
    const response = await base44.functions.invoke('searchProtocols', {
      query: searchQuery,
      expandedTerms,
      type: type === 'all' ? null : type
    });
    
    if (response.data.success) {
      return response.data.results;
    }
    return [];
  }, []);

  const performSearch = useCallback(
    debounce(async (searchQuery, type) => {
      if (!searchQuery || searchQuery.trim().length < 2) {
        setResults([]);
        setHasSearched(false);
        return;
      }

      const reqId = ++requestIdRef.current;
      setIsSearching(true);
      setHasSearched(true);

      try {
        let searchResults = [];
        
        if (isOnline) {
          searchResults = await searchOnline(searchQuery, type);
        } else {
          searchResults = searchOffline(searchQuery, type);
        }

        // Drop stale responses so a slow earlier request can't overwrite a newer one.
        if (reqId !== requestIdRef.current) return;
        
        // Apply date filter
        if (dateFilter !== 'all') {
          const now = new Date();
          const cutoff = new Date();
          if (dateFilter === 'week') cutoff.setDate(now.getDate() - 7);
          else if (dateFilter === 'month') cutoff.setMonth(now.getMonth() - 1);
          else if (dateFilter === 'year') cutoff.setFullYear(now.getFullYear() - 1);
          
          searchResults = searchResults.filter(r => 
            r.updated_date && new Date(r.updated_date) >= cutoff
          );
        }
        
        // Apply sort
        if (sortBy === 'date') {
          searchResults.sort((a, b) => 
            new Date(b.updated_date || 0) - new Date(a.updated_date || 0)
          );
        } else if (sortBy === 'alpha') {
          searchResults.sort((a, b) => 
            (a.protocol_title || '').localeCompare(b.protocol_title || '')
          );
        }
        // relevance is default (already sorted by score)
        
        setResults(searchResults);
      } catch (error) {
        console.error('Search error:', error);
        if (reqId !== requestIdRef.current) return;
        // Fall back to offline search on error
        const offlineResults = searchOffline(searchQuery, type);
        setResults(offlineResults);
      } finally {
        if (reqId === requestIdRef.current) setIsSearching(false);
      }
    }, 250),
    [isOnline, searchOnline, searchOffline, dateFilter, sortBy]
  );

  useEffect(() => {
    performSearch(query, searchType);
  }, [query, searchType, performSearch, dateFilter, sortBy]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setResults([]);
      setHasSearched(false);
    }
  }, [isOpen]);

  const getMatchIcon = (type) => {
    switch (type) {
      case 'title': return <FileText className="w-3 h-3" />;
      case 'keyword': return <Tag className="w-3 h-3" />;
      case 'content': return <BookOpen className="w-3 h-3" />;
      case 'symptom': return <Stethoscope className="w-3 h-3" />;
      case 'equipment': return <Wrench className="w-3 h-3" />;
      default: return <FileText className="w-3 h-3" />;
    }
  };

  const renderHighlightedText = (text) => {
    if (!text) return null;
    const parts = text.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, i) => 
      i % 2 === 1 ? (
        <mark key={i} className="bg-yellow-500/30 text-yellow-200 px-0.5 rounded">{part}</mark>
      ) : (
        <span key={i}>{part}</span>
      )
    );
  };

  const quickSearches = [
    { label: 'Chest Pain', icon: Heart, color: 'text-red-400' },
    { label: 'Cardiac Arrest', icon: Activity, color: 'text-red-400' },
    { label: 'Airway', icon: Thermometer, color: 'text-blue-400' },
    { label: 'Pediatric', icon: Star, color: 'text-purple-400' },
    { label: 'Trauma', icon: AlertTriangle, color: 'text-orange-400' },
    { label: 'Medications', icon: Syringe, color: 'text-green-400' },
  ];

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-10 sm:pt-20 px-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: -20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.95 }}
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Offline Banner */}
        {!isOnline && (
          <div className="px-4 py-2 bg-amber-600/20 border-b border-amber-500/30 flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-400" />
            <span className="text-amber-200 text-sm">
              Searching {offlineIndex.length} downloaded protocols
            </span>
          </div>
        )}

        {/* Search Header */}
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <Search className="w-5 h-5 text-slate-400" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by symptom, condition, medication, or keyword..."
              className="flex-1 bg-transparent border-0 text-lg text-white placeholder:text-slate-500 focus-visible:ring-0 p-0"
            />
            {isSearching && <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />}
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={`p-2 rounded-lg transition-colors ${showFilters ? 'bg-slate-700 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
            >
              <Filter className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="p-1 hover:bg-slate-800 rounded-lg">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>

          {/* Type Filter */}
          <div className="flex gap-2 mt-3 flex-wrap">
            <button
              onClick={() => setSearchType('all')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                searchType === 'all' 
                  ? 'bg-slate-700 text-white' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setSearchType('EMS')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                searchType === 'EMS' 
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-600/50' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Activity className="w-4 h-4" /> EMS
            </button>
            <button
              onClick={() => setSearchType('Fire')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                searchType === 'Fire' 
                  ? 'bg-orange-600/20 text-orange-400 border border-orange-600/50' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Flame className="w-4 h-4" /> Fire
            </button>
          </div>

          {/* Advanced Filters */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 pt-3 border-t border-slate-700/50 grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Sort By</label>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    >
                      <option value="relevance">Relevance</option>
                      <option value="date">Recently Updated</option>
                      <option value="alpha">Alphabetical</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Updated</label>
                    <select
                      value={dateFilter}
                      onChange={(e) => setDateFilter(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                    >
                      <option value="all">Any Time</option>
                      <option value="week">Past Week</option>
                      <option value="month">Past Month</option>
                      <option value="year">Past Year</option>
                    </select>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto">
          {!hasSearched && (
            <div className="p-6">
              <p className="text-slate-500 text-sm mb-4">Quick searches:</p>
              <div className="flex flex-wrap gap-2">
                {quickSearches.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => setQuery(item.label)}
                    className="flex items-center gap-2 px-3 py-2 bg-slate-800/50 hover:bg-slate-700 rounded-lg text-sm text-slate-300 transition-colors"
                  >
                    <item.icon className={`w-4 h-4 ${item.color}`} />
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="text-slate-600 text-xs mt-4">
                Tip: Search by symptoms like "chest pain" or conditions like "diabetic emergency"
              </p>
            </div>
          )}

          {hasSearched && !isSearching && results.length === 0 && (
            <div className="p-8 text-center text-slate-500">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No protocols found for "{query}"</p>
              <p className="text-sm mt-1">Try different keywords or check spelling</p>
            </div>
          )}

          {results.length > 0 && (
            <div className="p-2">
              {results.map((result, index) => (
                <Link
                  key={result.protocol_id}
                  to={`${createPageUrl('ProtocolSection')}?type=${result.protocol_type}&section=${encodeURIComponent(result.section)}&subcategory=${encodeURIComponent(result.subcategory || '')}`}
                  onClick={onClose}
                >
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                    className="p-3 rounded-xl hover:bg-slate-800/70 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg ${
                        result.protocol_type === 'EMS' 
                          ? 'bg-blue-600/20 text-blue-400' 
                          : 'bg-orange-600/20 text-orange-400'
                      }`}>
                        {result.protocol_type === 'EMS' ? (
                          <Activity className="w-4 h-4" />
                        ) : (
                          <Flame className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="text-white font-medium group-hover:text-blue-400 transition-colors truncate">
                            {result.protocol_title}
                          </h4>
                          {result.isOffline && (
                            <span className="text-xs bg-green-600/20 text-green-400 px-1.5 py-0.5 rounded">
                              Offline
                            </span>
                          )}
                        </div>
                        <p className="text-slate-500 text-sm">
                          {result.section}{result.subcategory ? ` • ${result.subcategory}` : ''}
                        </p>

                        {/* Matches */}
                        {result.matches && result.matches.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {result.matches.slice(0, 3).map((match, mIndex) => (
                              <div 
                                key={mIndex} 
                                className="flex items-start gap-2 text-sm"
                              >
                                <span className={`mt-0.5 ${
                                  match.type === 'title' ? 'text-blue-400' :
                                  match.type === 'keyword' ? 'text-green-400' :
                                  match.type === 'symptom' ? 'text-purple-400' :
                                  'text-slate-500'
                                }`}>
                                  {getMatchIcon(match.type)}
                                </span>
                                <span className="text-slate-400 line-clamp-1">
                                  {renderHighlightedText(match.highlight)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      {result.updated_date && (
                        <div className="text-xs text-slate-600 hidden sm:block">
                          {format(new Date(result.updated_date), 'MMM d')}
                        </div>
                      )}
                    </div>
                  </motion.div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {results.length > 0 && (
          <div className="p-3 border-t border-slate-700 flex items-center justify-between text-sm text-slate-500">
            <span>{results.length} result{results.length !== 1 ? 's' : ''}</span>
            {!isOnline && (
              <span className="flex items-center gap-1 text-amber-400">
                <WifiOff className="w-3 h-3" /> Offline results
              </span>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// Helper functions
function highlightMatch(text, term) {
  if (!text) return '';
  const regex = new RegExp(`(${escapeRegex(term)})`, 'gi');
  return text.replace(regex, '**$1**');
}

function truncateAroundMatch(text, term, maxLength) {
  if (!text) return '';
  const lowerText = text.toLowerCase();
  const lowerTerm = term.toLowerCase();
  const index = lowerText.indexOf(lowerTerm);
  
  if (index === -1) return text.substring(0, maxLength) + '...';
  
  const start = Math.max(0, index - 50);
  const end = Math.min(text.length, index + term.length + 70);
  
  let result = text.substring(start, end);
  if (start > 0) result = '...' + result;
  if (end < text.length) result = result + '...';
  
  return result;
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}