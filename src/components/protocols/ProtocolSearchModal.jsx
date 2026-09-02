import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { Search, X, Loader2, FileText, Tag, BookOpen, Activity, Flame } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { debounce } from 'lodash';

export default function ProtocolSearchModal({ isOpen, onClose, defaultType = 'all' }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchType, setSearchType] = useState(defaultType);
  const [hasSearched, setHasSearched] = useState(false);
  const requestIdRef = useRef(0);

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
        const response = await base44.functions.invoke('searchProtocols', {
          query: searchQuery,
          type: type === 'all' ? null : type
        });

        // Drop stale responses so a slow earlier request can't overwrite a newer one.
        if (reqId !== requestIdRef.current) return;

        if (response.data.success) {
          setResults(response.data.results);
        } else {
          setResults([]);
        }
      } catch (error) {
        console.error('Search error:', error);
        if (reqId === requestIdRef.current) setResults([]);
      } finally {
        if (reqId === requestIdRef.current) setIsSearching(false);
      }
    }, 250),
    []
  );

  useEffect(() => {
    performSearch(query, searchType);
  }, [query, searchType, performSearch]);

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

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: -20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -20, scale: 0.95 }}
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <Search className="w-5 h-5 text-slate-400" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search protocols by name, keyword, or content..."
              className="flex-1 bg-transparent border-0 text-lg text-white placeholder:text-slate-500 focus-visible:ring-0 p-0"
            />
            {isSearching && <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />}
            <button onClick={onClose} className="p-1 hover:bg-slate-800 rounded-lg">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>

          {/* Type Filter */}
          <div className="flex gap-2 mt-3">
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
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto">
          {!hasSearched && (
            <div className="p-8 text-center text-slate-500">
              <Search className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Start typing to search protocols</p>
              <p className="text-sm mt-1">Search by title, keywords, or content within PDFs</p>
            </div>
          )}

          {hasSearched && !isSearching && results.length === 0 && (
            <div className="p-8 text-center text-slate-500">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No protocols found for "{query}"</p>
              <p className="text-sm mt-1">Try different keywords or check the spelling</p>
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
                    transition={{ delay: index * 0.03 }}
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
                        <h4 className="text-white font-medium group-hover:text-blue-400 transition-colors">
                          {result.protocol_title}
                        </h4>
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
                                  'text-slate-500'
                                }`}>
                                  {getMatchIcon(match.type)}
                                </span>
                                <span className="text-slate-400 line-clamp-2">
                                  {renderHighlightedText(match.highlight)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 bg-slate-800 px-2 py-1 rounded">
                        Score: {result.score}
                      </div>
                    </div>
                  </motion.div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {results.length > 0 && (
          <div className="p-3 border-t border-slate-700 text-center text-sm text-slate-500">
            Showing {results.length} result{results.length !== 1 ? 's' : ''}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}